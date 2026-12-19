select id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at
from short_links
where status <> 'blocked' and (checked_at is null or checked_at < :before)
order by checked_at is not null, checked_at, id
limit :limit
