import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    // Path: /bilan-client/{client_id}/bilan or /bilan-client/global
    const isGlobal = pathParts.includes("global");
    const clientId = !isGlobal ? pathParts[pathParts.indexOf("bilan-client") + 1] : null;

    const period = url.searchParams.get("period") || "monthly";
    const year = parseInt(url.searchParams.get("year") || new Date().getFullYear().toString());
    const month = parseInt(url.searchParams.get("month") || (new Date().getMonth() + 1).toString());
    const convertTo = url.searchParams.get("convert_to");

    if (isGlobal) {
      // CA global pour l'utilisateur
      const { data: monthly } = await supabase
        .from("invoices")
        .select("total, currency")
        .eq("user_id", user.id)
        .eq("status", "paid")
        .gte("validated_at", `${year}-${String(month).padStart(2, "0")}-01`)
        .lt("validated_at", month === 12
          ? `${year + 1}-01-01`
          : `${year}-${String(month + 1).padStart(2, "0")}-01`
        );

      const { data: annual } = await supabase
        .from("invoices")
        .select("total, currency")
        .eq("user_id", user.id)
        .eq("status", "paid")
        .gte("validated_at", `${year}-01-01`)
        .lt("validated_at", `${year + 1}-01-01`);

      const { data: cumul } = await supabase
        .from("invoices")
        .select("total, currency")
        .eq("user_id", user.id)
        .eq("status", "paid");

      const sumByCurrency = (rows: { total: number; currency: string }[] | null) => {
        const acc: Record<string, number> = {};
        for (const r of rows || []) {
          acc[r.currency] = (acc[r.currency] || 0) + Number(r.total);
        }
        return acc;
      };

      return new Response(JSON.stringify({
        period,
        year,
        month,
        monthly_revenue: sumByCurrency(monthly as { total: number; currency: string }[]),
        annual_revenue: sumByCurrency(annual as { total: number; currency: string }[]),
        total_revenue: sumByCurrency(cumul as { total: number; currency: string }[]),
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!clientId) {
      return new Response(JSON.stringify({ error: "client_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Vérifier que le client appartient à l'user
    const { data: client } = await supabase
      .from("clients")
      .select("id, name, currency")
      .eq("id", clientId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!client) {
      return new Response(JSON.stringify({ error: "Client not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // CA mensuel
    const { data: monthlyData } = await supabase
      .from("invoices")
      .select("total, currency")
      .eq("client_id", clientId)
      .eq("user_id", user.id)
      .eq("status", "paid")
      .gte("validated_at", `${year}-${String(month).padStart(2, "0")}-01`)
      .lt("validated_at", month === 12
        ? `${year + 1}-01-01`
        : `${year}-${String(month + 1).padStart(2, "0")}-01`
      );

    // CA annuel
    const { data: annualData } = await supabase
      .from("invoices")
      .select("total, currency")
      .eq("client_id", clientId)
      .eq("user_id", user.id)
      .eq("status", "paid")
      .gte("validated_at", `${year}-01-01`)
      .lt("validated_at", `${year + 1}-01-01`);

    // CA cumulé total
    const { data: totalData } = await supabase
      .from("invoices")
      .select("total, currency")
      .eq("client_id", clientId)
      .eq("user_id", user.id)
      .eq("status", "paid");

    // Graphique 12 mois
    const { data: last12 } = await supabase
      .from("invoices")
      .select("total, currency, validated_at")
      .eq("client_id", clientId)
      .eq("user_id", user.id)
      .eq("status", "paid")
      .gte("validated_at", new Date(year - 1, month - 1, 1).toISOString())
      .order("validated_at", { ascending: true });

    const sumRows = (rows: { total: number; currency: string }[] | null) => {
      const acc: Record<string, number> = {};
      for (const r of rows || []) {
        acc[r.currency] = (acc[r.currency] || 0) + Number(r.total);
      }
      return acc;
    };

    // Grouper par mois pour le graphique
    const monthlyChart: Record<string, Record<string, number>> = {};
    for (const r of last12 || []) {
      const d = new Date(r.validated_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!monthlyChart[key]) monthlyChart[key] = {};
      monthlyChart[key][r.currency] = (monthlyChart[key][r.currency] || 0) + Number(r.total);
    }

    // Conversion devise optionnelle
    let exchangeRates: Record<string, number> = {};
    if (convertTo) {
      const { data: rates } = await supabase
        .from("exchange_rates")
        .select("currency, rate_to_base");
      for (const r of rates || []) {
        exchangeRates[r.currency] = r.rate_to_base;
      }
    }

    const convert = (amounts: Record<string, number>) => {
      if (!convertTo || !exchangeRates[convertTo]) return amounts;
      const targetRate = exchangeRates[convertTo];
      let total = 0;
      for (const [cur, amt] of Object.entries(amounts)) {
        const rate = exchangeRates[cur] || 1;
        total += (amt * rate) / targetRate;
      }
      return { [convertTo]: Math.round(total * 100) / 100 };
    };

    return new Response(JSON.stringify({
      client_id: clientId,
      client_name: client.name,
      period,
      year,
      month,
      monthly_revenue: convert(sumRows(monthlyData as { total: number; currency: string }[])),
      annual_revenue: convert(sumRows(annualData as { total: number; currency: string }[])),
      total_revenue: convert(sumRows(totalData as { total: number; currency: string }[])),
      monthly_chart: monthlyChart,
      currency: client.currency,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
