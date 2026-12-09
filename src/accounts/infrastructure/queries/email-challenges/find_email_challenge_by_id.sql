select id, purpose, account_id, email, terms_version, code_hmac, guesses, expires_at
from email_challenges
where id = :id
