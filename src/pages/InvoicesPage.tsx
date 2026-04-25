import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import { InvoiceStatusBadge } from '../components/StatusBadge';
import type { Invoice, Client } from '../lib/database.types';

type InvoiceWithClient = Invoice & { clients: Pick<Client, 'name'> | null };

const STATUSES = [
  { value: '', label: 'Toutes' },
  { value: 'draft', label: 'Brouillons' },
  { value: 'sent', label: 'Envoyées' },
  { value: 'paid', label: 'Payées' },
  { value: 'overdue', label: 'En retard' },
  { value: 'cancelled', label: 'Annulées' },
];

export default function InvoicesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const statusFilter = searchParams.get('status') ?? '';

  useEffect(() => {
    if (!user) return;
    let q = supabase.from('invoices').select('*, clients(name)').eq('user_id', user.id).order('created_at', { ascending: false });
    if (statusFilter) q = q.eq('status', statusFilter);
    q.then(({ data }) => { setInvoices((data ?? []) as InvoiceWithClient[]); setLoading(false); });
  }, [user, statusFilter]);

  const filtered = invoices.filter(inv =>
    inv.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
    (inv.clients?.name ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Factures</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} facture{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <Link to="/invoices/new" className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors">
          <Plus className="w-4 h-4" /> Nouvelle facture
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher…"
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {STATUSES.map(s => (
            <button
              key={s.value}
              onClick={() => setSearchParams(s.value ? { status: s.value } : {})}
              className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                statusFilter === s.value ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Chargement…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">Aucune facture trouvée.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">N°</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Client</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Statut</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Échéance</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(inv => (
                <tr key={inv.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-3.5">
                    <Link to={`/invoices/${inv.id}`} className="font-medium text-gray-900 hover:text-teal-600 transition-colors">
                      {inv.invoice_number}
                    </Link>
                  </td>
                  <td className="px-6 py-3.5 text-gray-500 hidden sm:table-cell">{inv.clients?.name ?? '—'}</td>
                  <td className="px-6 py-3.5"><InvoiceStatusBadge status={inv.status} /></td>
                  <td className="px-6 py-3.5 text-gray-500 hidden md:table-cell">{formatDate(inv.due_date)}</td>
                  <td className="px-6 py-3.5 text-right font-semibold text-gray-900">{formatCurrency(inv.total, inv.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
