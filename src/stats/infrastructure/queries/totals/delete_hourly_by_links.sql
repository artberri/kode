delete from stats_hourly
where short_link_id in (select value from json_each(:ids::text))
