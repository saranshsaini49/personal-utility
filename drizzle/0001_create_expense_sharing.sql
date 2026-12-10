CREATE TABLE `expense_group_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`person_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `expense_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expense_group_members_unique` ON `expense_group_members` (`group_id`,`person_id`);--> statement-breakpoint
CREATE INDEX `expense_group_members_person_idx` ON `expense_group_members` (`person_id`);--> statement-breakpoint
CREATE TABLE `expense_groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`start_date` text,
	`end_date` text,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "expense_groups_name_not_blank" CHECK(length(trim("expense_groups"."name")) > 0),
	CONSTRAINT "expense_groups_description_not_blank" CHECK("expense_groups"."description" IS NULL OR length(trim("expense_groups"."description")) > 0),
	CONSTRAINT "expense_groups_start_date_valid" CHECK("expense_groups"."start_date" IS NULL OR date("expense_groups"."start_date") IS "expense_groups"."start_date"),
	CONSTRAINT "expense_groups_end_date_valid" CHECK("expense_groups"."end_date" IS NULL OR date("expense_groups"."end_date") IS "expense_groups"."end_date"),
	CONSTRAINT "expense_groups_date_range" CHECK("expense_groups"."start_date" IS NULL OR "expense_groups"."end_date" IS NULL OR "expense_groups"."end_date" >= "expense_groups"."start_date"),
	CONSTRAINT "expense_groups_is_archived_bool" CHECK("expense_groups"."is_archived" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `expense_groups_archived_updated_idx` ON `expense_groups` (`is_archived`,`updated_at`);--> statement-breakpoint
CREATE TABLE `people` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`is_self` integer DEFAULT false NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "people_name_not_blank" CHECK(length(trim("people"."name")) > 0),
	CONSTRAINT "people_name_key_not_blank" CHECK(length("people"."name_key") > 0),
	CONSTRAINT "people_is_self_bool" CHECK("people"."is_self" IN (0, 1)),
	CONSTRAINT "people_is_archived_bool" CHECK("people"."is_archived" IN (0, 1)),
	CONSTRAINT "people_self_not_archived" CHECK(NOT ("people"."is_self" = 1 AND "people"."is_archived" = 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `people_name_key_unique` ON `people` (`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `people_single_self` ON `people` (`is_self`) WHERE "people"."is_self" = 1;--> statement-breakpoint
CREATE INDEX `people_archived_name_idx` ON `people` (`is_archived`,`name_key`);