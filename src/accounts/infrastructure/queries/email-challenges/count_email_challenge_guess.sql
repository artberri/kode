update email_challenges
set guesses = guesses + 1, updated_at = :updated_at
where id = :id
returning guesses
