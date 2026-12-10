select id
from accounts
where id in (select value from json_each(:ids::text))
