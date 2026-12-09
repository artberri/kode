insert into email_challenges (id, purpose, account_id, email, terms_version, code_hmac, guesses, expires_at, created_at, updated_at)
values (:id, :purpose, :account_id, :email, :terms_version, :code_hmac, :guesses, :expires_at, :created_at, :updated_at)
on conflict (id) do update set
	purpose = excluded.purpose,
	account_id = excluded.account_id,
	email = excluded.email,
	terms_version = excluded.terms_version,
	code_hmac = excluded.code_hmac,
	guesses = excluded.guesses,
	expires_at = excluded.expires_at,
	updated_at = excluded.updated_at
