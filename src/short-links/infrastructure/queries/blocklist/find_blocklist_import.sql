select imported_at, entries
from blocklist_imports
where feed = :feed
