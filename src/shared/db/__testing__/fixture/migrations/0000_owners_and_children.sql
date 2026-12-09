create table owners (
	id text primary key not null,
	name text not null,
	created_at integer not null,
	updated_at integer not null
);

create table children (
	id text primary key not null,
	owner_id text not null,
	created_at integer not null,
	updated_at integer not null,
	foreign key (owner_id) references owners (id) on delete cascade
);
