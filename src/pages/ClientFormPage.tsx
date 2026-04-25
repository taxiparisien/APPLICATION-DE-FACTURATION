import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'];

const FORMAT_OPTIONS = [
  { value: 'pdf', label: 'Standard PDF', description: 'Facture PDF classique' },
  { value: 'facturx', label: 'Factur-X (PDF/A-3)', description: 'PDF avec données XML embarquées (norme EN16931)' },
  { value: 'ubl', label: 'UBL 2.1', description: 'Fichier XML structuré pur (PEPPOL)' },
] as const;

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

export default function ClientFormPage() {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({ name: '', email: '', phone: '', currency: 'EUR', tax_id: '', address: '', notes: '', invoice_format_preference: 'pdf' as 'pdf' | 'facturx' | 'ubl' });

  function set(field: string, value: string) { setForm(prev => ({ ...prev, [field]: value })); }

  useEffect(() => {
    if (!isEdit || !user) return;
    supabase.from('clients').select('*').eq('id', id!).eq('user_id', user.id).maybeSingle().then(({ data }) => {
      if (data) setForm({ name: data.name, email: data.email, phone: data.phone, currency: data.currency, tax_id: data.tax_id, address: data.address, notes: data.notes, invoice_format_preference: data.invoice_format_preference ?? 'pdf' });
      setLoading(false);
    });
  }, [id, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError('');
    const payload = { ...form, user_id: user.id };
    const { error: err } = isEdit
      ? await supabase.from('clients').update(payload).eq('id', id!)
      : await supabase.from('clients').insert(payload);
    if (err) { setError(err.message); setSaving(false); return; }
    navigate('/clients');
  }

  if (loading) return <div className="text-center py-16 text-gray-400 text-sm">Chargement…</div>;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Modifier le client' : 'Nouveau client'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div>
          <label className={labelCls}>Nom *</label>
          <input required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Acme SAS" className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Email</label>
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="contact@acme.fr" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Téléphone</label>
            <input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+33 1 23 45 67 89" className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Devise</label>
            <select value={form.currency} onChange={e => set('currency', e.target.value)} className={inputCls}>
              {CURRENCIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>N° TVA</label>
            <input value={form.tax_id} onChange={e => set('tax_id', e.target.value)} placeholder="FR12345678901" className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Adresse</label>
          <textarea value={form.address} onChange={e => set('address', e.target.value)} rows={3} placeholder="12 rue de la Paix&#10;75001 Paris" className={`${inputCls} resize-none`} />
        </div>
        <div>
          <label className={labelCls}>Format de facturation préféré</label>
          <div className="space-y-2">
            {/* PDF — actif */}
            <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${form.invoice_format_preference === 'pdf' ? 'border-teal-500 bg-teal-50/60' : 'border-gray-200 hover:border-gray-300'}`}>
              <input
                type="radio"
                name="invoice_format_preference"
                value="pdf"
                checked={form.invoice_format_preference === 'pdf'}
                onChange={() => set('invoice_format_preference', 'pdf')}
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <div className="text-sm font-semibold text-gray-800">Standard PDF</div>
                <div className="text-xs text-gray-500 mt-0.5">Facture PDF classique</div>
              </div>
            </label>

            {/* Factur-X — désactivé */}
            <div className="relative group">
              <div className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-not-allowed select-none">
                <input type="radio" disabled className="mt-0.5 opacity-40" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-semibold text-gray-500">Factur-X (PDF/A-3)</div>
                    <span className="text-xs bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded-md font-semibold">Bientôt</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">PDF avec données XML embarquées (norme EN16931)</div>
                </div>
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block z-30 pointer-events-none">
                <div className="bg-gray-800 text-white text-xs rounded-lg px-3 py-1.5 whitespace-nowrap shadow-lg">
                  Disponible prochainement
                  <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-gray-800" />
                </div>
              </div>
            </div>

            {/* UBL 2.1 — désactivé */}
            <div className="relative group">
              <div className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-not-allowed select-none">
                <input type="radio" disabled className="mt-0.5 opacity-40" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-semibold text-gray-500">UBL 2.1</div>
                    <span className="text-xs bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded-md font-semibold">Bientôt</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">Fichier XML structuré pur (PEPPOL)</div>
                </div>
              </div>
              <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block z-30 pointer-events-none">
                <div className="bg-gray-800 text-white text-xs rounded-lg px-3 py-1.5 whitespace-nowrap shadow-lg">
                  Disponible prochainement
                  <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-gray-800" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div>
          <label className={labelCls}>Notes</label>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className={`${inputCls} resize-none`} />
        </div>
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">Annuler</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors disabled:opacity-50">
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer'}
          </button>
        </div>
      </form>
    </div>
  );
}
