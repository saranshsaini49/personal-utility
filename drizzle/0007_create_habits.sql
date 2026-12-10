CREATE TABLE `habit_completions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`habit_id` integer NOT NULL,
	`completed_on` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "habit_completions_date_valid" CHECK(date("habit_completions"."completed_on") IS "habit_completions"."completed_on")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_completions_unique` ON `habit_completions` (`habit_id`,`completed_on`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`schedule_days` integer NOT NULL,
	`start_date` text NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "habits_name_not_blank" CHECK(length(trim("habits"."name")) > 0),
	CONSTRAINT "habits_description_not_blank" CHECK("habits"."description" IS NULL OR length(trim("habits"."description")) > 0),
	CONSTRAINT "habits_schedule_valid" CHECK(typeof("habits"."schedule_days") = 'integer' AND "habits"."schedule_days" BETWEEN 1 AND 127),
	CONSTRAINT "habits_start_date_valid" CHECK(date("habits"."start_date") IS "habits"."start_date"),
	CONSTRAINT "habits_is_archived_bool" CHECK("habits"."is_archived" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `habits_archived_name_idx` ON `habits` (`is_archived`,`name`);