with input as (select :feed::text as feed, :imported_at::integer as imported_at)
insert into blocklist_imports (feed, imported_at, entries)
select input.feed, input.imported_at, (select count(*) from blocklist_entries where feed = input.feed)
from input
where true
on conflict (feed) do update set
	imported_at = excluded.imported_at,
	entries = excluded.entries
