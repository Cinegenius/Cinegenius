-- Additive preference. Some installations already reserve auto/light/dark.
-- Extend that exact contract with none; do not rewrite logos, settings or access.
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS logo_background text NOT NULL DEFAULT 'auto';
ALTER TABLE public.companies
  DROP CONSTRAINT IF EXISTS companies_logo_background_check,
  ADD CONSTRAINT companies_logo_background_check CHECK (logo_background IN ('auto', 'light', 'dark', 'none'));
COMMENT ON COLUMN public.companies.logo_background IS 'Logo backing preference. auto examines the already displayed image locally; original media stays unchanged.';
NOTIFY pgrst, 'reload schema';
