select id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at
from short_links
where account_id = :account_id
order by id desc
