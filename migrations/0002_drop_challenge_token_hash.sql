DROP INDEX `email_challenges_token_hash_unique`;--> statement-breakpoint
ALTER TABLE `email_challenges` DROP COLUMN `token_hash`;