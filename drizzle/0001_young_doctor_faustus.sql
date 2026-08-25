CREATE TABLE `appointments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`startsAt` timestamp NOT NULL,
	`durationMinutes` int NOT NULL,
	`title` varchar(240) NOT NULL,
	`location` varchar(320),
	`url` varchar(2048),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `calendarShareLinks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`token` varchar(64) NOT NULL,
	`label` varchar(120) NOT NULL DEFAULT 'Shared calendar',
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `calendarShareLinks_id` PRIMARY KEY(`id`),
	CONSTRAINT `calendarShareLinks_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `calendarShareLinks` ADD CONSTRAINT `calendarShareLinks_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `appointments_user_start_idx` ON `appointments` (`userId`,`startsAt`);--> statement-breakpoint
CREATE INDEX `calendar_share_links_user_idx` ON `calendarShareLinks` (`userId`);