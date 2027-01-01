insert into stats_roll_up (id, up_to_ms, created_at, updated_at)
values ('roll-up', :up_to_ms, :created_at, :updated_at)
on conflict (id) do update set
	up_to_ms = excluded.up_to_ms,
	updated_at = excluded.updated_at
