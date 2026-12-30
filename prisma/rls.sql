-- Applied after Prisma migrations. App role cannot bypass RLS.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tenants','tenant_memberships','business_profiles','profile_drafts','profile_versions',
    'branding_settings','contact_links','profile_sections','portfolio_categories','portfolio_items',
    'portfolio_images','media_assets','leads','lead_status_history','lead_notes','lead_followups',
    'analytics_events','audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_tenants ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_memberships ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_profiles ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_drafts ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_versions ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_branding ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_contacts ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_sections ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_categories ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_items ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_images ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_media ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_leads ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_history ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_notes ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_followups ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_events ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_audit ON %I', t);
  END LOOP;
END $$;

CREATE POLICY tenant_isolation_tenants ON tenants
  USING (id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_memberships ON tenant_memberships
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_profiles ON business_profiles
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_drafts ON profile_drafts
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_versions ON profile_versions
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_branding ON branding_settings
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_contacts ON contact_links
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_sections ON profile_sections
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_categories ON portfolio_categories
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_items ON portfolio_items
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_images ON portfolio_images
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_media ON media_assets
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_leads ON leads
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_history ON lead_status_history
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_notes ON lead_notes
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_followups ON lead_followups
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_events ON analytics_events
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR current_setting('app.platform', true) = '1');

CREATE POLICY tenant_isolation_audit ON audit_logs
  USING (tenant_id::text = current_setting('app.tenant_id', true) OR tenant_id IS NULL OR current_setting('app.platform', true) = '1')
  WITH CHECK (tenant_id::text = current_setting('app.tenant_id', true) OR tenant_id IS NULL OR current_setting('app.platform', true) = '1');

CREATE OR REPLACE FUNCTION lookup_published_tenant(p_slug text)
RETURNS TABLE(tenant_id uuid, slug text, is_demo boolean, default_locale text, snapshot jsonb)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, t.slug, t.is_demo, bp.default_locale, pv.snapshot
  FROM tenants t
  JOIN business_profiles bp ON bp.tenant_id = t.id
  JOIN profile_versions pv ON pv.id = bp.published_version_id
  WHERE t.slug = p_slug
    AND t.status = 'ACTIVE'
    AND bp.is_public = true
    AND bp.published_version_id IS NOT NULL;
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mebelcalc_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO mebelcalc_app;
CREATE OR REPLACE FUNCTION lookup_user_memberships(p_user uuid)
RETURNS TABLE(
  tenant_id uuid,
  role text,
  permissions jsonb,
  archived_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.tenant_id, m.role::text, m.permissions, m.archived_at
  FROM tenant_memberships m
  WHERE m.user_id = p_user;
$$;

GRANT EXECUTE ON FUNCTION lookup_published_tenant(text) TO mebelcalc_app;
GRANT EXECUTE ON FUNCTION lookup_user_memberships(uuid) TO mebelcalc_app;

CREATE OR REPLACE FUNCTION forbid_profile_version_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'profile_versions are immutable';
END $$;

DROP TRIGGER IF EXISTS profile_versions_immutable ON profile_versions;
CREATE TRIGGER profile_versions_immutable
  BEFORE UPDATE OR DELETE ON profile_versions
  FOR EACH ROW EXECUTE FUNCTION forbid_profile_version_mutation();
