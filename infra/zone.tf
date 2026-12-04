# The kode.eus zone setup: the www record and its redirect, the apex's SPF, Zoho Mail's MX and
# DKIM, the ownership verification records, HTTPS, minimum TLS and HSTS. The Custom Domains'
# records for kode.eus and app.kode.eus belong to Wrangler (wrangler.jsonc), not here. Resources
# made by hand first were imported; their import blocks stay so that a lost state is rebuilt by
# planning again (docs/DEPLOYMENT.md, Losing the state).

data "cloudflare_zone" "kode" {
  filter = {
    name = var.zone_name
  }
}

locals {
  zone_id = data.cloudflare_zone.kode.zone_id
}

# A custom domain answers only its exact hostname, so www needs a proxied record of its own for the
# redirect below to catch. Requests never reach 100::.
import {
  to = cloudflare_dns_record.www
  id = "${local.zone_id}/5a22523fb473ec95b91633e61243a604"
}

resource "cloudflare_dns_record" "www" {
  zone_id = local.zone_id
  name    = "www.${var.zone_name}"
  type    = "AAAA"
  content = "100::"
  proxied = true
  ttl     = 1
}

# The zone's single-redirect ruleset: www.kode.eus/<path>?<query> answers 301 to
# https://kode.eus/<path>?<query>.
import {
  to = cloudflare_ruleset.redirects
  id = "zones/${local.zone_id}/95f221db87f44acdb10472062073a483"
}

resource "cloudflare_ruleset" "redirects" {
  zone_id = local.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      description = "Redirect from WWW to root [Template]"
      expression  = "(http.request.full_uri wildcard r\"https://www.*\")"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url = {
            expression = "wildcard_replace(http.request.full_uri, r\"https://www.*\", r\"https://$${1}\")"
          }
        }
      }
    },
  ]
}

# The apex's SPF allows only Zoho Mail, which sends the mailboxes' mail. Sign-in emails go out from
# no-reply@kode.eus with cf-bounce.kode.eus as their bounce address, whose SPF the Email Sending
# onboarding added (infra/email.tf), so they don't need the apex's. Zoho suggests ~all; -all is
# stricter, and DMARC (p=reject) already refuses mail that fails both SPF and DKIM.
resource "cloudflare_dns_record" "apex_spf" {
  zone_id = local.zone_id
  name    = var.zone_name
  type    = "TXT"
  content = "\"v=spf1 include:zohomail.eu -all\""
  ttl     = 1
}

# Mail to @kode.eus goes to Zoho Mail's EU data centre. Don't turn on Cloudflare Email Routing:
# it needs the apex's MX records too.
resource "cloudflare_dns_record" "zoho_mx" {
  for_each = {
    "mx.zoho.eu"  = 10
    "mx2.zoho.eu" = 20
    "mx3.zoho.eu" = 50
  }

  zone_id  = local.zone_id
  name     = var.zone_name
  type     = "MX"
  content  = each.key
  priority = each.value
  ttl      = 1
}

# Zoho Mail's DKIM public key, which signs the mailboxes' mail so it passes DMARC.
resource "cloudflare_dns_record" "zoho_dkim" {
  zone_id = local.zone_id
  name    = "zmail._domainkey.${var.zone_name}"
  type    = "TXT"
  content = "\"v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCCJhU+A1FpLkuYKmxFR/YdCMl4UFMpMGL1KIbl3A0VGI7T0a5J5XsimWHAgs9aK3ySiHTDkNjbWOm2gm9q7TQVugw1v1AQ5Txiz6155qEiR+63p3LXY00GwmuByplvg13AFguRTJ6rcBumyBHfpk6ZDuorbKNZsVhX9fW9LWQOUwIDAQAB\""
  ttl     = 1
}

# Proves to Google that we own kode.eus. Google checks it again from time to time, so it stays.
import {
  to = cloudflare_dns_record.google_site_verification
  id = "${local.zone_id}/4ec209825d77c8f4ccd242f49a607c1c"
}

resource "cloudflare_dns_record" "google_site_verification" {
  zone_id = local.zone_id
  name    = var.zone_name
  type    = "TXT"
  content = "\"google-site-verification=ETSfbJufCnoGUWc1BjX61Kxx63Eh1msElfY5UtoOS4Y\""
  ttl     = 1
}

# Proves to Zoho Mail that we own kode.eus. The code ends in zoho.eu: the account is in Zoho's EU
# data centre.
import {
  to = cloudflare_dns_record.zoho_verification
  id = "${local.zone_id}/6830e3c347883239dc2074d30d94a419"
}

resource "cloudflare_dns_record" "zoho_verification" {
  zone_id = local.zone_id
  name    = var.zone_name
  type    = "TXT"
  content = "\"zoho-verification=zb60425115.zmverify.zoho.eu\""
  ttl     = 1
}

# Redirects http:// to https:// for the whole zone, without spending a redirect rule.
import {
  to = cloudflare_zone_setting.always_use_https
  id = "${local.zone_id}/always_use_https"
}

resource "cloudflare_zone_setting" "always_use_https" {
  zone_id    = local.zone_id
  setting_id = "always_use_https"
  value      = "on"
}

import {
  to = cloudflare_zone_setting.min_tls_version
  id = "${local.zone_id}/min_tls_version"
}

resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = local.zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}

# HSTS with a 1-month max-age, and No-Sniff. Browsers cache HSTS: raise the max-age only after a
# stretch without problems, and turn on subdomains and preload only once every subdomain serves
# HTTPS.
import {
  to = cloudflare_zone_setting.security_header
  id = "${local.zone_id}/security_header"
}

resource "cloudflare_zone_setting" "security_header" {
  zone_id    = local.zone_id
  setting_id = "security_header"
  value = {
    strict_transport_security = {
      enabled            = true
      max_age            = 2592000
      include_subdomains = false
      preload            = false
      nosniff            = true
    }
  }
}
