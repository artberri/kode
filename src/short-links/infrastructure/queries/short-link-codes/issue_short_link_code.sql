insert into short_link_codes (id, code, created_at, updated_at)
values (:id, :code, :created_at, :updated_at)
on conflict (id) do nothing
