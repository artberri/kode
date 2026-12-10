delete from short_links
where id in (select value from json_each(:ids::text))
