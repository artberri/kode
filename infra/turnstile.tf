# The Turnstile widget on the sign-up and sign-in forms and on the report form
# (docs/decisions/0026-turnstile-bot-check.md), on the app host and the site. Its site key is
# public: wrangler.jsonc carries it as TURNSTILE_SITE_KEY, and the deploy job checks the two agree (scripts/check-binding-ids.mts). Its secret is the
# Worker secret TURNSTILE_SECRET, set by hand with `wrangler secret put` (docs/DEPLOYMENT.md).
resource "cloudflare_turnstile_widget" "sign_in" {
  account_id = var.account_id
  name       = "KODE sign-in"
  domains    = [var.zone_name, "app.${var.zone_name}"]
  mode       = "managed"
  region     = "world"
}
