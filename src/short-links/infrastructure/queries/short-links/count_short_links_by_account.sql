with input as (select nullif(lower(:search::text), '') as search)
select count(*) as total
from short_links, input
where account_id = :account_id
	and (
		input.search is null
		or instr(lower(coalesce(title, '')), input.search) > 0
		or instr(lower(destination), input.search) > 0
		or instr(code, input.search) > 0
	)
