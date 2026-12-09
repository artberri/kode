-- Hands a D1 that Drizzle migrated over to Wrangler's migrations (docs/decisions/0028-reylo-d1.md):
-- records reylo/migrations' init as applied, so `wrangler d1 migrations apply` runs nothing on a
-- database that already has those tables, then drops Drizzle's history. `bun run db:migrate` and
-- the deploy job run it with `wrangler d1 execute DB --file` before every apply; running it again
-- changes nothing. Only a history of exactly the five Drizzle migrations, the last one
-- 0004_terms_acceptance, is recorded. Any other is dropped unrecorded, and the apply that follows
-- fails on its first `create table`: such a database needs a person, not a guess.

-- Drizzle's own shape, so the statements below can name the table on a database that never had it.
create table if not exists __drizzle_migrations (
	id integer primary key,
	hash text not null,
	created_at numeric
);

-- Wrangler's own shape, as `wrangler d1 migrations apply` creates it.
create table if not exists d1_migrations (
	id integer primary key autoincrement,
	name text unique,
	applied_at timestamp default current_timestamp not null
);

insert into d1_migrations (name)
select '20261209131423_init.sql'
where (select count(*) from __drizzle_migrations) = 5
	and (select max(created_at) from __drizzle_migrations) = 1796772026399
	and not exists (select 1 from d1_migrations where name = '20261209131423_init.sql');

drop table __drizzle_migrations;
