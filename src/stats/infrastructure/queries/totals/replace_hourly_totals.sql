insert into stats_hourly (
	id, account_id, short_link_id, hour_ms, kind, hits,
	country, region, language, device, browser, os, in_app, referrer,
	utm_source, utm_medium, utm_campaign, created_at, updated_at
)
select
	json_extract(value, '$.id'), json_extract(value, '$.account_id'),
	json_extract(value, '$.short_link_id'), json_extract(value, '$.hour_ms'),
	json_extract(value, '$.kind'), json_extract(value, '$.hits'),
	json_extract(value, '$.country'), json_extract(value, '$.region'),
	json_extract(value, '$.language'), json_extract(value, '$.device'),
	json_extract(value, '$.browser'), json_extract(value, '$.os'),
	json_extract(value, '$.in_app'), json_extract(value, '$.referrer'),
	json_extract(value, '$.utm_source'), json_extract(value, '$.utm_medium'),
	json_extract(value, '$.utm_campaign'), :now::integer, :now_updated::integer
from json_each(:rows::text)
where true
on conflict (short_link_id, hour_ms, kind) where short_link_id is not null do update set
	account_id = excluded.account_id,
	hits = excluded.hits,
	country = excluded.country,
	region = excluded.region,
	language = excluded.language,
	device = excluded.device,
	browser = excluded.browser,
	os = excluded.os,
	in_app = excluded.in_app,
	referrer = excluded.referrer,
	utm_source = excluded.utm_source,
	utm_medium = excluded.utm_medium,
	utm_campaign = excluded.utm_campaign,
	updated_at = excluded.updated_at
