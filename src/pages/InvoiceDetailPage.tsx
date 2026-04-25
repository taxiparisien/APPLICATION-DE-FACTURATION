import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Send, CheckCircle, Printer, Trash2, Building2, FileCode2, Download, ChevronDown, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import { formatCurrency, formatDate } from '../lib/format';
import { InvoiceStatusBadge } from '../components/StatusBadge';
import type { Invoice, InvoiceItem, Client } from '../lib/database.types';

const FORMAT_LABELS: Record<'pdf' | 'facturx' | 'ubl', string> = {
  pdf: 'Standard PDF',
  facturx: 'Factur-X',
  ubl: 'UBL 2.1',
};

const EINVOICE_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  none: { label: 'Non généré', color: 'bg-gray-100 text-gray-500' },
  pending: { label: 'En attente', color: 'bg-amber-100 text-amber-700' },
  signed: { label: 'Signé', color: 'bg-blue-100 text-blue-700' },
  sent: { label: 'Transmis', color: 'bg-teal-100 text-teal-700' },
  acknowledged: { label: 'Accusé réception', color: 'bg-green-100 text-green-700' },
};

export default function InvoiceDetailPage() {
  const { user } = useAuth();
  const { company } = useCompany();
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const formatMenuRef = useRef<HTMLDivElement>(null);

  const primaryColor = company?.primary_color || '#0f766e';
  const fontFamily = company?.font_family || 'Inter';
  const companyName = company?.company_name || '';
  const logoUrl = company?.logo_url || '';

  useEffect(() => {
    if (!user || !id) return;
    Promise.all([
      supabase.from('invoices').select('*').eq('id', id).eq('user_id', user.id).maybeSingle(),
      supabase.from('invoice_items').select('*').eq('invoice_id', id),
    ]).then(([inv, itms]) => {
      if (!inv.data) { navigate('/invoices'); return; }
      setInvoice(inv.data);
      setItems(itms.data ?? []);
      supabase.from('clients').select('*').eq('id', inv.data.client_id).maybeSingle()
        .then(({ data }) => { setClient(data); setLoading(false); });
    });
  }, [id, user, navigate]);

  async function markAs(status: Invoice['status']) {
    if (!invoice) return;
    await supabase.from('invoices').update({ status }).eq('id', invoice.id);
    setInvoice(prev => prev ? { ...prev, status } : prev);
  }

  async function generateInvoice(format: 'pdf' | 'facturx' | 'ubl') {
    if (!invoice) return;
    setFormatMenuOpen(false);

    if (format === 'pdf') {
      window.print();
      return;
    }

    setGenerating(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/invoice-generate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ invoice_id: invoice.id, invoice_format: format }),
        }
      );
      const data = await res.json();
      if (data.file_url) {
        setInvoice(prev => prev ? { ...prev, invoice_format: format, einvoice_status: 'pending', einvoice_file_url: data.file_url } : prev);
        window.open(data.file_url, '_blank');
      }
    } finally {
      setGenerating(false);
    }
  }

  async function deleteInvoice() {
    if (!confirm('Supprimer cette facture ?')) return;
    await supabase.from('invoices').delete().eq('id', id!);
    navigate('/invoices');
  }

  if (loading) return <div className="text-center py-16 text-gray-400">Chargement…</div>;
  if (!invoice) return null;

  const companyAddress = [
    company?.address,
    [company?.postal_code, company?.city].filter(Boolean).join(' '),
    company?.country,
  ].filter(Boolean).join(', ');

  return (
    <div className="max-w-3xl mx-auto space-y-5" style={{ fontFamily }}>
      <div className="flex items-center gap-3 print:hidden">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-bold text-gray-900">{invoice.invoice_number}</h1>
          <InvoiceStatusBadge status={invoice.status} />
          {invoice.invoice_format !== 'pdf' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              <FileCode2 className="w-3 h-3" />
              {FORMAT_LABELS[invoice.invoice_format]}
            </span>
          )}
          {invoice.einvoice_status && invoice.einvoice_status !== 'none' && (() => {
            const s = EINVOICE_STATUS_LABELS[invoice.einvoice_status] ?? EINVOICE_STATUS_LABELS.none;
            return (
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${s.color}`}>
                <Clock className="w-3 h-3" />
                {s.label}
              </span>
            );
          })()}
        </div>
        <div className="flex items-center gap-2">
          {invoice.status === 'draft' && (
            <button onClick={() => markAs('sent')} className="flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors" style={{ color: primaryColor }}>
              <Send className="w-4 h-4" /> Envoyer
            </button>
          )}
          {invoice.status === 'sent' && (
            <button onClick={() => markAs('paid')} className="flex items-center gap-2 text-sm font-medium text-green-600 hover:text-green-700 px-3 py-2 rounded-lg hover:bg-green-50 transition-colors">
              <CheckCircle className="w-4 h-4" /> Marquer payée
            </button>
          )}
          <Link to={`/invoices/${id}/edit`} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
            <Pencil className="w-4 h-4" />
          </Link>

          {/* Menu génération */}
          <div className="relative" ref={formatMenuRef}>
            <button
              onClick={() => setFormatMenuOpen(v => !v)}
              disabled={generating}
              className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors disabled:opacity-50"
            >
              {generating ? <Clock className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Générer
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {formatMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-xl border border-gray-100 shadow-lg z-20 overflow-hidden">
                {/* PDF — actif */}
                <button
                  onClick={() => { setFormatMenuOpen(false); window.print(); }}
                  className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 transition-colors flex items-center gap-2.5 text-gray-700"
                >
                  <Printer className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Standard PDF</span>
                </button>

                {/* Factur-X — désactivé */}
                <div className="relative group">
                  <div className="w-full text-left px-4 py-3 text-sm flex items-center gap-2.5 text-gray-500 cursor-not-allowed select-none">
                    <FileCode2 className="w-4 h-4 text-gray-400 shrink-0" />
                    <div>
                      <div className="font-medium text-gray-600">Factur-X</div>
                      <div className="text-xs text-gray-400">PDF/A-3 + XML EN16931</div>
                    </div>
                    <span className="ml-auto text-xs bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded-md font-semibold shrink-0">Bientôt</span>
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
                  <div className="w-full text-left px-4 py-3 text-sm flex items-center gap-2.5 text-gray-500 cursor-not-allowed select-none">
                    <FileCode2 className="w-4 h-4 text-gray-400 shrink-0" />
                    <div>
                      <div className="font-medium text-gray-600">UBL 2.1</div>
                      <div className="text-xs text-gray-400">PEPPOL BIS Billing 3.0</div>
                    </div>
                    <span className="ml-auto text-xs bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded-md font-semibold shrink-0">Bientôt</span>
                  </div>
                  <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block z-30 pointer-events-none">
                    <div className="bg-gray-800 text-white text-xs rounded-lg px-3 py-1.5 whitespace-nowrap shadow-lg">
                      Disponible prochainement
                      <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-gray-800" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {invoice.einvoice_file_url && (
            <a
              href={invoice.einvoice_file_url}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-xl hover:bg-blue-50 text-blue-600 transition-colors"
              title="Télécharger le fichier électronique"
            >
              <FileCode2 className="w-4 h-4" />
            </a>
          )}
          <button onClick={deleteInvoice} className="p-2 rounded-xl hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm print:shadow-none print:border-none overflow-hidden">
        <div className="px-8 py-6 flex items-center justify-between gap-6" style={{ background: primaryColor }}>
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="h-12 w-auto object-contain" />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
            )}
            {companyName && (
              <div>
                <div className="text-white font-bold text-lg leading-tight">{companyName}</div>
                {companyAddress && <div className="text-white/70 text-xs mt-0.5">{companyAddress}</div>}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-white/70 text-xs uppercase tracking-widest font-semibold mb-0.5">Facture</div>
            <div className="text-white font-bold text-xl">{invoice.invoice_number}</div>
          </div>
        </div>

        <div className="p-8">
          <div className="flex justify-end gap-8 mb-8 text-sm">
            <div className="text-right space-y-1">
              <div className="text-gray-400 text-xs uppercase tracking-wide font-semibold">Date d'émission</div>
              <div className="text-gray-800 font-medium">{formatDate(invoice.issue_date)}</div>
            </div>
            <div className="text-right space-y-1">
              <div className="text-gray-400 text-xs uppercase tracking-wide font-semibold">Échéance</div>
              <div className="text-gray-800 font-medium">{formatDate(invoice.due_date)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 mb-8">
            {(company?.siret || company?.vat_number || company?.email || company?.phone) && (
              <div>
                <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">De</div>
                <div className="font-semibold text-gray-900">{companyName}</div>
                {company?.email && <div className="text-sm text-gray-500">{company.email}</div>}
                {company?.phone && <div className="text-sm text-gray-500">{company.phone}</div>}
                {company?.siret && <div className="text-sm text-gray-500">SIRET: {company.siret}</div>}
                {company?.vat_number && <div className="text-sm text-gray-500">TVA: {company.vat_number}</div>}
              </div>
            )}
            {client && (
              <div>
                <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Facturé à</div>
                <div className="font-semibold text-gray-900">{client.name}</div>
                {client.email && <div className="text-sm text-gray-500">{client.email}</div>}
                {client.address && <div className="text-sm text-gray-500 whitespace-pre-line">{client.address}</div>}
                {client.tax_id && <div className="text-sm text-gray-500">TVA: {client.tax_id}</div>}
              </div>
            )}
          </div>

          <table className="w-full text-sm mb-6">
            <thead>
              <tr style={{ borderBottom: `2px solid ${primaryColor}` }}>
                <th className="text-left py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Description</th>
                <th className="text-right py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Qté</th>
                <th className="text-right py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Prix HT</th>
                <th className="text-right py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">TVA%</th>
                <th className="text-right py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map(item => (
                <tr key={item.id}>
                  <td className="py-3 text-gray-700">{item.description}</td>
                  <td className="py-3 text-right text-gray-600">{item.quantity}</td>
                  <td className="py-3 text-right text-gray-600">{formatCurrency(item.unit_price, invoice.currency)}</td>
                  <td className="py-3 text-right text-gray-600">{item.tax_rate}%</td>
                  <td className="py-3 text-right font-medium text-gray-900">{formatCurrency(item.amount, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-8">
            <div className="w-60 space-y-2 text-sm">
              <div className="flex justify-between text-gray-500">
                <span>Sous-total HT</span>
                <span>{formatCurrency(invoice.subtotal, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>TVA</span>
                <span>{formatCurrency(invoice.tax_amount, invoice.currency)}</span>
              </div>
              <div
                className="flex justify-between font-bold text-white text-base rounded-lg px-3 py-2.5"
                style={{ background: primaryColor }}
              >
                <span>Total TTC</span>
                <span>{formatCurrency(invoice.total, invoice.currency)}</span>
              </div>
            </div>
          </div>

          {invoice.notes && (
            <div className="mb-6 pt-5 border-t border-gray-100">
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</div>
              <p className="text-sm text-gray-600 whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}

          {(company?.invoice_footer || company?.terms_and_conditions) && (
            <div className="border-t border-gray-100 pt-5 space-y-3">
              {company.invoice_footer && (
                <p className="text-sm text-gray-600 whitespace-pre-line">{company.invoice_footer}</p>
              )}
              {company.terms_and_conditions && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Conditions générales</div>
                  <p className="text-xs text-gray-500 whitespace-pre-line leading-relaxed">{company.terms_and_conditions}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
