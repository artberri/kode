select id, short_link_id, reason, description, created_at
from abuse_reports
where short_link_id = :short_link_id
order by id
