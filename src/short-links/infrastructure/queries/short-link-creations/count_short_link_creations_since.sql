select count(*) as creations
from short_link_creations
where account_id = :account_id and created_at > :since
