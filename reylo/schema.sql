-- The D1 schema (docs/decisions/0028-reylo-d1.md). `bun run db:generate <name>` diffs it into the next
-- migration in reylo/migrations. Every table has a UUIDv7 `id` and `created_at` and `updated_at`
-- in Unix milliseconds, all set by the adapter. An owned row cascades with its owner inside a slice;
-- across slices there is no foreign key, and a slice deletes an account's rows when it handles
-- `account.deleted` (docs/decisions/0031-data-across-slices.md).

-- The accounts slice (docs/decisions/0018-accounts-and-sign-in.md).

create table accounts (
	id text primary key not null,
	email text not null,
	terms_accepted_at integer not null,
	terms_version text not null,
	created_at integer not null,
	updated_at integer not null
);

create unique index accounts_email_unique on accounts (email);

create table email_challenges (
	id text primary key not null,
	purpose text not null,
	account_id text,
	email text not null,
	code_hmac text not null,
	guesses integer default 0 not null,
	expires_at integer not null,
	created_at integer not null,
	updated_at integer not null,
	terms_version text,
	foreign key (account_id) references accounts (id) on delete cascade
);

create unique index email_challenges_email_unique on email_challenges (email);
create index email_challenges_account_id_idx on email_challenges (account_id);
create index email_challenges_expires_at_idx on email_challenges (expires_at);

create table sessions (
	id text primary key not null,
	account_id text not null,
	id_hash text not null,
	signed_in_at integer not null,
	last_used_at integer not null,
	expires_at integer not null,
	created_at integer not null,
	updated_at integer not null,
	foreign key (account_id) references accounts (id) on delete cascade
);

create unique index sessions_id_hash_unique on sessions (id_hash);
create index sessions_account_id_idx on sessions (account_id);
create index sessions_expires_at_idx on sessions (expires_at);

create table email_requests (
	id text primary key not null,
	address_hmac text not null,
	requested_at integer not null,
	created_at integer not null,
	updated_at integer not null
);

create index email_requests_address_hmac_requested_at_idx on email_requests (address_hmac, requested_at);
create index email_requests_requested_at_idx on email_requests (requested_at);

-- The short-links slice (docs/decisions/0030-short-link-codes.md). Its tables reference no other
-- slice's: `account_id` is the owner's id, with no foreign key to `accounts`.

-- Every code ever issued, under the id of the link it was issued to: never deleted, so a deleted
-- link's code stays taken for good.
create table short_link_codes (
	id text primary key not null,
	code text not null,
	created_at integer not null,
	updated_at integer not null
);

create unique index short_link_codes_code_unique on short_link_codes (code);

create table short_links (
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
	-- When the destination was last checked against the blocklist; null for a link never checked.
	checked_at integer,
	foreign key (code) references short_link_codes (code) on delete cascade
);

create unique index short_links_code_unique on short_links (code);
-- The account's links newest first: a UUIDv7 id sorts by when it was made.
create index short_links_account_id_id_idx on short_links (account_id, id);

-- What someone reported about a short link (docs/decisions/0030-short-link-codes.md): no email, IP
-- or account is kept with it, and it goes with the link.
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

-- The open blocklists the jobs Worker imports each night (docs/decisions/0033-open-blocklists.md).
-- Public data, no account's: an entry is identified by its feed and value, with no id or
-- timestamps, since the tables hold about 165,000 rows rewritten by a nightly difference.
create table blocklist_entries (
	feed text not null,
	kind text not null check (kind in ('domain', 'url')),
	host text not null,
	value text not null,
	primary key (feed, value)
) without rowid;

create index blocklist_entries_host_idx on blocklist_entries (host);

-- When each feed was last imported and how many entries it has.
create table blocklist_imports (
	feed text primary key not null,
	imported_at integer not null,
	entries integer not null
) without rowid;

-- When each link was created, kept for 24 hours for the daily limit, deleted links' included. Like
-- the other tables, it has no foreign key: `account_id` is the owner's id.
create table short_link_creations (
	id text primary key not null,
	account_id text not null,
	created_at integer not null,
	updated_at integer not null
);

create index short_link_creations_account_id_created_at_idx on short_link_creations (account_id, created_at);
create index short_link_creations_created_at_idx on short_link_creations (created_at);

-- A short link's saved QR design (docs/decisions/0035-saved-qr-designs.md), in the qr-code slice.
-- `short_link_code` is the link's code, which is never reused; like the other slices' tables, it
-- and `account_id` have no foreign key (docs/decisions/0031-data-across-slices.md). `design` is
-- JSON in the shape `design_version` names.
create table qr_designs (
	id text primary key not null,
	account_id text not null,
	short_link_code text not null,
	design text not null,
	design_version integer not null,
	created_at integer not null,
	updated_at integer not null
);

create unique index qr_designs_short_link_code_unique on qr_designs (short_link_code);
create index qr_designs_account_id_idx on qr_designs (account_id);

-- Hourly hit totals per target and kind (docs/decisions/0013-stats-totals-shape.md), in the stats
-- slice. `account_id` is the owner's id and the targets' ids belong to other slices: no foreign
-- keys (docs/decisions/0031-data-across-slices.md). Exactly one target is set; `bio_page_id` stays
-- empty until bio pages exist, since adding it later would rebuild the table for the check. `kind`
-- is a hit kind, or `all` for every kind together. Each breakdown is a JSON map from value to hits.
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

create unique index stats_hourly_short_link_unique on stats_hourly (short_link_id, hour_ms, kind) where short_link_id is not null;
create unique index stats_hourly_bio_page_unique on stats_hourly (bio_page_id, hour_ms, kind) where bio_page_id is not null;
create index stats_hourly_account_id_idx on stats_hourly (account_id);
create index stats_hourly_hour_ms_idx on stats_hourly (hour_ms);

-- Daily totals: `visitors` are the distinct daily visitor hashes of a UTC day, never summed over days.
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

create unique index stats_daily_short_link_unique on stats_daily (short_link_id, day_ms, kind) where short_link_id is not null;
create unique index stats_daily_bio_page_unique on stats_daily (bio_page_id, day_ms, kind) where bio_page_id is not null;
create index stats_daily_account_id_idx on stats_daily (account_id);
create index stats_daily_day_ms_idx on stats_daily (day_ms);

-- The roll-up's place: one row, the time up to which hits are totalled and the last short link id
-- the nightly clean-up checked.
create table stats_roll_up (
	id text primary key not null check (id = 'roll-up'),
	up_to_ms integer not null,
	last_checked_link_id text,
	created_at integer not null,
	updated_at integer not null
);
