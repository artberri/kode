create table short_link_codes (
	id text primary key not null,
	code text not null,
	created_at integer not null,
	updated_at integer not null
);
create table short_links (
	id text primary key not null,
	account_id text not null,
	code text not null,
	destination text not null,
	title text,
	utm_source text,
	utm_medium text,
	utm_campaign text,
	status text not null check (status in ('active', 'paused')),
	created_at integer not null,
	updated_at integer not null,
	foreign key (code) references short_link_codes (code) on delete cascade
);
create unique index short_link_codes_code_unique on short_link_codes (code);
create index short_links_account_id_created_at_idx on short_links (account_id, created_at);
create unique index short_links_code_unique on short_links (code);
