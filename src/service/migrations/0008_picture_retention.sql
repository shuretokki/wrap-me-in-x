ALTER TABLE `picture` ADD `fingerprint` text;--> statement-breakpoint
ALTER TABLE `picture` ADD `unused_since` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `picture_fingerprint_unique` ON `picture` (`fingerprint`);