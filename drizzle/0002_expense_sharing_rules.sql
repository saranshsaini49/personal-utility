-- Membership rules enforced by SQLite, so they hold even if a code path skips the repository checks.
-- Hand-written (drizzle-kit --custom). If a future migration rebuilds one of these tables,
-- it must recreate these triggers.

-- New memberships only for active people.
CREATE TRIGGER `expense_group_members_person_active`
BEFORE INSERT ON `expense_group_members`
WHEN (SELECT `is_archived` FROM `people` WHERE `id` = NEW.`person_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:person-archived');
END;
--> statement-breakpoint

-- Archived groups accept no new members.
CREATE TRIGGER `expense_group_members_group_active_insert`
BEFORE INSERT ON `expense_group_members`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = NEW.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

-- Archived groups are read-only, so their members cannot be removed either.
CREATE TRIGGER `expense_group_members_group_active_delete`
BEFORE DELETE ON `expense_group_members`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = OLD.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

-- The self participant owns every group and can never be removed from one.
CREATE TRIGGER `expense_group_members_keep_self`
BEFORE DELETE ON `expense_group_members`
WHEN (SELECT `is_self` FROM `people` WHERE `id` = OLD.`person_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:self-protected');
END;
--> statement-breakpoint

-- Memberships are only ever added or removed, never repointed to another group or person.
CREATE TRIGGER `expense_group_members_immutable`
BEFORE UPDATE OF `group_id`, `person_id` ON `expense_group_members`
BEGIN
  SELECT RAISE(ABORT, 'sharing:membership-immutable');
END;
--> statement-breakpoint

-- Once a self participant exists it stays self (renaming is allowed).
CREATE TRIGGER `people_self_is_permanent`
BEFORE UPDATE OF `is_self` ON `people`
WHEN OLD.`is_self` = 1 AND NEW.`is_self` = 0
BEGIN
  SELECT RAISE(ABORT, 'sharing:self-protected');
END;
