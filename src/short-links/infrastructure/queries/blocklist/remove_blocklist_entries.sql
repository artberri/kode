delete from blocklist_entries
where feed = :feed
	and value in (select value from json_each(:values::text))
