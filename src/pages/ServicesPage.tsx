import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency } from '../lib/format';
import type { Service } from '../lib/database.types';

const UNITS = ['heure', 'jour', 'forfait', 'unité', 'mois', 'projet'];
const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'];

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

type FormState = Omit<Service, 'id' | 'user_id' | 'created_at' | 'updated_at'>;

const EMPTY: FormState = { name: '', description: '', unit_price: 0, currency: 'EUR', unit: 'heure', tax_rate: 20 };

export default function ServicesPage() {
  const { user } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'new' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);

  function set(field: keyof FormState, value: string | number) { setForm(prev => ({ ...prev, [field]: value })); }

  async function load() {
    if (!user) return;
    const { data } = await supabase.from('services').select('*').eq('user_id', user.id).order('name');
    setServices(data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [user]);

  function openNew() { setForm(EMPTY); setEditing(null); setModal('new'); }
  function openEdit(s: Service) { setForm({ name: s.name, description: s.description, unit_price: s.unit_price, currency: s.currency, unit: s.unit, tax_rate: s.tax_rate }); setEditing(s); setModal('edit'); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    if (modal === 'new') {
      await supabase.from('services').insert({ ...form, user_id: user.id });
    } else if (editing) {
      await supabase.from('services').update(form).eq('id', editing.id);
    }
    await load();
    setModal(null);
    setSaving(false);
  }

  async function deleteService(id: string) {
    if (!confirm('Supprimer ce service ?')) return;
    await supabase.from('services').delete().eq('id', id);
    setServices(prev => prev.filter(s => s.id !== id));
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Services</h1>
          <p className="text-sm text-gray-500 mt-0.5">{services.length} service{services.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openNew} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors">
          <Plus className="w-4 h-4" /> Nouveau service
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400 text-sm">Chargement…</div>
      ) : services.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">Aucun service. Commencez par en créer un.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Nom</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Unité</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Prix HT</th>
                <th className="text-right px-6 py-3.5 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">TVA</th>
                <th className="px-6 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {services.map(s => (
                <tr key={s.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-gray-900">{s.name}</div>
                    {s.description && <div className="text-xs text-gray-400 truncate max-w-xs">{s.description}</div>}
                  </td>
                  <td className="px-6 py-3.5 text-gray-500 hidden sm:table-cell">{s.unit}</td>
                  <td className="px-6 py-3.5 text-right font-medium text-gray-900">{formatCurrency(s.unit_price, s.currency)}</td>
                  <td className="px-6 py-3.5 text-right text-gray-500 hidden md:table-cell">{s.tax_rate}%</td>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteService(s.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{modal === 'new' ? 'Nouveau service' : 'Modifier le service'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={save} className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Nom *</label>
                <input required value={form.name} onChange={e => set('name', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Description</label>
                <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={2} className={`${inputCls} resize-none`} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Prix HT</label>
                  <input type="number" min="0" step="0.01" value={form.unit_price} onChange={e => set('unit_price', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>TVA %</label>
                  <input type="number" min="0" max="100" step="0.1" value={form.tax_rate} onChange={e => set('tax_rate', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Unité</label>
                  <select value={form.unit} onChange={e => set('unit', e.target.value)} className={inputCls}>
                    {UNITS.map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Devise</label>
                  <select value={form.currency} onChange={e => set('currency', e.target.value)} className={inputCls}>
                    {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setModal(null)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">Annuler</button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors disabled:opacity-50">
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
