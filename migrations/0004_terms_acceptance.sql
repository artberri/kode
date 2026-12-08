-- Every account records the terms it accepted, so both columns are NOT NULL. SQLite can't add a
-- NOT NULL column without a default, so the table is rebuilt. No account existed when this ran: an
-- existing row has no terms to copy, so the INSERT fails and the migration stops before the DROP.
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__new_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`terms_accepted_at` integer NOT NULL,
	`terms_version` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_accounts` (`id`, `email`, `terms_accepted_at`, `terms_version`, `created_at`, `updated_at`) SELECT `id`, `email`, NULL, NULL, `created_at`, `updated_at` FROM `accounts`;--> statement-breakpoint
DROP TABLE `accounts`;--> statement-breakpoint
ALTER TABLE `__new_accounts` RENAME TO `accounts`;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_email_unique` ON `accounts` (`email`);--> statement-breakpoint
ALTER TABLE `email_challenges` ADD `terms_version` text;
