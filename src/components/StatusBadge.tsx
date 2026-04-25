import React from 'react';

type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; cls: string }> = {
  draft:     { label: 'Brouillon',  cls: 'bg-gray-100 text-gray-600' },
  sent:      { label: 'Envoyée',    cls: 'bg-blue-100 text-blue-700' },
  paid:      { label: 'Payée',      cls: 'bg-green-100 text-green-700' },
  overdue:   { label: 'En retard',  cls: 'bg-red-100 text-red-700' },
  cancelled: { label: 'Annulée',    cls: 'bg-gray-100 text-gray-400' },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { label, cls } = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}
