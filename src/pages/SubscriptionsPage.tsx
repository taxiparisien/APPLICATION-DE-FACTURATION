import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import type { Subscription, Client } from '../lib/database.types';

type SubWithClient = Subscription & { clients: Pick<Client, 'name'> | null };

const STATUS_CLS: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  past_due: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-gray-100 text-gray-500',
  trialing: 'bg-blue-100 text-blue-700',
};
const STATUS_LABELS: Record<string, string> = { active: 'Actif', past_due: 'En retard', cancelled: 'Annulé', trialing: 'Essai' };
const INTERVALS = ['day', 'week', 'month', 'year'];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'];

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

export default function SubscriptionsPage() {
  const { user } = useAuth();
  const [subs, setSubs] = useState<SubWithClient[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ client_id: '', plan_name: '', amount: 0, currency: 'EUR', interval: 'month' as Subscription['interval'] });

  function set(field: string, value: string | number) { setForm(prev => ({ ...prev, [field]: value })); }

  async function load() {
    if (!user) return;
    const [subsRes, clientsRes] = await Promise.all([
      supabase.from('subscriptions').select('*, clients(name)').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('clients').select('*').eq('user_id', user.id).order('name'),
    ]);
    setSubs((subsRes.data ?? []) as SubWithClient[]);
    setClients(clientsRes.data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [user]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    await supabase.from('subscriptions').insert({ ...form, user_id: user.id, status: 'active', amount: Math.round(form.amount * 100) });
    await load();
    setShowForm(false);
    setSaving(false);
  }

  async function cancel(id: string) {
    await supabase.from('subscriptions').update({ status: 'cancelled' }).eq('id', id);
    setSubs(prev => prev.map(s => s.id === id ? { ...s, status: 'cancelled' } : s));
  }

  async function deleteSub(id: string) {
    if (!confirm('Supprimer cet abonnement ?')) return;
    await supabase.from('subscriptions').delete().eq('id', id);
    setSubs(prev => prev.filter(s => s.id !== id));
  }

  const active = subs.filter(s => s.status === 'active').length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Abonnements</h1>
          <p className="text-sm text-gray-500 mt-0.5">{active} actif{active !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors">
          <Plus className="w-4 h-4" /> Nouvel abonnement
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Chargement…</div>
      ) : subs.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">Aucun abonnement.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Client / Plan</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Statut</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Montant</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Depuis</th>
                <th className="px-6 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {subs.map(s => (
                <tr key={s.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-gray-900">{s.clients?.name ?? '—'}</div>
                    <div className="text-xs text-gray-500">{s.plan_name}</div>
                  </td>
                  <td className="px-6 py-3.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CLS[s.status] ?? ''}`}>
                      {STATUS_LABELS[s.status] ?? s.status}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right font-semibold text-gray-900">
                    {formatCurrency(s.amount / 100, s.currency)}<span className="text-xs text-gray-400 font-normal">/{s.interval}</span>
                  </td>
                  <td className="px-6 py-3.5 text-gray-500 hidden md:table-cell">{formatDate(s.created_at)}</td>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      {s.status === 'active' && (
                        <button onClick={() => cancel(s.id)} className="px-2.5 py-1 rounded-lg text-xs font-medium text-amber-600 hover:bg-amber-50 transition-colors">Annuler</button>
                      )}
                      <button onClick={() => deleteSub(s.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Nouvel abonnement</h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={create} className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Client *</label>
                <select required value={form.client_id} onChange={e => set('client_id', e.target.value)} className={inputCls}>
                  <option value="">Sélectionner…</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Nom du plan *</label>
                <input required value={form.plan_name} onChange={e => set('plan_name', e.target.value)} placeholder="Plan Pro" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Montant (€)</label>
                  <input type="number" min="0" step="0.01" value={form.amount} onChange={e => set('amount', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Devise</label>
                  <select value={form.currency} onChange={e => set('currency', e.target.value)} className={inputCls}>
                    {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Intervalle</label>
                <select value={form.interval} onChange={e => set('interval', e.target.value)} className={inputCls}>
                  {INTERVALS.map(i => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">Annuler</button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors disabled:opacity-50">
                  {saving ? 'Création…' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
