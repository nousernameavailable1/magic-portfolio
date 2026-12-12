ALTER TABLE wall_bypass_settings ALTER COLUMN enabled SET DEFAULT FALSE;
INSERT INTO wall_bypass_settings (id,suffix,enabled)
VALUES (TRUE,gen_random_uuid()::text,FALSE)
ON CONFLICT(id) DO UPDATE SET suffix=EXCLUDED.suffix,enabled=FALSE,updated_at=now()
WHERE lower(trim(wall_bypass_settings.suffix)) IN ('--bypass','');

CREATE TABLE IF NOT EXISTS route_policy_version (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(id),
  version UUID NOT NULL DEFAULT gen_random_uuid()
);
INSERT INTO route_policy_version DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.bump_route_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  UPDATE public.route_policy_version SET version=gen_random_uuid();
  RETURN NULL;
END
$$;
CREATE OR REPLACE TRIGGER route_settings_changed
  AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON public_route_locks
  FOR EACH STATEMENT EXECUTE FUNCTION public.bump_route_version();

CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at);
CREATE INDEX IF NOT EXISTS visits_by_visitor ON site_visits(visitor_id, created_at DESC);
