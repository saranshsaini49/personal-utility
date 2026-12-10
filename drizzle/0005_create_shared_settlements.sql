CREATE TABLE `shared_settlements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`from_person_id` integer NOT NULL,
	`to_person_id` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	`settlement_date` text NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `expense_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`from_person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`to_person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "shared_settlements_amount_valid" CHECK(typeof("shared_settlements"."amount_paise") = 'integer' AND "shared_settlements"."amount_paise" > 0),
	CONSTRAINT "shared_settlements_distinct_people" CHECK("shared_settlements"."from_person_id" <> "shared_settlements"."to_person_id"),
	CONSTRAINT "shared_settlements_date_valid" CHECK(date("shared_settlements"."settlement_date") IS "shared_settlements"."settlement_date"),
	CONSTRAINT "shared_settlements_notes_not_blank" CHECK("shared_settlements"."notes" IS NULL OR length(trim("shared_settlements"."notes")) > 0)
);
--> statement-breakpoint
CREATE INDEX `shared_settlements_group_date_idx` ON `shared_settlements` (`group_id`,`settlement_date`,`id`);--> statement-breakpoint
CREATE INDEX `shared_settlements_from_idx` ON `shared_settlements` (`from_person_id`);--> statement-breakpoint
CREATE INDEX `shared_settlements_to_idx` ON `shared_settlements` (`to_person_id`);