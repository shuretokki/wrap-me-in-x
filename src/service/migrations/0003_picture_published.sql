ALTER TABLE `picture` ADD `published` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `picture` SET `published` = 1 WHERE `user_id` IN (SELECT `user_id` FROM `site` WHERE `published` IS NOT NULL);
