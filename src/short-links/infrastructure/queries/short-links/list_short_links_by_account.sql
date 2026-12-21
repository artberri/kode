with input as (select nullif(lower(:search::text), '') as search, nullif(:after::text, '') as after,
	nullif(:codes::text, '') as codes)
select id, account_id, code, destination, title, utm_source, utm_medium, utm_campaign, status, created_at, updated_at, checked_at
from short_links, input
where account_id = :account_id
	and (
		input.search is null
		or instr(lower(coalesce(title, '')), input.search) > 0
		or instr(lower(destination), input.search) > 0
		or instr(code, input.search) > 0
	)
	and (input.codes is null or code in (select value from json_each(input.codes)))
	and (input.after is null or id < input.after)
order by id desc
limit :limit
