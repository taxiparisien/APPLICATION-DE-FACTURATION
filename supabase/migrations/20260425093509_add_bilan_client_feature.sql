/*
  # Bilan Client Feature

  ## Résumé
  Ajout des éléments nécessaires au calcul du chiffre d'affaires par client.
  Seules les factures avec status = 'paid' sont considérées comme validées.

  ## Modifications

  ### Table invoices
  - Ajout colonne `validated_at` (TIMESTAMPTZ, nullable) : date/heure de validation (paiement)
  - Trigger automatique : quand status passe à 'paid', validated_at est défini à now()
  - Trigger automatique : quand status quitte 'paid', validated_at est remis à NULL

  ### Table exchange_rates (nouvelle)
  - `currency` VARCHAR(3) PK : code devise (EUR, USD, GBP...)
  - `rate_to_base` NUMERIC(18,8) : taux de conversion vers la devise de base (EUR)
  - `updated_at` TIMESTAMPTZ : dernière mise à jour

  ### Vue matérialisée client_revenue_summary
  - Agrège le CA par client, année, mois pour les factures paid uniquement
  - Colonnes : client_id, year, month, monthly_revenue, annual_revenue, total_revenue, currency
  - Index sur client_id, year, month pour performance

  ## Sécurité
  - RLS activé sur exchange_rates
  - La vue matérialisée est accessible en lecture aux utilisateurs authentifiés via une fonction sécurisée

  ## Notes
  1. validated_at est rempli automatiquement par trigger, pas manuellement
  2. Les factures déjà 'paid' avant cette migration auront validated_at = updated_at
  3. La vue matérialisée doit être rafraîchie après chaque paiement (via edge function)
*/

-- 1. Ajouter validated_at sur invoices
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'invoices' AND column_name = 'validated_at'
  ) THEN
    ALTER TABLE invoices ADD COLUMN validated_at TIMESTAMPTZ;
  END IF;
END $$;

-- 2. Backfill : les factures déjà paid reçoivent validated_at = updated_at
UPDATE invoices
SET validated_at = updated_at
WHERE status = 'paid' AND validated_at IS NULL;

-- 3. Trigger pour gérer validated_at automatiquement
CREATE OR REPLACE FUNCTION set_invoice_validated_at()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'paid' AND (OLD.status IS DISTINCT FROM 'paid') THEN
    NEW.validated_at = now();
  ELSIF NEW.status != 'paid' AND OLD.status = 'paid' THEN
    NEW.validated_at = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS invoice_validated_at_trigger ON invoices;
CREATE TRIGGER invoice_validated_at_trigger
  BEFORE UPDATE ON invoices
  FOR EACH ROW
  EXECUTE FUNCTION set_invoice_validated_at();

-- 4. Table exchange_rates
CREATE TABLE IF NOT EXISTS exchange_rates (
  currency VARCHAR(3) PRIMARY KEY,
  rate_to_base NUMERIC(18,8) NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE exchange_rates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read exchange rates"
  ON exchange_rates FOR SELECT
  TO authenticated
  USING (true);

-- Taux de base par défaut
INSERT INTO exchange_rates (currency, rate_to_base) VALUES
  ('EUR', 1.0),
  ('USD', 0.92),
  ('GBP', 1.17),
  ('CHF', 1.04),
  ('CAD', 0.68)
ON CONFLICT (currency) DO NOTHING;

-- 5. Vue matérialisée client_revenue_summary
DROP MATERIALIZED VIEW IF EXISTS client_revenue_summary;

CREATE MATERIALIZED VIEW client_revenue_summary AS
SELECT
  i.client_id,
  i.user_id,
  i.currency,
  EXTRACT(YEAR FROM i.validated_at)::INT AS year,
  EXTRACT(MONTH FROM i.validated_at)::INT AS month,
  SUM(i.total) AS monthly_revenue,
  SUM(SUM(i.total)) OVER (
    PARTITION BY i.client_id, i.currency, EXTRACT(YEAR FROM i.validated_at)
  ) AS annual_revenue,
  SUM(SUM(i.total)) OVER (
    PARTITION BY i.client_id, i.currency
  ) AS total_revenue
FROM invoices i
WHERE i.status = 'paid'
  AND i.validated_at IS NOT NULL
GROUP BY
  i.client_id,
  i.user_id,
  i.currency,
  EXTRACT(YEAR FROM i.validated_at),
  EXTRACT(MONTH FROM i.validated_at);

-- Index pour performances
CREATE INDEX IF NOT EXISTS idx_client_revenue_client_id
  ON client_revenue_summary (client_id);

CREATE INDEX IF NOT EXISTS idx_client_revenue_user_year_month
  ON client_revenue_summary (user_id, year, month);

CREATE INDEX IF NOT EXISTS idx_client_revenue_client_year_month
  ON client_revenue_summary (client_id, year, month);

-- 6. Fonction de refresh sécurisée
CREATE OR REPLACE FUNCTION refresh_client_revenue_summary()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW client_revenue_summary;
END;
$$;

-- 7. Index sur invoices pour accélérer les calculs
CREATE INDEX IF NOT EXISTS idx_invoices_status_validated
  ON invoices (status, validated_at)
  WHERE status = 'paid';

CREATE INDEX IF NOT EXISTS idx_invoices_client_paid
  ON invoices (client_id, validated_at)
  WHERE status = 'paid';
