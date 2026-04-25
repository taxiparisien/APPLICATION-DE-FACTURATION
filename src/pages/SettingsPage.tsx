import React, { useEffect, useState } from 'react';
import { Building2, Palette, Type, MapPin, Phone, Globe, FileText, Save, CheckCircle, AlertCircle, Upload, X, Crown, Lock, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import { useProfile, PLAN_FEATURES, type Plan } from '../contexts/ProfileContext';
import type { CompanySettings } from '../lib/database.types';

type FormState = Omit<CompanySettings, 'id' | 'user_id' | 'created_at' | 'updated_at'>;

const FONT_OPTIONS = [
  { value: 'Inter', label: 'Inter — Moderne & lisible' },
  { value: 'Georgia', label: 'Georgia — Élégant & classique' },
  { value: 'Roboto', label: 'Roboto — Technique & neutre' },
  { value: 'Playfair Display', label: 'Playfair Display — Luxe & raffiné' },
  { value: 'Montserrat', label: 'Montserrat — Contemporain & dynamique' },
  { value: 'Lato', label: 'Lato — Simple & professionnel' },
];

const PRESET_PALETTES = [
  { label: 'Bleu', primary: '#2563eb', secondary: '#1e293b' },
  { label: 'Ardoise', primary: '#0f766e', secondary: '#134e4a' },
  { label: 'Océan', primary: '#0369a1', secondary: '#0c4a6e' },
  { label: 'Charbon', primary: '#1e293b', secondary: '#0f172a' },
  { label: 'Terracotta', primary: '#b45309', secondary: '#78350f' },
  { label: 'Bordeaux', primary: '#9f1239', secondary: '#881337' },
  { label: 'Forêt', primary: '#15803d', secondary: '#14532d' },
];

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500 transition placeholder-gray-400 bg-white';
const labelCls = 'block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const PLANS: { key: Plan; price: string; features: string[]; cta: string }[] = [
  {
    key: 'free',
    price: 'Gratuit',
    features: ['5 clients max', 'Factures PDF illimitées', 'Suivi du temps', 'Services'],
    cta: 'Plan actuel',
  },
  {
    key: 'starter',
    price: '19 €/mois',
    features: ['50 clients max', 'Tout du plan Gratuit', 'Bilan clients', 'Exports avancés'],
    cta: 'Choisir Starter',
  },
  {
    key: 'pro',
    price: '49 €/mois',
    features: ['Clients illimités', 'Tout du plan Starter', 'Facturation électronique (Factur-X)', 'Support prioritaire'],
    cta: 'Choisir Pro',
  },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const { company, refresh } = useCompany();
  const { plan } = useProfile();
  const [form, setForm] = useState<FormState | null>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [tab, setTab] = useState<'identity' | 'style' | 'invoice' | 'plan'>('identity');

  useEffect(() => {
    if (!company) return;
    setForm({
      company_name: company.company_name, logo_url: company.logo_url,
      primary_color: company.primary_color, secondary_color: company.secondary_color,
      font_family: company.font_family, address: company.address, city: company.city,
      postal_code: company.postal_code, country: company.country, phone: company.phone,
      email: company.email, website: company.website, siret: company.siret,
      vat_number: company.vat_number, terms_and_conditions: company.terms_and_conditions,
      invoice_footer: company.invoice_footer, invoice_prefix: company.invoice_prefix,
    });
  }, [company]);

  function set(field: keyof FormState, value: string) { setForm(prev => prev ? { ...prev, [field]: value } : prev); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !form) return;
    setStatus('saving');
    const { error } = await supabase.from('company_settings').upsert({ ...form, user_id: user.id }, { onConflict: 'user_id' });
    if (error) { setStatus('error'); return; }
    await refresh();
    setStatus('saved');
    setTimeout(() => setStatus('idle'), 3000);
  }

  if (!form) return <div className="text-center py-16 text-gray-400 text-sm">Chargement…</div>;

  const tabs = [
    { key: 'identity', label: 'Identité', icon: Building2 },
    { key: 'style', label: 'Style & Couleurs', icon: Palette },
    { key: 'invoice', label: 'Facturation', icon: FileText },
    { key: 'plan', label: 'Mon plan', icon: Crown },
  ] as const;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Paramètres entreprise</h1>
        <p className="text-sm text-gray-500 mt-1">Personnalisez l'identité et l'apparence de vos documents.</p>
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Icon className="w-4 h-4" />{label}
          </button>
        ))}
      </div>

      <form onSubmit={save} className="space-y-6">
        {tab === 'identity' && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-2 mb-1"><Building2 className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Informations légales</h2></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Nom de l'entreprise *</label>
                  <input required value={form.company_name} onChange={e => set('company_name', e.target.value)} placeholder="Acme SAS" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>SIRET</label>
                  <input value={form.siret} onChange={e => set('siret', e.target.value)} placeholder="123 456 789 00012" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>N° TVA intracommunautaire</label>
                  <input value={form.vat_number} onChange={e => set('vat_number', e.target.value)} placeholder="FR12345678901" className={inputCls} />
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1"><MapPin className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Adresse</h2></div>
              <div>
                <label className={labelCls}>Adresse</label>
                <input value={form.address} onChange={e => set('address', e.target.value)} placeholder="12 rue de la Paix" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Code postal</label>
                  <input value={form.postal_code} onChange={e => set('postal_code', e.target.value)} placeholder="75001" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Ville</label>
                  <input value={form.city} onChange={e => set('city', e.target.value)} placeholder="Paris" className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Pays</label>
                <input value={form.country} onChange={e => set('country', e.target.value)} placeholder="France" className={inputCls} />
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1"><Phone className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Contact</h2></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Téléphone</label>
                  <input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+33 1 23 45 67 89" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Email de facturation</label>
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="facturation@acme.fr" className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Site web</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input value={form.website} onChange={e => set('website', e.target.value)} placeholder="https://acme.fr" className={`${inputCls} pl-9`} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'style' && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-2 mb-1"><Upload className="w-4 h-4 text-blue-600" /><h2 className="font-semibold text-gray-800">Logo</h2></div>
              <div className="flex items-center gap-4">
                <label className="relative cursor-pointer group">
                  <div className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-200 group-hover:border-blue-400 flex items-center justify-center bg-gray-50 group-hover:bg-blue-50 overflow-hidden transition-colors">
                    {form.logo_url ? (
                      <img src={form.logo_url} alt="Logo" className="w-full h-full object-contain p-1" />
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <Upload className="w-6 h-6 text-gray-300 group-hover:text-blue-400 transition-colors" />
                        <span className="text-xs text-gray-400 group-hover:text-blue-500 transition-colors">Cliquer</span>
                      </div>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = ev => set('logo_url', ev.target?.result as string);
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                <div className="text-sm text-gray-500 space-y-1">
                  <p className="font-medium text-gray-700">Cliquez sur la zone pour télécharger</p>
                  <p className="text-xs text-gray-400">PNG, SVG, JPG — recommandé 200×200px</p>
                  {form.logo_url && (
                    <button type="button" onClick={() => set('logo_url', '')} className="flex items-center gap-1 text-xs text-red-500 hover:text-red-600 transition-colors mt-1">
                      <X className="w-3 h-3" /> Supprimer le logo
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-2 mb-1"><Palette className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Couleurs</h2></div>
              <div>
                <label className={labelCls}>Palettes prédéfinies</label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_PALETTES.map(p => (
                    <button key={p.primary} type="button" onClick={() => { set('primary_color', p.primary); set('secondary_color', p.secondary); }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${form.primary_color === p.primary ? 'border-gray-400 bg-gray-50 shadow-sm' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-white/50 shadow-sm" style={{ background: p.primary }} />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Couleur principale</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.primary_color} onChange={e => set('primary_color', e.target.value)} className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white" />
                    <input value={form.primary_color} onChange={e => set('primary_color', e.target.value)} className={`${inputCls} flex-1`} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Couleur secondaire</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.secondary_color} onChange={e => set('secondary_color', e.target.value)} className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white" />
                    <input value={form.secondary_color} onChange={e => set('secondary_color', e.target.value)} className={`${inputCls} flex-1`} />
                  </div>
                </div>
              </div>
              <div className="rounded-xl p-4 flex items-center gap-3" style={{ background: form.primary_color }}>
                <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                  {form.logo_url ? <img src={form.logo_url} alt="" className="w-6 h-6 object-contain" /> : <Building2 className="w-4 h-4 text-white" />}
                </div>
                <span className="text-white font-semibold text-sm" style={{ fontFamily: form.font_family }}>{form.company_name || 'Votre Entreprise'}</span>
                <span className="ml-auto text-white/60 text-xs">Aperçu sidebar</span>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1"><Type className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Typographie</h2></div>
              <div>
                <label className={labelCls}>Police d'écriture</label>
                <select value={form.font_family} onChange={e => set('font_family', e.target.value)} className={inputCls}>
                  {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
                <p className="mt-2 text-sm text-gray-600 px-3 py-2 bg-gray-50 rounded-lg" style={{ fontFamily: form.font_family }}>
                  Aperçu : « Bonjour, voici votre facture. Merci pour votre confiance. »
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'invoice' && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1"><FileText className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Numérotation</h2></div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Préfixe des factures</label>
                  <input required value={form.invoice_prefix} onChange={e => set('invoice_prefix', e.target.value.toUpperCase())} placeholder="FAC" maxLength={6} className={inputCls} />
                  <p className="text-xs text-gray-400 mt-1">Ex: FAC → FAC-0001</p>
                </div>
                <div className="flex items-end">
                  <div className="text-sm font-mono px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 bg-gray-50 w-full text-center">
                    {form.invoice_prefix || 'FAC'}-0042
                  </div>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1"><FileText className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Pied de page</h2></div>
              <div>
                <label className={labelCls}>Texte de pied de page des factures</label>
                <textarea value={form.invoice_footer} onChange={e => set('invoice_footer', e.target.value)} rows={3} placeholder="Ex: Merci pour votre confiance. Paiement par virement bancaire : IBAN FR76..." className={`${inputCls} resize-none`} />
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-teal-600" /><h2 className="font-semibold text-gray-800">Conditions générales de vente</h2></div>
              <p className="text-xs text-gray-500">Apparaîtront sur chaque facture. Modifiables à tout moment.</p>
              <textarea value={form.terms_and_conditions} onChange={e => set('terms_and_conditions', e.target.value)} rows={8} placeholder="Saisissez vos conditions générales de vente…" className={`${inputCls} resize-y min-h-[180px]`} />
            </div>
          </div>
        )}

        {tab !== 'plan' && (
          <div className="flex items-center justify-between gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4">
            <div className="text-sm">
              {status === 'saved' && <span className="flex items-center gap-1.5 text-green-600"><CheckCircle className="w-4 h-4" /> Paramètres enregistrés</span>}
              {status === 'error' && <span className="flex items-center gap-1.5 text-red-500"><AlertCircle className="w-4 h-4" /> Une erreur est survenue</span>}
            </div>
            <button type="submit" disabled={status === 'saving'} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-50" style={{ background: form.primary_color }}>
              <Save className="w-4 h-4" />
              {status === 'saving' ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        )}

        {tab === 'plan' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PLANS.map(p => {
                const isCurrent = p.key === plan;
                const isUpgrade = ['free', 'starter', 'pro'].indexOf(p.key) > ['free', 'starter', 'pro'].indexOf(plan);
                return (
                  <div key={p.key} className={`relative bg-white rounded-2xl border-2 p-6 flex flex-col gap-4 transition-all ${
                    isCurrent ? 'border-teal-500 shadow-md' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                    {isCurrent && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-teal-500 text-white text-xs font-semibold px-3 py-1 rounded-full">
                        Plan actuel
                      </span>
                    )}
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        {p.key === 'pro' && <Crown className="w-4 h-4 text-amber-500" />}
                        <h3 className="font-bold text-gray-900 text-lg">{PLAN_FEATURES[p.key].label}</h3>
                      </div>
                      <div className="text-2xl font-bold text-gray-900">{p.price}</div>
                    </div>
                    <ul className="space-y-2 flex-1">
                      {p.features.map(f => (
                        <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                          <Check className="w-4 h-4 text-teal-500 mt-0.5 shrink-0" />
                          {f}
                        </li>
                      ))}
                      {!PLAN_FEATURES[p.key].einvoice && (
                        <li className="flex items-start gap-2 text-sm text-gray-400">
                          <Lock className="w-4 h-4 mt-0.5 shrink-0" />
                          Facturation électronique
                        </li>
                      )}
                    </ul>
                    <button
                      type="button"
                      disabled={isCurrent || !isUpgrade}
                      className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        isCurrent
                          ? 'bg-teal-50 text-teal-600 cursor-default'
                          : isUpgrade
                          ? 'bg-gray-900 text-white hover:bg-gray-700'
                          : 'bg-gray-100 text-gray-400 cursor-default'
                      }`}
                    >
                      {isCurrent ? 'Plan actuel' : isUpgrade ? p.cta : 'Plan inférieur'}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-gray-400 text-center">
              Pour changer de plan, contactez le support ou demandez à votre administrateur.
            </p>
          </div>
        )}
      </form>
    </div>
  );
}
