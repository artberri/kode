insert into blocklist_entries (feed, kind, host, value)
select :feed, json_extract(entry.value, '$.kind'), json_extract(entry.value, '$.host'), json_extract(entry.value, '$.value')
from json_each(:entries::text) as entry
where true
on conflict (feed, value) do nothing
