create table short_link_creations (
	id text primary key not null,
	account_id text not null,
	created_at integer not null,
	updated_at integer not null
);

create index short_link_creations_account_id_created_at_idx on short_link_creations (account_id, created_at);
create index short_link_creations_created_at_idx on short_link_creations (created_at);
