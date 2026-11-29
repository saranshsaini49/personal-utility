CREATE TABLE `books` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`total_pages` integer NOT NULL,
	`current_page` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "books_title_not_blank" CHECK(length(trim("books"."title")) > 0),
	CONSTRAINT "books_total_pages_valid" CHECK(typeof("books"."total_pages") = 'integer' AND "books"."total_pages" > 0),
	CONSTRAINT "books_current_page_valid" CHECK(typeof("books"."current_page") = 'integer' AND "books"."current_page" >= 0 AND "books"."current_page" <= "books"."total_pages")
);
--> statement-breakpoint
CREATE INDEX `books_updated_at_idx` ON `books` (`updated_at`);