insert into accounts (id, email, terms_accepted_at, terms_version, created_at, updated_at)
values (:id, :email, :terms_accepted_at, :terms_version, :created_at, :updated_at)
on conflict (id) do update set
	email = excluded.email,
	terms_accepted_at = excluded.terms_accepted_at,
	terms_version = excluded.terms_version,
	updated_at = excluded.updated_at
