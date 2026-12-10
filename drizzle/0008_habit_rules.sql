-- Habit rules enforced by SQLite (hand-written, drizzle-kit --custom).
-- If a future migration rebuilds these tables, it must recreate these triggers.

-- Archived habits are read-only for completions: history is kept exactly as it was.
CREATE TRIGGER `habit_completions_active_insert`
BEFORE INSERT ON `habit_completions`
WHEN (SELECT `is_archived` FROM `habits` WHERE `id` = NEW.`habit_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'habits:archived');
END;
--> statement-breakpoint

CREATE TRIGGER `habit_completions_active_delete`
BEFORE DELETE ON `habit_completions`
WHEN (SELECT `is_archived` FROM `habits` WHERE `id` = OLD.`habit_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'habits:archived');
END;
--> statement-breakpoint

-- A completion cannot be dated before the habit existed.
CREATE TRIGGER `habit_completions_not_before_start`
BEFORE INSERT ON `habit_completions`
WHEN NEW.`completed_on` < (SELECT `start_date` FROM `habits` WHERE `id` = NEW.`habit_id`)
BEGIN
  SELECT RAISE(ABORT, 'habits:before-start');
END;
--> statement-breakpoint

-- Completions are added or removed, never moved to another habit or day.
CREATE TRIGGER `habit_completions_immutable`
BEFORE UPDATE OF `habit_id`, `completed_on` ON `habit_completions`
BEGIN
  SELECT RAISE(ABORT, 'habits:completion-immutable');
END;
