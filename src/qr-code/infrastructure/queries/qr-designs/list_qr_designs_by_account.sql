select id, account_id, short_link_code, design, design_version, created_at, updated_at
from qr_designs
where account_id = :account_id
order by id desc
