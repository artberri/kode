# The ids wrangler.jsonc binds; CI checks the two agree.

output "d1_database_id" {
  description = "Id of the D1 database kode (the DB binding)."
  value       = cloudflare_d1_database.kode.id
}

output "kv_namespace_id" {
  description = "Id of the KV namespace kode-links (the LINKS binding)."
  value       = cloudflare_workers_kv_namespace.links.id
}

output "turnstile_site_key" {
  description = "Site key of the sign-in forms' Turnstile widget (TURNSTILE_SITE_KEY in wrangler.jsonc)."
  value       = cloudflare_turnstile_widget.sign_in.sitekey
}

output "r2_bucket_name" {
  description = "Name of the R2 bucket kode-uploads (the UPLOADS binding)."
  value       = cloudflare_r2_bucket.uploads.name
}
