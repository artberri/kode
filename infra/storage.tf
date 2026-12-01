# The app's data stores. Each is in the EU jurisdiction, which is set only at creation, and
# each has prevent_destroy: a change that would delete or replace one fails the plan.

resource "cloudflare_d1_database" "kode" {
  account_id   = var.account_id
  name         = "kode"
  jurisdiction = "eu"

  # The API reports read replication as disabled when it isn't set, and the provider then plans an
  # update on every run; stating it keeps the plan clean.
  read_replication = {
    mode = "disabled"
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_workers_kv_namespace" "links" {
  account_id   = var.account_id
  title        = "kode-links"
  jurisdiction = "eu"

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_r2_bucket" "uploads" {
  account_id   = var.account_id
  name         = "kode-uploads"
  jurisdiction = "eu"

  lifecycle {
    prevent_destroy = true
  }
}
