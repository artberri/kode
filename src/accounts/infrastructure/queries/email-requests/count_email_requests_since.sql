select count(*) as requests
from email_requests
where address_hmac = :address_hmac and requested_at > :since
