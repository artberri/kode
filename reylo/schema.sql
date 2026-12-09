-- The D1 schema (docs/decisions/0028-reylo-d1.md). `bun run db:generate <name>` diffs it into the next
-- migration in reylo/migrations. Every table has a UUIDv7 `id` and `created_at` and `updated_at`
-- in Unix milliseconds, all set by the adapter, and an owned row cascades with its owner.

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
