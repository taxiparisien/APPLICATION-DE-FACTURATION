/*
  # Add SaaS profile fields

  ## Summary
  Extends the existing `profiles` table with SaaS-specific fields for multi-tenant management.

  ## Changes

  ### Modified Table: `profiles`
  - `role` (text) — `'user'` or `'admin'`. Defaults to `'user'`. Admins can access /admin dashboard.
  - `plan` (text) — `'free'`, `'starter'`, or `'pro'`. Defaults to `'free'`.
  - `is_active` (boolean) — Whether the account is active. Admins can suspend users. Defaults to `true`.
  - `trial_ends_at` (timestamptz) — Optional trial expiry date.

  ## Security
  - Existing RLS on `profiles` is preserved.
  - New policy: admins can read and update ALL profiles (needed for admin dashboard).
  - Users retain read/update access to their own profile only.

  ## Plan Feature Matrix
  - `free`: PDF invoices, up to 5 clients, no bilan client, no e-invoice
  - `starter`: PDF + bilan client, up to 50 clients, no e-invoice
  - `pro`: all features including e-invoice (Factur-X/UBL), unlimited clients
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'role'
  ) THEN
    ALTER TABLE profiles ADD COLUMN role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'plan'
  ) THEN
    ALTER TABLE profiles ADD COLUMN plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'pro'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_active boolean NOT NULL DEFAULT true;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'trial_ends_at'
  ) THEN
    ALTER TABLE profiles ADD COLUMN trial_ends_at timestamptz DEFAULT NULL;
  END IF;
END $$;

-- Admin read policy: admins can see all profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Admins can read all profiles'
  ) THEN
    CREATE POLICY "Admins can read all profiles"
      ON profiles FOR SELECT
      TO authenticated
      USING (
        auth.uid() = id
        OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      );
  END IF;
END $$;

-- Admin update policy: admins can update any profile (for suspend/plan change)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Admins can update all profiles'
  ) THEN
    CREATE POLICY "Admins can update all profiles"
      ON profiles FOR UPDATE
      TO authenticated
      USING (
        auth.uid() = id
        OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      )
      WITH CHECK (
        auth.uid() = id
        OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      );
  END IF;
END $$;
