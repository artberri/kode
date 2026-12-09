select id, email, terms_accepted_at, terms_version, created_at
from accounts
where email = :email
