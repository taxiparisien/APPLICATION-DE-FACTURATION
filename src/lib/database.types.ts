export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          company_name: string;
          address: string;
          tax_id: string;
          currency: string;
          role: 'user' | 'admin';
          plan: 'free' | 'starter' | 'pro';
          is_active: boolean;
          trial_ends_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & { id: string };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
      };
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string;
          phone: string;
          address: string;
          tax_id: string;
          currency: string;
          notes: string;
          invoice_format_preference: 'pdf' | 'facturx' | 'ubl';
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['clients']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['clients']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      services: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string;
          unit_price: number;
          currency: string;
          unit: string;
          tax_rate: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['services']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['services']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      invoices: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          invoice_number: string;
          status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
          issue_date: string;
          due_date: string;
          subtotal: number;
          tax_amount: number;
          total: number;
          currency: string;
          notes: string;
          stripe_payment_intent_id: string | null;
          invoice_format: 'pdf' | 'facturx' | 'ubl';
          einvoice_status: 'none' | 'pending' | 'signed' | 'sent' | 'acknowledged';
          einvoice_file_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['invoices']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['invoices']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      invoice_items: {
        Row: {
          id: string;
          invoice_id: string;
          service_id: string | null;
          description: string;
          quantity: number;
          unit_price: number;
          tax_rate: number;
          amount: number;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['invoice_items']['Row'], 'id' | 'created_at'>;
        Update: Partial<Omit<Database['public']['Tables']['invoice_items']['Row'], 'id' | 'created_at'>>;
      };
      payments: {
        Row: {
          id: string;
          invoice_id: string;
          user_id: string;
          amount: number;
          currency: string;
          status: 'pending' | 'succeeded' | 'failed' | 'refunded';
          stripe_payment_intent_id: string | null;
          stripe_charge_id: string | null;
          payment_method: string;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['payments']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['payments']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          stripe_subscription_id: string | null;
          stripe_customer_id: string | null;
          plan_name: string;
          amount: number;
          currency: string;
          interval: 'day' | 'week' | 'month' | 'year';
          status: 'active' | 'past_due' | 'cancelled' | 'trialing';
          current_period_start: string | null;
          current_period_end: string | null;
          trial_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['subscriptions']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['subscriptions']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      time_entries: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          service_id: string | null;
          invoice_id: string | null;
          description: string;
          started_at: string;
          stopped_at: string | null;
          duration_minutes: number | null;
          daily_rate: number;
          amount: number;
          billable: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['time_entries']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['time_entries']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
      company_settings: {
        Row: {
          id: string;
          user_id: string;
          company_name: string;
          logo_url: string;
          primary_color: string;
          secondary_color: string;
          font_family: string;
          address: string;
          city: string;
          postal_code: string;
          country: string;
          phone: string;
          email: string;
          website: string;
          siret: string;
          vat_number: string;
          terms_and_conditions: string;
          invoice_footer: string;
          invoice_prefix: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['company_settings']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Database['public']['Tables']['company_settings']['Row'], 'id' | 'user_id' | 'created_at'>>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Client = Database['public']['Tables']['clients']['Row'];
export type Service = Database['public']['Tables']['services']['Row'];
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type InvoiceItem = Database['public']['Tables']['invoice_items']['Row'];
export type Payment = Database['public']['Tables']['payments']['Row'];
export type Subscription = Database['public']['Tables']['subscriptions']['Row'];
export type TimeEntry = Database['public']['Tables']['time_entries']['Row'];
export type CompanySettings = Database['public']['Tables']['company_settings']['Row'];

export type InvoiceWithClient = Invoice & { clients: Pick<Client, 'name' | 'email'> };
export type PaymentWithInvoice = Payment & { invoices: Pick<Invoice, 'invoice_number' | 'total'> };
