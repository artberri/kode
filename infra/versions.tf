# OpenTofu manages D1, KV, R2 and the zone setup; Wrangler keeps the Worker, its routes and
# Custom Domains (docs/decisions/0012-opentofu-infrastructure.md). Only CI applies.
terraform {
  required_version = "~> 1.13.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.29.0"
    }
  }
}

# Reads the API token from CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
