-- Settlement rules enforced by SQLite (hand-written, drizzle-kit --custom).
-- If a future migration rebuilds these tables, it must recreate these triggers.

-- Both people on a settlement must be members of its group.
CREATE TRIGGER `shared_settlements_members_insert`
BEFORE INSERT ON `shared_settlements`
WHEN NOT EXISTS (SELECT 1 FROM `expense_group_members` WHERE `group_id` = NEW.`group_id` AND `person_id` = NEW.`from_person_id`)
  OR NOT EXISTS (SELECT 1 FROM `expense_group_members` WHERE `group_id` = NEW.`group_id` AND `person_id` = NEW.`to_person_id`)
BEGIN
  SELECT RAISE(ABORT, 'sharing:not-a-member');
END;
--> statement-breakpoint

CREATE TRIGGER `shared_settlements_members_update`
BEFORE UPDATE OF `from_person_id`, `to_person_id` ON `shared_settlements`
WHEN NOT EXISTS (SELECT 1 FROM `expense_group_members` WHERE `group_id` = NEW.`group_id` AND `person_id` = NEW.`from_person_id`)
  OR NOT EXISTS (SELECT 1 FROM `expense_group_members` WHERE `group_id` = NEW.`group_id` AND `person_id` = NEW.`to_person_id`)
BEGIN
  SELECT RAISE(ABORT, 'sharing:not-a-member');
END;
--> statement-breakpoint

-- Archived groups are read-only: no new, changed or deleted settlements.
CREATE TRIGGER `shared_settlements_group_active_insert`
BEFORE INSERT ON `shared_settlements`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = NEW.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

CREATE TRIGGER `shared_settlements_group_active_update`
BEFORE UPDATE ON `shared_settlements`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = OLD.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

CREATE TRIGGER `shared_settlements_group_active_delete`
BEFORE DELETE ON `shared_settlements`
WHEN (SELECT `is_archived` FROM `expense_groups` WHERE `id` = OLD.`group_id`) = 1
BEGIN
  SELECT RAISE(ABORT, 'sharing:group-archived');
END;
--> statement-breakpoint

-- A settlement stays in the group it was recorded in.
CREATE TRIGGER `shared_settlements_group_fixed`
BEFORE UPDATE OF `group_id` ON `shared_settlements`
WHEN NEW.`group_id` IS NOT OLD.`group_id`
BEGIN
  SELECT RAISE(ABORT, 'sharing:settlement-group-fixed');
END;
--> statement-breakpoint

-- A member who paid or received a settlement in the group cannot be removed from it.
-- (0004's trigger covers expenses; this one adds settlements without editing a past migration.)
CREATE TRIGGER `expense_group_members_keep_settlement_parties`
BEFORE DELETE ON `expense_group_members`
WHEN EXISTS (
  SELECT 1 FROM `shared_settlements` s
  WHERE s.`group_id` = OLD.`group_id`
    AND (s.`from_person_id` = OLD.`person_id` OR s.`to_person_id` = OLD.`person_id`)
)
BEGIN
  SELECT RAISE(ABORT, 'sharing:member-has-expenses');
END;
