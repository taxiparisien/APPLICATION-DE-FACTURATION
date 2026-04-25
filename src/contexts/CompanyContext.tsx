import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import type { CompanySettings } from '../lib/database.types';

const DEFAULTS: Omit<CompanySettings, 'id' | 'user_id' | 'created_at' | 'updated_at'> = {
  company_name: '',
  logo_url: '',
  primary_color: '#2563eb',
  secondary_color: '#1e293b',
  font_family: 'Inter',
  address: '',
  city: '',
  postal_code: '',
  country: 'France',
  phone: '',
  email: '',
  website: '',
  siret: '',
  vat_number: '',
  terms_and_conditions:
    'Les factures sont payables à réception. Tout retard de paiement entraîne des pénalités de retard au taux légal en vigueur. En cas de litige, le tribunal compétent sera celui du siège social du prestataire.',
  invoice_footer: '',
  invoice_prefix: 'FAC',
};

interface CompanyContextValue {
  company: CompanySettings | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const CompanyContext = createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!user) { setCompany(null); setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase
      .from('company_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    setCompany(data ?? ({ ...DEFAULTS, id: '', user_id: user.id, created_at: '', updated_at: '' } as CompanySettings));
    setLoading(false);
  }

  useEffect(() => { load(); }, [user]);

  return (
    <CompanyContext.Provider value={{ company, loading, refresh: load }}>
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany must be used inside CompanyProvider');
  return ctx;
}

export { DEFAULTS as COMPANY_DEFAULTS };
