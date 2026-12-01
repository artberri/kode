variable "account_id" {
  description = "Cloudflare account id (TF_VAR_account_id)."
  type        = string
}

variable "zone_name" {
  description = "The zone KODE is served from."
  type        = string
  default     = "kode.eus"
}

variable "state_passphrase" {
  description = "Passphrase the state encryption key is derived from (TF_VAR_state_passphrase), at least 16 characters."
  type        = string
  sensitive   = true
}
