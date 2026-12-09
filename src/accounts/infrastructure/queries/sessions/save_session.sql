insert into sessions (id, account_id, id_hash, signed_in_at, last_used_at, expires_at, created_at, updated_at)
values (:id, :account_id, :id_hash, :signed_in_at, :last_used_at, :expires_at, :created_at, :updated_at)
on conflict (id) do update set
	account_id = excluded.account_id,
	id_hash = excluded.id_hash,
	signed_in_at = excluded.signed_in_at,
	last_used_at = excluded.last_used_at,
	expires_at = excluded.expires_at,
	updated_at = excluded.updated_at
