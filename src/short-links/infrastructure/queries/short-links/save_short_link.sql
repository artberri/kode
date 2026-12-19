insert into short_links (id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at)
values (:id, :account_id, :code, :destination, :title, :utm_source, :utm_medium, :utm_campaign, :status, :created_at, :updated_at, :checked_at)
on conflict (id) do update set
	destination = excluded.destination,
	title = excluded.title,
	utm_source = excluded.utm_source,
	utm_medium = excluded.utm_medium,
	utm_campaign = excluded.utm_campaign,
	status = excluded.status,
	updated_at = excluded.updated_at,
	checked_at = excluded.checked_at
