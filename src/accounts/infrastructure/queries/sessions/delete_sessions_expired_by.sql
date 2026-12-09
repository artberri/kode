delete from sessions where expires_at <= :instant returning 1 as deleted
