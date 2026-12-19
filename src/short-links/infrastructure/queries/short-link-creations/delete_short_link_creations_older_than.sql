delete from short_link_creations where created_at <= :before returning 1 as deleted
