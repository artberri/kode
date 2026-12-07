CREATE TABLE `email_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`address_hmac` text NOT NULL,
	`requested_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `email_requests_address_hmac_requested_at_idx` ON `email_requests` (`address_hmac`,`requested_at`);--> statement-breakpoint
CREATE INDEX `email_requests_requested_at_idx` ON `email_requests` (`requested_at`);