-- Expense rules enforced by SQLite (hand-written, drizzle-kit --custom).
-- Sums (contributions = shares = amount) are checked by the repository inside the same
-- transaction, because SQLite triggers fire per row and cannot see the finished set.
-- If a future migration rebuilds these tables, it must recreate these triggers.

-- Payers must be members of the expense's group.
CREATE TRIGGER `shared_expense_payers_member`
BEFORE INSERT ON `shared_expense_payers`
WHEN NOT EXISTS (
  SELECT 1 FROM `expense_group_members` m
  JOIN `shared_expenses` e ON e.`group_id` = m.`group_id`
  WHERE e.`id` = NEW.`expense_id` AND m.`person_id` = NEW.`person_id`
)
BEGIN
  SELECT RAISE(ABORT, 'sharing:not-a-member');
END;
--> statement-breakpoint

-- Participants must be members of the expense's group.
CREATE TRIGGER `shared_expense_shares_member`
BEFORE INSERT ON `shared_expense_shares`
WHEN NOT EXISTS (
  SELECT 1 FROM `expense_group_members` m
  JOIN `shared_expenses` e ON e.`group_id` = m.`group_id`
  WHERE e.`id` = NEW.`expense_id` AND m.`person_id` = NEW.`person_id`
)
BEGIN
  SELECT RAISE(ABORT, 'sharing:not-a-member');
END;
--> statement-breakpoint

-- Archived groups are read-only: no new, changed or deleted expenses.
CREATE TRIGGER `shared_expenses_group_active_insert`
BEFORE INSERT ON `shared_expenses`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = NEW.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

CREATE TRIGGER `shared_expenses_group_active_update`
BEFORE UPDATE ON `shared_expenses`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = OLD.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

CREATE TRIGGER `shared_expenses_group_active_delete`
BEFORE DELETE ON `shared_expenses`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = OLD.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

-- An expense never moves to another group (its payers and shares are members of this one).
CREATE TRIGGER `shared_expenses_group_fixed`
BEFORE UPDATE OF `group_id` ON `shared_expenses`
WHEN NEW.`group_id` IS NOT OLD.`group_id`
BEGIN
  SELECT RAISE(ABORT, 'sharing:expense-group-fixed');
END;
--> statement-breakpoint

-- A member who paid for or shares an expense in the group cannot be removed from it.
CREATE TRIGGER `expense_group_members_keep_involved`
BEFORE DELETE ON `expense_group_members`
WHEN EXISTS (
  SELECT 1 FROM `shared_expense_payers` p
  JOIN `shared_expenses` e ON e.`id` = p.`expense_id`
  WHERE e.`group_id` = OLD.`group_id` AND p.`person_id` = OLD.`person_id`
) OR EXISTS (
  SELECT 1 FROM `shared_expense_shares` s
  JOIN `shared_expenses` e ON e.`id` = s.`expense_id`
  WHERE e.`group_id` = OLD.`group_id` AND s.`person_id` = OLD.`person_id`
)
BEGIN
  SELECT RAISE(ABORT, 'sharing:member-has-expenses');
END;
