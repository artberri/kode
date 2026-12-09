delete from email_requests where requested_at <= :instant returning 1 as deleted
