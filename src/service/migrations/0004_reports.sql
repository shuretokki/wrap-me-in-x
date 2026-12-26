CREATE TABLE `block` (
	`github_id` text PRIMARY KEY NOT NULL,
	`reason` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `report` (
	`id` text PRIMARY KEY NOT NULL,
	`address` text NOT NULL,
	`user_id` text,
	`kind` text NOT NULL,
	`details` text NOT NULL,
	`name` text,
	`email` text,
	`created_at` integer NOT NULL,
	`closed_at` integer,
	`outcome` text,
	`reason` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `report_closed_at_idx` ON `report` (`closed_at`);--> statement-breakpoint
CREATE INDEX `report_created_at_idx` ON `report` (`created_at`);--> statement-breakpoint
ALTER TABLE `site` ADD `notice` text;