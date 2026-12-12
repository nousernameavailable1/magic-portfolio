// Checked before committing a deployment, including on an already migrated database.
export const tables = {
  schema_migrations: "name,applied_at",
  wall_submissions: "id,body,status,pinned,admin_note,created_at,reviewed_at,published_at",
  wall_reactions: "submission_id,visitor_id,created_at",
  site_text: "key,value,updated_at",
  site_text_defaults: "key,value,updated_at",
  wall_bypass_settings: "id,suffix,enabled,updated_at",
  uber_bypass_settings: "id,suffix,enabled,updated_at",
  site_visitors: "id,first_seen_at,last_seen_at",
  site_visits: "id,visitor_id,created_at",
  public_route_locks: "path,locked,listed,updated_at",
  route_policy_version: "id,version",
  admin_sessions: "id,expires_at",
  rate_limits: "bucket,hits,expires_at",
  fakemail_aliases:
    "id,local_part,email,cloudflare_rule_id,operation_id,retry_at,attempts,cleanup_error,expires_at,created_at,deleted_at",
  about_collections: "key,value,revision",
  notes:
    "id,revision,title,slug,summary,body,public,created_at,updated_at,published_at,private_password_hash",
  random_messages: "id,body,category,source,active,created_at,updated_at",
  ride_reviews:
    "id,receipt_id,stars,created_at,reviewer_name,body,status,pinned,admin_note,reviewed_at,published_at,invoice_id,invoice_token",
  invoice_counters: "year,last_number",
  invoices:
    "id,number,document,status,revision,issued_at,sent_at,paid_at,voided_at,published_at,updated_at,source",
  ride_invoice_settings: "id,enabled,template",
};
