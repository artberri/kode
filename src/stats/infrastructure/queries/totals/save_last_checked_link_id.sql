update stats_roll_up
set last_checked_link_id = nullif(:last_checked_link_id::text, ''), updated_at = :updated_at::integer
where id = 'roll-up'
