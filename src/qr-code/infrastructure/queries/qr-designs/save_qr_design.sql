insert into qr_designs (id, account_id, short_link_code, design, design_version, created_at, updated_at)
values (:id, :account_id, :short_link_code, :design, :design_version, :created_at, :updated_at)
on conflict (id) do update set
	design = excluded.design,
	design_version = excluded.design_version,
	updated_at = excluded.updated_at
