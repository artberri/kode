delete from email_challenges where expires_at <= :instant returning 1 as deleted
