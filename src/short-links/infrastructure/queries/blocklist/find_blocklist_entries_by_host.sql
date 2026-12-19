select kind, host, value
from blocklist_entries
where host in (select value from json_each(:hosts::text))
