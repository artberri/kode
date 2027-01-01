delete from stats_daily
where short_link_id in (select value from json_each(:ids::text))
