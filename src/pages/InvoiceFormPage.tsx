import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import type { Client, Service, Invoice } from '../lib/database.types';

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD'];
const STATUSES: Invoice['status'][] = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];
const STATUS_LABELS: Record<Invoice['status'], string> = { draft: 'Brouillon', sent: 'Envoyée', paid: 'Payée', overdue: 'En retard', cancelled: 'Annulée' };
const FORMAT_LABELS: Record<'pdf' | 'facturx' | 'ubl', string> = { pdf: 'Standard PDF', facturx: 'Factur-X (PDF/A-3)', ubl: 'UBL 2.1 (PEPPOL)' };

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

interface LineItem { description: string; quantity: number; unit_price: number; tax_rate: number; service_id: string | null; }

function newLine(): LineItem { return { description: '', quantity: 1, unit_price: 0, tax_rate: 20, service_id: null }; }

export default function InvoiceFormPage() {
  const { user } = useAuth();
  const { company } = useCompany();
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const due30 = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
  const prefix = company?.invoice_prefix ?? 'FAC';

  const [form, setForm] = useState({
    client_id: '', invoice_number: '', status: 'draft' as Invoice['status'],
    issue_date: today, due_date: due30, currency: 'EUR', notes: '',
    invoice_format: 'pdf' as 'pdf' | 'facturx' | 'ubl',
  });
  const [lines, setLines] = useState<LineItem[]>([newLine()]);

  function setF(field: string, value: string) { setForm(prev => ({ ...prev, [field]: value })); }

  function onClientChange(clientId: string) {
    const client = clients.find(c => c.id === clientId);
    setForm(prev => ({
      ...prev,
      client_id: clientId,
      invoice_format: client?.invoice_format_preference ?? 'pdf',
    }));
  }
  function setLine(i: number, field: keyof LineItem, value: string | number | null) {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  }

  function applyService(i: number, svcId: string) {
    const svc = services.find(s => s.id === svcId);
    if (!svc) return;
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, service_id: svcId, description: svc.name, unit_price: svc.unit_price, tax_rate: svc.tax_rate } : l));
  }

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from('clients').select('*').eq('user_id', user.id).order('name'),
      supabase.from('services').select('*').eq('user_id', user.id).order('name'),
    ]).then(([c, s]) => {
      setClients(c.data ?? []);
      setServices(s.data ?? []);
      if (!isEdit) {
        supabase.from('invoices').select('invoice_number').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
          .then(({ data }) => {
            const next = data?.invoice_number
              ? `${prefix}-${String(parseInt(data.invoice_number.split('-').pop() ?? '0') + 1).padStart(4, '0')}`
              : `${prefix}-0001`;
            setForm(prev => ({ ...prev, invoice_number: next }));
            setLoading(false);
          });
      } else {
        supabase.from('invoices').select('*').eq('id', id!).eq('user_id', user.id).maybeSingle().then(async ({ data: inv }) => {
          if (!inv) { navigate('/invoices'); return; }
          setForm({ client_id: inv.client_id, invoice_number: inv.invoice_number, status: inv.status, issue_date: inv.issue_date, due_date: inv.due_date, currency: inv.currency, notes: inv.notes, invoice_format: inv.invoice_format ?? 'pdf' });
          const { data: items } = await supabase.from('invoice_items').select('*').eq('invoice_id', id!);
          setLines(items?.map(it => ({ description: it.description, quantity: it.quantity, unit_price: it.unit_price, tax_rate: it.tax_rate, service_id: it.service_id })) ?? [newLine()]);
          setLoading(false);
        });
      }
    });
  }, [user, id]);

  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const taxAmount = lines.reduce((s, l) => s + l.quantity * l.unit_price * l.tax_rate / 100, 0);
  const total = subtotal + taxAmount;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !form.client_id) return;
    setSaving(true);
    const invPayload = { ...form, user_id: user.id, subtotal, tax_amount: taxAmount, total, invoice_format: form.invoice_format };
    let invId = id;
    if (isEdit) {
      await supabase.from('invoices').update(invPayload).eq('id', id!);
      await supabase.from('invoice_items').delete().eq('invoice_id', id!);
    } else {
      const { data } = await supabase.from('invoices').insert(invPayload).select().single();
      invId = data?.id;
    }
    if (invId) {
      const items = lines.map(l => ({ invoice_id: invId!, description: l.description, quantity: l.quantity, unit_price: l.unit_price, tax_rate: l.tax_rate, amount: l.quantity * l.unit_price * (1 + l.tax_rate / 100), service_id: l.service_id }));
      await supabase.from('invoice_items').insert(items);
    }
    navigate(`/invoices/${invId}`);
  }

  if (loading) return <div className="text-center py-16 text-gray-400 text-sm">Chargement…</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Modifier la facture' : 'Nouvelle facture'}</h1>
      </div>

      <form onSubmit={save} className="space-y-5">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Client *</label>
              <select required value={form.client_id} onChange={e => onClientChange(e.target.value)} className={inputCls}>
                <option value="">Sélectionner…</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>N° de facture</label>
              <input value={form.invoice_number} onChange={e => setF('invoice_number', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Date d'émission</label>
              <input type="date" value={form.issue_date} onChange={e => setF('issue_date', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Date d'échéance</label>
              <input type="date" value={form.due_date} onChange={e => setF('due_date', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Devise</label>
              <select value={form.currency} onChange={e => setF('currency', e.target.value)} className={inputCls}>
                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Statut</label>
              <select value={form.status} onChange={e => setF('status', e.target.value)} className={inputCls}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Format de facturation</label>
              <div className="grid grid-cols-3 gap-2">
                {/* PDF — actif */}
                <button
                  type="button"
                  onClick={() => setF('invoice_format', 'pdf')}
                  className={`px-3 py-2.5 rounded-xl border text-sm font-medium transition-all text-left ${
                    form.invoice_format === 'pdf'
                      ? 'border-teal-500 bg-teal-50 text-teal-700 shadow-sm'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${form.invoice_format === 'pdf' ? 'bg-teal-500' : 'bg-gray-300'}`} />
                    <span className="truncate">{FORMAT_LABELS['pdf']}</span>
                  </div>
                </button>

                {/* Factur-X — désactivé */}
                <div className="relative group">
                  <div className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-left cursor-not-allowed select-none bg-gray-50">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-gray-300" />
                      <span className="truncate text-gray-500">{FORMAT_LABELS['facturx']}</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 ml-3.5 flex items-center gap-1">
                      <span className="bg-amber-50 text-amber-600 border border-amber-200 px-1 rounded text-xs font-semibold">Bientôt</span>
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
                  <div className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-left cursor-not-allowed select-none bg-gray-50">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0 bg-gray-300" />
                      <span className="truncate text-gray-500">{FORMAT_LABELS['ubl']}</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 ml-3.5 flex items-center gap-1">
                      <span className="bg-amber-50 text-amber-600 border border-amber-200 px-1 rounded text-xs font-semibold">Bientôt</span>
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
              {form.client_id && clients.find(c => c.id === form.client_id)?.invoice_format_preference !== form.invoice_format && (
                <p className="text-xs text-amber-600 mt-1.5">
                  Format différent de la préférence du client ({FORMAT_LABELS[clients.find(c => c.id === form.client_id)?.invoice_format_preference ?? 'pdf']})
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <h2 className="font-semibold text-gray-800">Lignes de facturation</h2>
          <div className="space-y-3">
            {lines.map((line, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-1">
                  <label className={i === 0 ? labelCls : 'sr-only'}>Service</label>
                  <select value={line.service_id ?? ''} onChange={e => applyService(i, e.target.value)} className={inputCls}>
                    <option value="">—</option>
                    {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="col-span-12 sm:col-span-4">
                  <label className={i === 0 ? labelCls : 'sr-only'}>Description</label>
                  <input value={line.description} onChange={e => setLine(i, 'description', e.target.value)} placeholder="Description" className={inputCls} />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className={i === 0 ? labelCls : 'sr-only'}>Qté</label>
                  <input type="number" min="0" step="0.01" value={line.quantity} onChange={e => setLine(i, 'quantity', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className={i === 0 ? labelCls : 'sr-only'}>Prix HT</label>
                  <input type="number" min="0" step="0.01" value={line.unit_price} onChange={e => setLine(i, 'unit_price', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className={i === 0 ? labelCls : 'sr-only'}>TVA%</label>
                  <input type="number" min="0" max="100" step="0.1" value={line.tax_rate} onChange={e => setLine(i, 'tax_rate', parseFloat(e.target.value) || 0)} className={inputCls} />
                </div>
                <div className="col-span-1">
                  <button type="button" onClick={() => setLines(prev => prev.filter((_, idx) => idx !== i))} className="p-2.5 rounded-xl hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setLines(prev => [...prev, newLine()])} className="flex items-center gap-2 text-sm font-medium text-teal-600 hover:text-teal-700 transition-colors">
            <Plus className="w-4 h-4" /> Ajouter une ligne
          </button>

          <div className="flex justify-end pt-2">
            <div className="w-52 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-500"><span>Sous-total HT</span><span>{new Intl.NumberFormat('fr-FR', { style: 'currency', currency: form.currency }).format(subtotal)}</span></div>
              <div className="flex justify-between text-gray-500"><span>TVA</span><span>{new Intl.NumberFormat('fr-FR', { style: 'currency', currency: form.currency }).format(taxAmount)}</span></div>
              <div className="flex justify-between font-bold text-gray-900 text-base border-t border-gray-200 pt-1.5"><span>Total TTC</span><span>{new Intl.NumberFormat('fr-FR', { style: 'currency', currency: form.currency }).format(total)}</span></div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <label className={labelCls}>Notes / Conditions de paiement</label>
          <textarea value={form.notes} onChange={e => setF('notes', e.target.value)} rows={3} className={`${inputCls} resize-none`} />
        </div>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">Annuler</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors disabled:opacity-50">
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer la facture'}
          </button>
        </div>
      </form>
    </div>
  );
}
