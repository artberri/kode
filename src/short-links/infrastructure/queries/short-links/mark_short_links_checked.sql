update short_links
set checked_at = :checked_at
where id in (select value from json_each(:ids::text))
