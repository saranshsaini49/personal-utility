CREATE TABLE `shared_expense_payers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expense_id` integer NOT NULL,
	`person_id` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	FOREIGN KEY (`expense_id`) REFERENCES `shared_expenses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "shared_expense_payers_amount_valid" CHECK(typeof("shared_expense_payers"."amount_paise") = 'integer' AND "shared_expense_payers"."amount_paise" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shared_expense_payers_unique` ON `shared_expense_payers` (`expense_id`,`person_id`);--> statement-breakpoint
CREATE INDEX `shared_expense_payers_person_idx` ON `shared_expense_payers` (`person_id`);--> statement-breakpoint
CREATE TABLE `shared_expense_shares` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expense_id` integer NOT NULL,
	`person_id` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	`split_value` integer,
	FOREIGN KEY (`expense_id`) REFERENCES `shared_expenses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "shared_expense_shares_amount_valid" CHECK(typeof("shared_expense_shares"."amount_paise") = 'integer' AND "shared_expense_shares"."amount_paise" >= 0),
	CONSTRAINT "shared_expense_shares_split_value_valid" CHECK("shared_expense_shares"."split_value" IS NULL OR (typeof("shared_expense_shares"."split_value") = 'integer' AND "shared_expense_shares"."split_value" > 0))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shared_expense_shares_unique` ON `shared_expense_shares` (`expense_id`,`person_id`);--> statement-breakpoint
CREATE INDEX `shared_expense_shares_person_idx` ON `shared_expense_shares` (`person_id`);--> statement-breakpoint
CREATE TABLE `shared_expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`group_id` integer NOT NULL,
	`description` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`expense_date` text NOT NULL,
	`notes` text,
	`split_method` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `expense_groups`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "shared_expenses_description_not_blank" CHECK(length(trim("shared_expenses"."description")) > 0),
	CONSTRAINT "shared_expenses_amount_valid" CHECK(typeof("shared_expenses"."amount_paise") = 'integer' AND "shared_expenses"."amount_paise" > 0),
	CONSTRAINT "shared_expenses_date_valid" CHECK(date("shared_expenses"."expense_date") IS "shared_expenses"."expense_date"),
	CONSTRAINT "shared_expenses_notes_not_blank" CHECK("shared_expenses"."notes" IS NULL OR length(trim("shared_expenses"."notes")) > 0),
	CONSTRAINT "shared_expenses_split_method_valid" CHECK("shared_expenses"."split_method" IN ('equal', 'exact', 'percent', 'shares'))
);
--> statement-breakpoint
CREATE INDEX `shared_expenses_group_date_idx` ON `shared_expenses` (`group_id`,`expense_date`,`id`);