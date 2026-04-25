import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BarChart2, TrendingUp, Download, RefreshCw, ChevronRight, Calendar } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../lib/format';
import type { Client } from '../lib/database.types';

interface ClientRevenue {
  client: Client;
  monthly: number;
  annual: number;
  total: number;
  currency: string;
  chart: { label: string; amount: number }[];
}

interface InvoiceRow {
  total: number;
  currency: string;
  validated_at: string;
  client_id: string;
  clients: { name: string; currency: string } | null;
}

function getLast12Months(year: number, month: number): { label: string; key: string }[] {
  const months = [];
  for (let i = 11; i >= 0; i--) {
    let m = month - i;
    let y = year;
    while (m <= 0) { m += 12; y -= 1; }
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const label = new Date(y, m - 1, 1).toLocaleString('fr-FR', { month: 'short', year: '2-digit' });
    months.push({ label, key });
  }
  return months;
}

function MiniBarChart({ data }: { data: { label: string; amount: number }[] }) {
  const max = Math.max(...data.map(d => d.amount), 1);
  return (
    <div className="flex items-end gap-0.5 h-10">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative">
          <div
            className="w-full rounded-sm bg-teal-500/70 group-hover:bg-teal-600 transition-colors cursor-default"
            style={{ height: `${Math.max((d.amount / max) * 100, d.amount > 0 ? 8 : 2)}%` }}
            title={`${d.label} : ${formatCurrency(d.amount)}`}
          />
        </div>
      ))}
    </div>
  );
}

export default function BilanPage() {
  const { user } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const months12 = getLast12Months(year, month);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const since = new Date(year - 1, month - 1, 1).toISOString();

    Promise.all([
      supabase.from('clients').select('*').eq('user_id', user.id).order('name'),
      supabase
        .from('invoices')
        .select('total, currency, validated_at, client_id, clients(name, currency)')
        .eq('user_id', user.id)
        .eq('status', 'paid')
        .not('validated_at', 'is', null)
        .gte('validated_at', since),
      // cumul total séparé (toute l'historique)
      supabase
        .from('invoices')
        .select('total, currency, client_id')
        .eq('user_id', user.id)
        .eq('status', 'paid')
        .not('validated_at', 'is', null),
    ]).then(([clientsRes, invoicesRes, cumulRes]) => {
      setClients((clientsRes.data ?? []) as Client[]);
      // merge pour avoir validated_at sur cumul aussi (use invoicesRes for chart, cumulRes for total)
      const rows = (invoicesRes.data ?? []) as unknown as InvoiceRow[];
      const cumul = (cumulRes.data ?? []) as { total: number; currency: string; client_id: string }[];

      // Attach cumul to invoices (we store cumul separately)
      const enriched: InvoiceRow[] = rows.map(r => ({ ...r, _isCumul: false } as unknown as InvoiceRow));
      // Store cumul rows tagged
      const cumulTagged = cumul.map(r => ({ ...r, validated_at: '', clients: null, _isCumul: true })) as unknown as InvoiceRow[];

      setInvoices([...enriched, ...cumulTagged]);
      setLoading(false);
    });
  }, [user, year, month]);

  const clientRevenues = useMemo((): ClientRevenue[] => {
    return clients.map(client => {
      const clientInvoices = invoices.filter(i => i.client_id === client.id);
      const regular = clientInvoices.filter(i => i.validated_at);
      const cumulRows = clientInvoices; // all paid

      // Monthly (current month/year)
      const mFrom = new Date(year, month - 1, 1);
      const mTo = new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1);
      const monthly = regular
        .filter(i => { const d = new Date(i.validated_at); return d >= mFrom && d < mTo; })
        .reduce((s, i) => s + Number(i.total), 0);

      // Annual
      const aFrom = new Date(year, 0, 1);
      const aTo = new Date(year + 1, 0, 1);
      const annual = regular
        .filter(i => { const d = new Date(i.validated_at); return d >= aFrom && d < aTo; })
        .reduce((s, i) => s + Number(i.total), 0);

      // Total cumulé
      const total = cumulRows.reduce((s, i) => s + Number(i.total), 0);

      // Chart 12 mois
      const chart = months12.map(({ label, key }) => {
        const [ky, km] = key.split('-').map(Number);
        const from = new Date(ky, km - 1, 1);
        const to = new Date(km === 12 ? ky + 1 : ky, km === 12 ? 0 : km, 1);
        const amount = regular
          .filter(i => i.validated_at && (() => { const d = new Date(i.validated_at); return d >= from && d < to; })())
          .reduce((s, i) => s + Number(i.total), 0);
        return { label, amount };
      });

      return {
        client,
        monthly,
        annual,
        total,
        currency: client.currency || 'EUR',
        chart,
      };
    }).filter(cr => cr.total > 0 || cr.monthly > 0 || cr.annual > 0);
  }, [clients, invoices, year, month, months12]);

  const globalMonthly = clientRevenues.reduce((s, r) => s + r.monthly, 0);
  const globalAnnual = clientRevenues.reduce((s, r) => s + r.annual, 0);
  const globalTotal = clientRevenues.reduce((s, r) => s + r.total, 0);

  const handleRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bilan-refresh`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
          }
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  const exportCSV = () => {
    const rows = [
      ['Client', 'CA mois courant', 'CA année courante', 'CA total cumulé', 'Devise'],
      ...clientRevenues.map(r => [
        r.client.name,
        r.monthly.toFixed(2),
        r.annual.toFixed(2),
        r.total.toFixed(2),
        r.currency,
      ]),
      ['TOTAL', globalMonthly.toFixed(2), globalAnnual.toFixed(2), globalTotal.toFixed(2), 'EUR'],
    ];
    const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bilan-clients-${year}-${String(month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);
  const monthOptions = Array.from({ length: 12 }, (_, i) => ({
    value: i + 1,
    label: new Date(2000, i, 1).toLocaleString('fr-FR', { month: 'long' }),
  }));

  if (loading) return <div className="text-center py-16 text-gray-400 text-sm">Chargement…</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bilan clients</h1>
          <p className="text-sm text-gray-500 mt-1">Chiffre d'affaires par client — factures payées uniquement</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={month}
            onChange={e => setMonth(Number(e.target.value))}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {monthOptions.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <select
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition-colors text-gray-600 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPIs globaux */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: `CA ${new Date(year, month - 1).toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}`,
            value: formatCurrency(globalMonthly),
            sub: 'Tous clients confondus',
            color: 'from-teal-600 to-teal-700',
          },
          {
            label: `CA ${year}`,
            value: formatCurrency(globalAnnual),
            sub: 'Tous clients confondus',
            color: 'from-blue-600 to-blue-700',
          },
          {
            label: 'CA total cumulé',
            value: formatCurrency(globalTotal),
            sub: 'Depuis le début',
            color: 'from-slate-700 to-slate-800',
          },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className={`bg-gradient-to-br ${color} rounded-2xl p-5 text-white shadow-sm`}>
            <div className="text-sm font-medium text-white/80 mb-1 capitalize">{label}</div>
            <div className="text-3xl font-bold tracking-tight">{value}</div>
            <div className="text-xs text-white/60 mt-1">{sub}</div>
          </div>
        ))}
      </div>

      {/* Tableau clients */}
      {clientRevenues.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-14 text-center">
          <BarChart2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Aucune facture payée pour cette période.</p>
          <Link to="/invoices" className="mt-3 inline-flex items-center gap-1 text-sm text-teal-600 hover:text-teal-700 font-medium">
            Voir les factures <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <h2 className="font-semibold text-gray-800 text-sm">
              Détail par client — {new Date(year, month - 1).toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}
            </h2>
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50">
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide">Client</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wide">CA mois</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wide">CA année</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wide">Total cumulé</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wide w-40">12 mois</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {clientRevenues
                  .sort((a, b) => b.annual - a.annual)
                  .map(({ client, monthly, annual, total, currency, chart }) => (
                    <tr key={client.id} className="hover:bg-gray-50/60 transition-colors group">
                      <td className="px-6 py-4">
                        <Link
                          to={`/clients/${client.id}`}
                          className="font-medium text-gray-900 group-hover:text-teal-600 transition-colors flex items-center gap-1"
                        >
                          {client.name}
                          <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </Link>
                        {client.email && <div className="text-xs text-gray-400 mt-0.5">{client.email}</div>}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className={`font-semibold ${monthly > 0 ? 'text-teal-700' : 'text-gray-300'}`}>
                          {monthly > 0 ? formatCurrency(monthly, currency) : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className={`font-semibold ${annual > 0 ? 'text-blue-700' : 'text-gray-300'}`}>
                          {annual > 0 ? formatCurrency(annual, currency) : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="font-bold text-gray-900">{formatCurrency(total, currency)}</span>
                      </td>
                      <td className="px-6 py-4 w-40">
                        <MiniBarChart data={chart} />
                      </td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 border-t border-gray-100">
                  <td className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Total</td>
                  <td className="px-4 py-3 text-right font-bold text-teal-700">{formatCurrency(globalMonthly)}</td>
                  <td className="px-4 py-3 text-right font-bold text-blue-700">{formatCurrency(globalAnnual)}</td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900">{formatCurrency(globalTotal)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-gray-50">
            {clientRevenues
              .sort((a, b) => b.annual - a.annual)
              .map(({ client, monthly, annual, total, currency, chart }) => (
                <div key={client.id} className="px-4 py-4 space-y-3">
                  <Link to={`/clients/${client.id}`} className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-gray-900">{client.name}</div>
                      {client.email && <div className="text-xs text-gray-400">{client.email}</div>}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300" />
                  </Link>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-teal-50 rounded-lg p-2">
                      <div className="text-xs text-teal-600 font-medium mb-0.5">Ce mois</div>
                      <div className="text-sm font-bold text-teal-800">{monthly > 0 ? formatCurrency(monthly, currency) : '—'}</div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-2">
                      <div className="text-xs text-blue-600 font-medium mb-0.5">Cette année</div>
                      <div className="text-sm font-bold text-blue-800">{annual > 0 ? formatCurrency(annual, currency) : '—'}</div>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2">
                      <div className="text-xs text-gray-500 font-medium mb-0.5">Total</div>
                      <div className="text-sm font-bold text-gray-900">{formatCurrency(total, currency)}</div>
                    </div>
                  </div>
                  <MiniBarChart data={chart} />
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
