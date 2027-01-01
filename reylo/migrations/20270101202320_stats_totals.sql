create table stats_daily (
	id text primary key not null,
	account_id text not null,
	short_link_id text,
	bio_page_id text,
	day_ms integer not null,
	kind text not null check (kind in ('click', 'qr', 'button', 'view', 'all')),
	hits integer not null,
	visitors integer not null,
	created_at integer not null,
	updated_at integer not null,
	check ((short_link_id is not null) + (bio_page_id is not null) = 1)
);
create table stats_hourly (
	id text primary key not null,
	account_id text not null,
	short_link_id text,
	bio_page_id text,
	hour_ms integer not null,
	kind text not null check (kind in ('click', 'qr', 'button', 'view', 'all')),
	hits integer not null,
	country text not null default '{}',
	region text not null default '{}',
	language text not null default '{}',
	device text not null default '{}',
	browser text not null default '{}',
	os text not null default '{}',
	in_app text not null default '{}',
	referrer text not null default '{}',
	utm_source text not null default '{}',
	utm_medium text not null default '{}',
	utm_campaign text not null default '{}',
	created_at integer not null,
	updated_at integer not null,
	check ((short_link_id is not null) + (bio_page_id is not null) = 1)
);
create table stats_roll_up (
	id text primary key not null check (id = 'roll-up'),
	up_to_ms integer not null,
	last_checked_link_id text,
	created_at integer not null,
	updated_at integer not null
);
create index stats_daily_account_id_idx on stats_daily (account_id);
create unique index stats_daily_bio_page_unique on stats_daily (bio_page_id, day_ms, kind) where bio_page_id is not null;
create index stats_daily_day_ms_idx on stats_daily (day_ms);
create unique index stats_daily_short_link_unique on stats_daily (short_link_id, day_ms, kind) where short_link_id is not null;
create index stats_hourly_account_id_idx on stats_hourly (account_id);
create unique index stats_hourly_bio_page_unique on stats_hourly (bio_page_id, hour_ms, kind) where bio_page_id is not null;
create index stats_hourly_hour_ms_idx on stats_hourly (hour_ms);
create unique index stats_hourly_short_link_unique on stats_hourly (short_link_id, hour_ms, kind) where short_link_id is not null;
