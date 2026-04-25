import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import type { PaymentWithInvoice } from '../lib/database.types';

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  succeeded: 'Réussi',
  failed: 'Échoué',
  refunded: 'Remboursé',
};

const STATUS_CLS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  succeeded: 'bg-green-100 text-green-700',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-gray-100 text-gray-600',
};

export default function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<PaymentWithInvoice[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('payments')
      .select('*, invoices(invoice_number, total)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setPayments((data ?? []) as PaymentWithInvoice[]);
        setLoading(false);
      });
  }, [user]);

  const filtered = filter ? payments.filter(p => p.status === filter) : payments;
  const total = payments.filter(p => p.status === 'succeeded').reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Paiements</h1>
          <p className="text-sm text-gray-500 mt-0.5">{filtered.length} paiement{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-gray-500">Total encaissé</div>
          <div className="text-lg font-bold text-green-600">{formatCurrency(total)}</div>
        </div>
      </div>

      <div className="flex gap-1.5">
        {[{ v: '', l: 'Tous' }, { v: 'succeeded', l: 'Réussis' }, { v: 'failed', l: 'Échoués' }].map(({ v, l }) => (
          <button
            key={v}
            onClick={() => setFilter(v)}
            className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${filter === v ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Chargement…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">Aucun paiement enregistré.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Facture</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Statut</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Méthode</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Date</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Montant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(p => (
                <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-3.5 font-medium text-gray-900">{p.invoices?.invoice_number ?? '—'}</td>
                  <td className="px-6 py-3.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CLS[p.status] ?? 'bg-gray-100 text-gray-600'}`}>
                      {STATUS_LABELS[p.status] ?? p.status}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-gray-500 hidden sm:table-cell">{p.payment_method || '—'}</td>
                  <td className="px-6 py-3.5 text-gray-500 hidden md:table-cell">{p.paid_at ? formatDate(p.paid_at) : '—'}</td>
                  <td className="px-6 py-3.5 text-right font-semibold text-gray-900">{formatCurrency(p.amount / 100, p.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
