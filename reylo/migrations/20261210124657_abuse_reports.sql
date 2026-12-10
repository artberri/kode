create table abuse_reports (
	id text primary key not null,
	short_link_id text not null,
	reason text not null check (reason in ('fraud', 'malware', 'spam', 'other')),
	description text,
	created_at integer not null,
	updated_at integer not null,
	foreign key (short_link_id) references short_links (id) on delete cascade
);
create index abuse_reports_short_link_id_idx on abuse_reports (short_link_id);
