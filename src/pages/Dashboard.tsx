import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, TrendingUp, Clock, AlertTriangle, Plus, BarChart2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import { InvoiceStatusBadge } from '../components/StatusBadge';
import type { Invoice, Client } from '../lib/database.types';

type InvoiceWithClient = Invoice & { clients: Pick<Client, 'name'> | null };

function getMonthRange(year: number, month: number) {
  const from = `${year}-${String(month).padStart(2, '0')}-01`;
  const to = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  return { from, to };
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ clients: 0, invoices: 0, paid: 0, pending: 0 });
  const [recent, setRecent] = useState<InvoiceWithClient[]>([]);
  const [overdue, setOverdue] = useState(0);
  const [caMonth, setCaMonth] = useState(0);
  const [caYear, setCaYear] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const { from: mFrom, to: mTo } = getMonthRange(year, month);

    Promise.all([
      supabase.from('clients').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('invoices').select('id, status, total', { count: 'exact' }).eq('user_id', user.id),
      supabase.from('invoices').select('*, clients(name)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
      supabase.from('invoices').select('total').eq('user_id', user.id).eq('status', 'paid').gte('validated_at', mFrom).lt('validated_at', mTo),
      supabase.from('invoices').select('total').eq('user_id', user.id).eq('status', 'paid').gte('validated_at', `${year}-01-01`).lt('validated_at', `${year + 1}-01-01`),
    ]).then(([clients, invoices, recentInv, monthly, annual]) => {
      const allInvoices = invoices.data ?? [];
      const paid = allInvoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0);
      const pending = allInvoices.filter(i => ['sent', 'overdue'].includes(i.status)).reduce((s, i) => s + i.total, 0);
      const overdueCount = allInvoices.filter(i => i.status === 'overdue').length;
      setStats({ clients: clients.count ?? 0, invoices: invoices.count ?? 0, paid, pending });
      setOverdue(overdueCount);
      setRecent((recentInv.data ?? []) as InvoiceWithClient[]);
      setCaMonth((monthly.data ?? []).reduce((s, i) => s + Number(i.total), 0));
      setCaYear((annual.data ?? []).reduce((s, i) => s + Number(i.total), 0));
      setLoading(false);
    });
  }, [user]);

  if (loading) return <div className="text-center py-16 text-gray-400 text-sm">Chargement…</div>;

  const now = new Date();
  const monthLabel = now.toLocaleString('fr-FR', { month: 'long', year: 'numeric' });

  const kpis = [
    { label: 'Clients', value: stats.clients, icon: Users, color: 'bg-blue-50 text-blue-600' },
    { label: 'Factures', value: stats.invoices, icon: FileText, color: 'bg-teal-50 text-teal-600' },
    { label: 'Encaissé (total)', value: formatCurrency(stats.paid), icon: TrendingUp, color: 'bg-green-50 text-green-600' },
    { label: 'En attente', value: formatCurrency(stats.pending), icon: Clock, color: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tableau de bord</h1>
        <p className="text-sm text-gray-500 mt-1">Vue d'ensemble de votre activité</p>
      </div>

      {overdue > 0 && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{overdue} facture{overdue > 1 ? 's' : ''} en retard.</span>
          <Link to="/invoices?status=overdue" className="ml-auto font-medium underline underline-offset-2">Voir</Link>
        </div>
      )}

      {/* Widgets CA bilan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-teal-600 to-teal-700 rounded-2xl shadow-sm p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-medium text-teal-100 capitalize">CA — {monthLabel}</div>
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-white" />
            </div>
          </div>
          <div className="text-3xl font-bold tracking-tight">{formatCurrency(caMonth)}</div>
          <div className="text-xs text-teal-200 mt-1">Factures payées ce mois</div>
        </div>
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl shadow-sm p-5 text-white">
          <div className="flex items-center justify-between mb-3">
            <div className="text-sm font-medium text-blue-100">CA — {now.getFullYear()}</div>
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
          </div>
          <div className="text-3xl font-bold tracking-tight">{formatCurrency(caYear)}</div>
          <div className="text-xs text-blue-200 mt-1">Factures payées cette année</div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
          <h2 className="font-semibold text-gray-800">Dernières factures</h2>
          <Link to="/invoices/new" className="flex items-center gap-1.5 text-sm font-medium text-teal-600 hover:text-teal-700">
            <Plus className="w-4 h-4" /> Nouvelle
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-gray-400">Aucune facture pour l'instant.</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {recent.map(inv => (
              <Link key={inv.id} to={`/invoices/${inv.id}`} className="flex items-center gap-4 px-6 py-3.5 hover:bg-gray-50 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{inv.invoice_number}</div>
                  <div className="text-xs text-gray-500 truncate">{inv.clients?.name ?? '—'}</div>
                </div>
                <InvoiceStatusBadge status={inv.status} />
                <div className="text-sm font-semibold text-gray-900">{formatCurrency(inv.total, inv.currency)}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/invoices/new', label: 'Nouvelle facture', icon: FileText },
          { to: '/clients/new', label: 'Nouveau client', icon: Users },
          { to: '/time', label: 'Saisir du temps', icon: Clock },
          { to: '/bilan', label: 'Bilan clients', icon: BarChart2 },
        ].map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 bg-white rounded-xl border border-gray-100 p-4 text-center hover:border-teal-200 hover:bg-teal-50 transition-colors group">
            <Icon className="w-5 h-5 text-gray-400 group-hover:text-teal-600 transition-colors" />
            <span className="text-xs font-medium text-gray-600 group-hover:text-teal-700">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
