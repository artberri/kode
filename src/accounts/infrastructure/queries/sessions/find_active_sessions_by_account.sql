select id, account_id, id_hash, signed_in_at, last_used_at, expires_at
from sessions
where account_id = :account_id and expires_at > :now
order by signed_in_at, id
