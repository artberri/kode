ALTER TABLE `accounts` ADD `terms_accepted_at` integer;--> statement-breakpoint
ALTER TABLE `accounts` ADD `terms_version` text;--> statement-breakpoint
ALTER TABLE `email_challenges` ADD `terms_version` text;