insert into stats_daily (id, account_id, short_link_id, day_ms, kind, hits, visitors, created_at, updated_at)
select
	json_extract(value, '$.id'), json_extract(value, '$.account_id'),
	json_extract(value, '$.short_link_id'), json_extract(value, '$.day_ms'),
	json_extract(value, '$.kind'), json_extract(value, '$.hits'),
	json_extract(value, '$.visitors'), :now::integer, :now_updated::integer
from json_each(:rows::text)
where true
on conflict (short_link_id, day_ms, kind) where short_link_id is not null do update set
	account_id = excluded.account_id,
	hits = excluded.hits,
	visitors = excluded.visitors,
	updated_at = excluded.updated_at
