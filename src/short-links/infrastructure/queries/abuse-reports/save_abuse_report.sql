insert into abuse_reports (id, short_link_id, reason, description, created_at, updated_at)
values (:id, :short_link_id, :reason, :description, :created_at, :updated_at)
on conflict (id) do update set
	reason = excluded.reason,
	description = excluded.description,
	updated_at = excluded.updated_at
