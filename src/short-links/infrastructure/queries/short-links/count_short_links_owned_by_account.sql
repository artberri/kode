select count(*) as total
from short_links
where account_id = :account_id
