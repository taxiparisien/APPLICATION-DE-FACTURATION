/*
  # Champs e-invoicing sur clients et invoices

  ## Résumé
  Ajout du support des formats de facturation électronique (Factur-X, UBL).

  ## Modifications

  ### Table clients
  - `invoice_format_preference` VARCHAR(10) DEFAULT 'pdf'
    Préférence de format par défaut pour ce client.
    Valeurs : 'pdf', 'facturx', 'ubl'

  ### Table invoices
  - `invoice_format` VARCHAR(10) DEFAULT 'pdf'
    Format choisi lors de la génération de cette facture.
    Valeurs : 'pdf', 'facturx', 'ubl'
  - `einvoice_status` VARCHAR(20) DEFAULT 'none'
    Statut du workflow e-invoicing.
    Valeurs : 'none', 'pending', 'signed', 'sent', 'acknowledged'
  - `einvoice_file_url` TEXT NULLABLE
    URL du fichier XML structuré généré (Factur-X ou UBL), stocké dans Supabase Storage.

  ## Notes
  1. Les factures existantes gardent invoice_format = 'pdf' et einvoice_status = 'none'
  2. Les clients existants gardent invoice_format_preference = 'pdf'
  3. Contraintes CHECK ajoutées pour garantir l'intégrité des valeurs
*/

-- clients : préférence de format
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'invoice_format_preference'
  ) THEN
    ALTER TABLE clients
      ADD COLUMN invoice_format_preference VARCHAR(10) NOT NULL DEFAULT 'pdf'
      CHECK (invoice_format_preference IN ('pdf', 'facturx', 'ubl'));
  END IF;
END $$;

-- invoices : format choisi
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'invoices' AND column_name = 'invoice_format'
  ) THEN
    ALTER TABLE invoices
      ADD COLUMN invoice_format VARCHAR(10) NOT NULL DEFAULT 'pdf'
      CHECK (invoice_format IN ('pdf', 'facturx', 'ubl'));
  END IF;
END $$;

-- invoices : statut e-invoicing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'invoices' AND column_name = 'einvoice_status'
  ) THEN
    ALTER TABLE invoices
      ADD COLUMN einvoice_status VARCHAR(20) NOT NULL DEFAULT 'none'
      CHECK (einvoice_status IN ('none', 'pending', 'signed', 'sent', 'acknowledged'));
  END IF;
END $$;

-- invoices : URL fichier XML généré
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'invoices' AND column_name = 'einvoice_file_url'
  ) THEN
    ALTER TABLE invoices ADD COLUMN einvoice_file_url TEXT;
  END IF;
END $$;

-- Index pour filtrer par format et statut
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_format
  ON invoices (invoice_format)
  WHERE invoice_format != 'pdf';

CREATE INDEX IF NOT EXISTS idx_invoices_einvoice_status
  ON invoices (einvoice_status)
  WHERE einvoice_status != 'none';
