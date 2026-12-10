CREATE TABLE `tracker_budgets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`category_type` text DEFAULT 'expense' NOT NULL,
	`month` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`,`category_type`) REFERENCES `tracker_categories`(`id`,`type`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "tracker_budgets_category_type_expense" CHECK("tracker_budgets"."category_type" = 'expense'),
	CONSTRAINT "tracker_budgets_month_valid" CHECK(date("tracker_budgets"."month" || '-01') IS ("tracker_budgets"."month" || '-01')),
	CONSTRAINT "tracker_budgets_amount_valid" CHECK(typeof("tracker_budgets"."amount_paise") = 'integer' AND "tracker_budgets"."amount_paise" BETWEEN 1 AND 1000000000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tracker_budgets_month_category_unique` ON `tracker_budgets` (`month`,`category_id`);--> statement-breakpoint
CREATE INDEX `tracker_budgets_category_idx` ON `tracker_budgets` (`category_id`);--> statement-breakpoint
CREATE TABLE `tracker_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`type` text NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "tracker_categories_name_not_blank" CHECK(length(trim("tracker_categories"."name")) > 0),
	CONSTRAINT "tracker_categories_name_key_not_blank" CHECK(length("tracker_categories"."name_key") > 0),
	CONSTRAINT "tracker_categories_type_valid" CHECK("tracker_categories"."type" IN ('income', 'expense')),
	CONSTRAINT "tracker_categories_is_archived_bool" CHECK("tracker_categories"."is_archived" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tracker_categories_type_name_unique` ON `tracker_categories` (`type`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `tracker_categories_id_type_unique` ON `tracker_categories` (`id`,`type`);--> statement-breakpoint
CREATE TABLE `tracker_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`category_id` integer NOT NULL,
	`title` text NOT NULL,
	`transaction_date` text NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`,`type`) REFERENCES `tracker_categories`(`id`,`type`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "tracker_transactions_type_valid" CHECK("tracker_transactions"."type" IN ('income', 'expense')),
	CONSTRAINT "tracker_transactions_amount_valid" CHECK(typeof("tracker_transactions"."amount_paise") = 'integer' AND "tracker_transactions"."amount_paise" BETWEEN 1 AND 1000000000),
	CONSTRAINT "tracker_transactions_title_not_blank" CHECK(length(trim("tracker_transactions"."title")) > 0),
	CONSTRAINT "tracker_transactions_date_valid" CHECK(date("tracker_transactions"."transaction_date") IS "tracker_transactions"."transaction_date"),
	CONSTRAINT "tracker_transactions_notes_not_blank" CHECK("tracker_transactions"."notes" IS NULL OR length(trim("tracker_transactions"."notes")) > 0)
);
--> statement-breakpoint
CREATE INDEX `tracker_transactions_date_idx` ON `tracker_transactions` (`transaction_date`,`id`);--> statement-breakpoint
CREATE INDEX `tracker_transactions_type_date_idx` ON `tracker_transactions` (`type`,`transaction_date`,`id`);--> statement-breakpoint
CREATE INDEX `tracker_transactions_category_date_idx` ON `tracker_transactions` (`category_id`,`transaction_date`,`id`);