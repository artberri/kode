# Sign-in emails go out from no-reply@kode.eus through Cloudflare Email Sending
# (docs/decisions/0009-cloudflare-email-sending.md). Onboarding the zone's apex as a sending domain
# adds its SPF, DKIM and DMARC records. "Email preview" stays off, so sign-in links and codes never
# sit in the dashboard's activity log. The Worker's binding is in wrangler.jsonc; the destination
# addresses verified for testing before the Workers Paid plan are personal, so they stay in the
# dashboard (docs/DEPLOYMENT.md).
resource "cloudflare_email_sending_subdomain" "kode" {
  zone_id         = local.zone_id
  name            = var.zone_name
  preview_enabled = false

  lifecycle {
    prevent_destroy = true
  }
}
