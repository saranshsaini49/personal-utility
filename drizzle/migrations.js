import journal from './meta/_journal.json';
import m0000 from './0000_create_books.sql';
import m0001 from './0001_create_expense_sharing.sql';
import m0002 from './0002_expense_sharing_rules.sql';
import m0003 from './0003_create_shared_expenses.sql';
import m0004 from './0004_shared_expense_rules.sql';
import m0005 from './0005_create_shared_settlements.sql';
import m0006 from './0006_shared_settlement_rules.sql';
import m0007 from './0007_create_habits.sql';
import m0008 from './0008_habit_rules.sql';
import m0009 from './0009_create_expense_tracker.sql';
import m0010 from './0010_expense_tracker_default_categories.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010
    }
  }
  