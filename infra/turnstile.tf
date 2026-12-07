# The Turnstile widget on the sign-up and sign-in forms (docs/decisions/0026-turnstile-bot-check.md),
# on the app host only. Its site key is public, for the Worker to show the widget with; its secret
# becomes the Worker secret TURNSTILE_SECRET, set by hand with `wrangler secret put`
# (docs/DEPLOYMENT.md). The code that uses both comes in the next change of plan 04.
resource "cloudflare_turnstile_widget" "sign_in" {
  account_id = var.account_id
  name       = "KODE sign-in"
  domains    = ["app.${var.zone_name}"]
  mode       = "managed"
  region     = "world"
}
