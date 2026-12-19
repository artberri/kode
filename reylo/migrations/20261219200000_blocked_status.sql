-- A short link can be blocked: SQLite can't change a check, so short_links is rebuilt. Its child,
-- abuse_reports, is set aside first, since dropping short_links would cascade a delete into it.
create table abuse_reports_old as select * from abuse_reports;
drop table abuse_reports;

create table short_links_new (
	id text primary key not null,
	account_id text not null,
	code text not null,
	destination text not null,
	title text,
	utm_source text,
	utm_medium text,
	utm_campaign text,
	status text not null check (status in ('active', 'paused', 'blocked')),
	created_at integer not null,
	updated_at integer not null,
	checked_at integer,
	foreign key (code) references short_link_codes (code) on delete cascade
);
insert into short_links_new (id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at)
select id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at from short_links;
drop table short_links;
alter table short_links_new rename to short_links;
create unique index short_links_code_unique on short_links (code);
create index short_links_account_id_id_idx on short_links (account_id, id);

create table abuse_reports (
	id text primary key not null,
	short_link_id text not null,
	reason text not null check (reason in ('fraud', 'malware', 'spam', 'other')),
	description text,
	created_at integer not null,
	updated_at integer not null,
	foreign key (short_link_id) references short_links (id) on delete cascade
);
insert into abuse_reports (id, short_link_id, reason, description, created_at, updated_at)
select id, short_link_id, reason, description, created_at, updated_at from abuse_reports_old;
drop table abuse_reports_old;
create index abuse_reports_short_link_id_idx on abuse_reports (short_link_id);
