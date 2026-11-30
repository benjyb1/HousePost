-- Only subscribers (active or trialing) may read their homes directly.
--
-- Home and GET /api/leads send a non-subscriber only their five open homes
-- (lib/leads/preview.ts), reading the rest with the service-role client. But
-- the "Users can read own leads" policy still let anyone signed in list every
-- one of their leads straight from PostgREST with their own token. This
-- closes that.
--
-- The lead routes (archive, restore, delete, tick-to-send, the archived list
-- and latestBatchMonth) already use the service-role client scoped by
-- user_id, so they work the same for everyone. Sending already requires a
-- subscription. Subscribers see no difference.

DROP POLICY IF EXISTS "Users can read own leads" ON leads;

CREATE POLICY "Users can read own leads"
  ON leads FOR SELECT
  USING (
    auth.uid() = user_id
    AND (
      is_custom
      OR EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = auth.uid()
          AND p.subscription_status IN ('active', 'trialing')
      )
    )
  );
