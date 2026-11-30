-- Database-level limits on fields a user can write to their own profile.
--
-- PATCH /api/settings validates these (lib/validation/settings.ts), but the
-- columns are also granted to `authenticated` for direct PostgREST updates
-- (20260920000001), so the API is not the only way in.
--
-- The constraints are fully validated, not NOT VALID: Postgres checks a NOT
-- VALID constraint on every later write to a row, so one old out-of-range
-- value would make every update to that profile fail, including Stripe
-- status changes and the card count. So old values are brought into range
-- first. On 30 Nov 2026 that was one profile with a 15-mile search; Home
-- already capped it at 10 when showing homes, so the customer sees no change.

UPDATE profiles SET search_radius_miles = 10 WHERE search_radius_miles > 10;
UPDATE profiles SET search_radius_miles = 1 WHERE search_radius_miles < 1;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_radius_1_to_10
    CHECK (search_radius_miles IS NULL OR search_radius_miles BETWEEN 1 AND 10),
  ADD CONSTRAINT profiles_prices_sane
    CHECK (
      (min_price IS NULL OR min_price >= 0)
      AND (max_price IS NULL OR max_price >= 0)
      AND (min_price IS NULL OR max_price IS NULL OR min_price < max_price)
    ),
  ADD CONSTRAINT profiles_property_types_known
    CHECK (property_types IS NULL OR property_types <@ ARRAY['D','S','T','F','O']::text[]);

-- Design files must be this project's public postcard-designs URLs in the
-- user's own folder. Anything that writes a shared file (a default back, say)
-- onto a profile must change this first.
ALTER TABLE profiles
  ADD CONSTRAINT profiles_design_urls_own_folder
    CHECK (
      (postcard_design_url IS NULL OR postcard_design_url LIKE
        'https://dgscubksafqxpccjsqis.supabase.co/storage/v1/object/public/postcard-designs/' || id::text || '/%')
      AND (postcard_design_back_url IS NULL OR postcard_design_back_url LIKE
        'https://dgscubksafqxpccjsqis.supabase.co/storage/v1/object/public/postcard-designs/' || id::text || '/%')
    );
