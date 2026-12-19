create table blocklist_entries (
	feed text not null,
	kind text not null check (kind in ('domain', 'url')),
	host text not null,
	value text not null,
	primary key (feed, value)
) without rowid;
create table blocklist_imports (
	feed text primary key not null,
	imported_at integer not null,
	entries integer not null
) without rowid;
create index blocklist_entries_host_idx on blocklist_entries (host);
