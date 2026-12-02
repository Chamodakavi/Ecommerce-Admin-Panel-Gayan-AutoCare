-- ============================================================================
-- Migration: Move authentication from plain-text DB columns to Supabase Auth
-- ============================================================================
-- Run this in Supabase SQL Editor AFTER you have created the corresponding
-- users in Supabase Auth (via auth.signUp or the Supabase Dashboard).
--
-- NOTE: This drops the `password` column from both tables. Make sure you have
--       already created Supabase Auth accounts for every email in these tables
--       before running this migration.
-- ============================================================================

-- 1. Remove password column from co-workers table
ALTER TABLE public.coworkers DROP COLUMN IF EXISTS password;

-- 2. Remove password column from owner_profile table
ALTER TABLE public.owner_profile DROP COLUMN IF EXISTS password;

-- 3. (Optional) Add an auth_user_id column to link profiles to Supabase Auth users
--    This lets you query profiles by the Supabase Auth user ID if needed.
ALTER TABLE public.coworkers ADD COLUMN IF NOT EXISTS auth_user_id UUID;
ALTER TABLE public.owner_profile ADD COLUMN IF NOT EXISTS auth_user_id UUID;

-- 4. Create unique indexes on auth_user_id for fast lookups (optional but recommended)
CREATE UNIQUE INDEX IF NOT EXISTS idx_coworkers_auth_user_id
  ON public.coworkers (auth_user_id) WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_profile_auth_user_id
  ON public.owner_profile (auth_user_id) WHERE auth_user_id IS NOT NULL;

-- 5. Update RLS policies to rely on Supabase Auth instead of open access
--    Replace the overly permissive "Allow all" policies with auth-checked policies.

-- Drop old open policies
DROP POLICY IF EXISTS "Allow all operations on coworkers" ON public.coworkers;
DROP POLICY IF EXISTS "Allow all operations on owner_profile" ON public.owner_profile;

-- New policies: only authenticated users can read/write
CREATE POLICY "Authenticated users can manage coworkers"
  ON public.coworkers
  FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can manage owner_profile"
  ON public.owner_profile
  FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================
