CREATE TABLE `user_labs` (
	`user_id` integer NOT NULL,
	`lab` text NOT NULL,
	`enabled_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	PRIMARY KEY(`user_id`, `lab`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
