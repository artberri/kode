select id, account_id, id_hash, signed_in_at, last_used_at, expires_at
from sessions
where id_hash = :id_hash
