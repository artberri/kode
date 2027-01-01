with input as (select nullif(:after::text, '') as after)
select short_link_id
from (
	select short_link_id from stats_hourly, input
	where short_link_id is not null and (input.after is null or short_link_id > input.after)
	union
	select short_link_id from stats_daily, input
	where short_link_id is not null and (input.after is null or short_link_id > input.after)
)
order by short_link_id
limit :limit
