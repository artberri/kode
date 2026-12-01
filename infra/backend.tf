# State lives in the R2 bucket kode-tofu-state (EU jurisdiction), created once by hand, through
# the S3 backend. The bucket's S3 credentials come from AWS_ACCESS_KEY_ID and
# AWS_SECRET_ACCESS_KEY. See docs/DEPLOYMENT.md.
terraform {
  backend "s3" {
    bucket = "kode-tofu-state"
    key    = "kode.tfstate"
    region = "auto"
    endpoints = {
      s3 = "https://${var.account_id}.eu.r2.cloudflarestorage.com"
    }

    # R2 takes the conditional write (If-None-Match) this lock relies on.
    use_lockfile = true

    # R2 speaks the S3 API but has none of AWS's account, region or checksum services.
    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }

  # The state and saved plans are encrypted with a key derived from the passphrase, and
  # `enforced` refuses to write either unencrypted. Never rename the key provider or the
  # method: the encrypted state records their names.
  encryption {
    key_provider "pbkdf2" "state" {
      passphrase = var.state_passphrase
    }

    method "aes_gcm" "state" {
      keys = key_provider.pbkdf2.state
    }

    state {
      method   = method.aes_gcm.state
      enforced = true
    }

    plan {
      method   = method.aes_gcm.state
      enforced = true
    }
  }
}
