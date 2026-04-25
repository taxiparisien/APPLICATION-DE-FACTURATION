/*
  # Bucket Storage pour les fichiers e-invoicing

  ## Résumé
  Création du bucket 'einvoices' dans Supabase Storage pour stocker
  les fichiers XML générés (Factur-X et UBL).

  ## Sécurité
  - Accès en lecture restreint au propriétaire du fichier (chemin = user_id/...)
  - Accès en écriture via service_role uniquement (edge function)
  - Le bucket est privé par défaut
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'einvoices',
  'einvoices',
  false,
  5242880, -- 5 MB max
  ARRAY['application/xml', 'text/xml']
)
ON CONFLICT (id) DO NOTHING;

-- Politique : l'utilisateur peut lire ses propres fichiers (chemin user_id/...)
CREATE POLICY "Users can read own einvoices"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'einvoices'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Politique : l'utilisateur peut supprimer ses propres fichiers
CREATE POLICY "Users can delete own einvoices"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'einvoices'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
