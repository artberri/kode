create table qr_designs (
	id text primary key not null,
	account_id text not null,
	short_link_code text not null,
	design text not null,
	design_version integer not null,
	created_at integer not null,
	updated_at integer not null
);
create index qr_designs_account_id_idx on qr_designs (account_id);
create unique index qr_designs_short_link_code_unique on qr_designs (short_link_code);
