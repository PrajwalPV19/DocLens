CREATE TABLE `usage_limits` (
	`kind` text PRIMARY KEY NOT NULL,
	`period` integer NOT NULL,
	`used` integer NOT NULL
);
