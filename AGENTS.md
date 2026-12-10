# Personal Utility: Project Instructions

Read this file before changing the project. It applies to every AI-assisted change.

## 1. Purpose

Personal Utility is a personal, long-term Android app made of independent utility modules (Books, Finance, Habits and others to come). Each module is a self-contained feature. The app is single-user, local-first and fully usable offline.

Current state:

- **Books (MVP 1):** library with search, add, details, edit, delete and reading progress.
- **Expense Sharing:** phase 1 covers self identity, people, groups and memberships. Phase 2 covers expenses with multiple payers, four split methods, history, details, edit and delete. Phase 3 adds derived balances and suggested payments. Phase 4 adds recorded payments (settlements) with history, edit and delete.
- **Habit Tracker, phase 1:** habits with daily or weekday schedules, today's checklist, completion history, streaks, completion rate and weekly history.
- **Expense Tracker (MVP):** personal income and expenses with categories, a monthly dashboard, searchable and filterable history, category management and monthly category budgets. Independent of Expense Sharing.

Do not add features unless asked.

## 2. Technology stack

| Concern         | Choice                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| Framework       | React Native with Expo (SDK 58), Android only (`platforms`)               |
| Language        | TypeScript, `strict: true`                                                |
| Runtime         | Node.js 24 LTS (see section 3)                                            |
| Navigation      | Expo Router (file-based). Routes live only in the root `app/` folder      |
| Package manager | pnpm 10.33.0, pinned by `packageManager` (never npm, yarn or bun)         |
| Database        | SQLite via `expo-sqlite`                                                  |
| Data access     | Drizzle ORM (`drizzle-orm`) with `drizzle-kit` for migrations             |
| UI state        | Zustand, only for state shared across components                          |
| Tests           | Jest (`jest-expo` preset), React Native Testing Library, `better-sqlite3` |
| Lint / format   | ESLint 9 (`eslint-config-expo`, flat config) and Prettier                 |

Application ID: `com.personalutility.app`. App name: `Personal Utility`.

## 3. Environment setup

- Required Node: **24 LTS**, exact version in `.nvmrc` (currently `24.22.3`). `package.json` `engines.node` is `>=24.3.0 <25`. Expo SDK 58 and React Native 0.88 support Node `^22.13`, `^24.3` and `>=26`. Odd releases such as Node 25 are unsupported and make pnpm print "Unsupported engine" warnings.
- Switching Node is the developer's choice and is never done by the project. Use whichever manager is installed:
  - nvm: `nvm install && nvm use` (reads `.nvmrc`)
  - fnm: `fnm install && fnm use`
  - Volta: `volta install node@24`
  - Homebrew: `brew install node@24`, then put it first on `PATH`
  - No manager: install Node 24 LTS from https://nodejs.org
- Check with `node -v`. Do not change the global Node installation from an automated task. If Node 24 is unavailable, say so and continue with the project-level configuration.
- pnpm is pinned by `packageManager`. With Corepack, `corepack enable` selects it automatically.
- Android development needs the Android SDK, platform-tools (`adb`) and an emulator or device, with `ANDROID_HOME` set. Without them you can still typecheck, lint, test and bundle, but not run the app.

## 4. Architecture and directory conventions

```text
app/                  Expo Router routes only. Thin: wiring, no business logic.
src/
  core/               App-wide infrastructure, no feature knowledge.
    database/         Connection, migrations, foreign keys, DatabaseProvider.
    theme/            Color palettes and the useTheme hook.
    ui/               Infrastructure UI (FailureScreen).
    utils/            Small pure helpers used by several features.
  features/<name>/    One folder per module (books, finance, ...).
    index.ts          Public API: screens and helpers used by app/ routes and other features.
    data/             Drizzle schema (<name>.schema.ts) and repositories.
    domain/           Types, validation and business rules. No React, no DB.
    presentation/     Screens, components and hooks for this feature.
  shared/             Code reused by 2+ features.
    components/       Design System v1 components (see "Design system" below).
    feedback.ts       notify() toasts, confirmDestructive() dialogs, reportDevError().
    money.ts          Integer-paise parsing and formatting (parseRupees, formatRupees).
    dates.ts          Local "YYYY-MM-DD" day helpers.
    names.ts          normalizeName / nameKey for duplicate-name checks.
    search.ts         containsPattern for LIKE ... ESCAPE '\' searches.
    routeParams.ts    parseRouteId / firstParam for Expo Router params.
    hooks/            useLatestRequest (focus-aware loading), useSubmission (submit guard).
    hooks/            Generic hooks.
    types/            Generic types.
drizzle/              Generated SQL migrations and migrations.js. Do not edit by hand.
assets/               Icons and images.
tests/                Jest tests, mirroring the source layout.
  integration/        Real-SQLite tests (better-sqlite3).
  fixtures/           Generic schemas used only by tests.
```

### Architecture and import boundaries (enforced by ESLint)

These rules fail `pnpm lint`. Do not disable them. If a rule blocks a legitimate import, fix the structure or discuss changing the rule.

- `app/`, `src/shared`, `src/core` (except `database`), and feature `domain/` and `presentation/` code must not import `expo-sqlite`, `drizzle-orm` or `drizzle-kit`.
- Feature `data/` folders may import `drizzle-orm` but not `expo-sqlite`. Only `src/core/database` touches `expo-sqlite`.
- `useDatabase` may only be called from feature `data/` code (repositories and their factories). UI and domain code call a repository.
- Import from `@/core/database` only. Its other files (`client`, `foreignKeys`, `migrationSafety`, ...) are internal. Its public API is `DatabaseProvider`, `useDatabase` and the `AppDatabase` type.
- `src/core` imports neither `src/features` nor `src/shared`. `src/shared` does not import `src/features`.
- A feature does not import another feature, except through the other feature's `index.ts`. Shared code moves to `src/shared` or `src/core`. Zones are generated from the folders in `src/features`, so new features are covered automatically.
- Inside a feature: `domain` imports neither `data` nor `presentation`; `data` does not import `presentation`.

Other conventions:

- Route files in `app/` import from `src/` and stay small: routing, permissions, loading and navigation, then render a presentation component. They import a feature only through its `index.ts` (e.g. `@/features/books`). Route params are parsed there (e.g. `parseBookId`).
- Screen titles and the themed native header are configured once in `app/_layout.tsx` (`Stack.Screen` entries). Keep URLs for a feature in its `presentation/routes.ts`.
- Use the `@/` alias for anything under `src/`. Use relative imports only inside the same feature or for files outside `src/`.
- Do not create files or folders just to fill a structure. Empty folders carry a `.gitkeep` until real code replaces it.
- `ios/` and `android/` are generated (Continuous Native Generation) and git-ignored. Never create or edit them by hand. Configure native behavior in `app.json` and config plugins.

## 5. Coding standards

- No `any`. Type API and database results, and keep mapper input and output strongly typed.
- Keep components and functions small and single-purpose.
- No business logic in JSX. Put validators, payload builders, mappers and formatting in `domain/` or hooks.
- Search for an existing component, hook, util or mapper before writing a new one. Extend instead of duplicating. If similar logic appears twice, extract it first.
- Create and Edit flows share validation, payload builders and form components.
- Handle errors explicitly. Do not swallow exceptions, and show a user-visible state for failures.
- Never log sensitive information (personal data, database contents, tokens). Logs and error screens show stages, counts and table names only.
- Do not run expensive work on the JS thread. Paginate large reads and avoid long synchronous loops in render paths.
- Avoid unnecessary re-renders. Use `FlatList` for long lists.
- Style with `StyleSheet.create`, tokens and theme colors (see "Design system"). Support light and dark mode.

### Design system (v1)

All UI uses the tokens and shared components. Do not write literal font sizes, spacing, radii or hex colors in screens.

- **Tokens** (`@/core/theme`):
  - `spacing`: a 4-point scale.
  - `layout`: screen padding, section and stack gaps, card padding, `fabClearance`.
  - `typography`: variants `metric`, `display`, `screenTitle`, `sectionTitle`, `cardTitle`, `body`, `bodySmall`, `label`, `button`, `caption`, `tag`. Nothing smaller than 12.
  - `radius`, `borderWidth`, `iconSize`, `elevation` (`raised`, `floating`) and `touchTarget` (48).
- **Colors** come from `useTheme().colors` as semantic roles (`primary`, `primarySoft`, `textSecondary`, `textMuted`, `danger`, `dangerSoft`, ...). Every role exists in light and dark. Add a role to both palettes rather than a one-off color.
- **Components** (`@/shared/components/*`):
  - Text and icons: `AppText` (variant + tone, instead of bare `<Text>`) and `Icon` (Material Community Icons only, decorative).
  - Buttons:
    - `Button`, with variants `primary` (one per screen), `secondary`, `outline`, `text` (Cancel) and `destructive`.
    - `IconButton`, which needs an `accessibilityLabel`.
    - `FloatingActionButton`, for a list screen's create action.
  - Inputs: `TextField` (required/optional marking, hint, error, focus state, `ref` for "next" chaining), `SearchField`, `DateField` (native date dialog with a clear button) and `SegmentedControl` (Active / Archived style filters).
  - Surfaces and status: `Card` (bordered and flat, never nested), `Badge` (status, with a text label and not color alone), `ProgressBar`.
  - Lists and people: `ListRow` (leading, title and subtitle, trailing; checkbox role via `checked`), `Checkmark`, and `Avatar` (initials, color from `useTheme().avatarColors` picked by a stable id, so renaming keeps the color).
  - Layout: `Screen` (use `BELOW_HEADER_EDGES` under the native header) and `FormLayout` (keyboard-safe scrolling with an `actions` slot).
  - States: `MessageView` (empty, error and not-found, with an icon and optional action), `LoadingView`, `InlineNotice` (inline info, success or danger) and `RequestGate` (loading, error and not-found for one loaded record).
- **Feedback** (`@/shared/feedback`):
  - Success: `notify('Book added')` shows an Android toast.
  - Errors: show them inline with `InlineNotice` or field errors, never only in a toast.
  - Irreversible actions: use `confirmDestructive`. Do not confirm harmless actions.
- **Interaction rules:**
  - Async submits use `busy` on the button plus a synchronous `useRef` in-flight guard, because two taps in one frame both pass a state check. See `BookForm`.
  - Forms chain the keyboard "next" key and focus the first invalid field.
  - Screen titles live in the native header (`app/_layout.tsx`).
- `src/core/ui` may not import `src/shared`, so it uses tokens directly.
- Import order and formatting are enforced by ESLint and Prettier. Run `pnpm format` before finishing.

## 6. Database

### Initialization lifecycle

1. `DatabaseProvider` (mounted in `app/_layout.tsx`) calls `initializeDatabase()` from an effect. It renders a loading state, then children only when the state is `ready`, or a recovery screen when it is `failed`. No screen renders against an unprepared database.
2. `initializeDatabase()` runs these stages in order and wraps any failure in `DatabaseInitializationError` with a stage name: `open` (`openDatabaseSync`), `configure` (`PRAGMA foreign_keys = ON`, verified), `migrate` (journal validation, Drizzle migrator, applied-count check), `verify` (foreign keys still on, `PRAGMA foreign_key_check` clean).
3. One connection per process. The result is cached on `globalThis`, so React Strict Mode's double effect and Fast Refresh share it. After a failure the connection is closed and the cache cleared, so "Try again" starts clean. `closeDatabase()` exists for tests and a future import/restore flow.
4. Users see a fixed, safe message. Raw SQLite text lives in `DatabaseInitializationError.diagnostics` and is shown and logged only when `__DEV__` is true.
5. `openDatabaseSync` and Drizzle's expo migrator are synchronous and run on the JS thread. That is fine for small schemas. Keep migrations small, and revisit before shipping a data-heavy one.
6. Development builds use `personal-utility.dev.db`, release builds `personal-utility.db` (`src/core/database/config.ts`). This is isolation by file name only.

### Access rules

- SQLite is the source of truth. All structured data is persisted there.
- Schemas live in `src/features/<feature>/data/<name>.schema.ts`. `drizzle.config.ts` picks up every `src/**/*.schema.ts`.
- Only repositories in a feature's `data/` folder run queries. They receive an `AppDatabase` through a constructor or factory and return domain types, never raw rows.
- Use Drizzle's query builder or parameterized `sql` templates. Never build SQL by concatenating user input.
- Generate with a descriptive name: `pnpm db:generate --name <change>` (for example `--name create_books`).
- Mirror domain validation with CHECK constraints in the schema (see `books.schema.ts`), so invalid rows cannot be written even if validation is skipped. Use `typeof(col) = 'integer'` for whole numbers: INTEGER affinity alone stores `2.5` as REAL.
- Listing screens use summary queries that select only the columns they show; detail screens load the full row.
- Escape `%`, `_` and `\` in user search text and use `LIKE ... ESCAPE '\'`.

### Feature module pattern (Books is the reference)

- `data/`: `<name>.schema.ts`, `<name>.repository.ts` (a `create<Name>Repository(db)` factory returning domain types, with a row-to-domain mapper), and `use<Name>Repository.ts`, the only place that calls `useDatabase`.
- `domain/models/`: types and derived values (e.g. reading status, progress). Derived values are computed, never stored.
- `domain/validation/`: form-text to input validators that return `{ ok, value } | { ok, errors }` with user-readable messages. Create and Edit share them, and share one form component.
- `presentation/hooks/`: data hooks built on `@/shared/hooks/useLatestRequest`. It re-queries on screen focus, so edits made on other screens show on return, and it ignores stale responses. Render its state with `@/shared/components/RequestGate` (loading, error with retry, not found).
- Forms submit through `@/shared/hooks/useSubmission`, which blocks double taps and keeps the lock after success while the screen navigates away.
- Multi-row writes run in `db.transaction((tx) => ...)`. Drizzle's SQLite transactions are **synchronous**: use `.get()`, `.all()` and `.run()` inside and never `await`. See `groups.repository.ts`.
- Business-rule failures are thrown as typed errors with a code (e.g. `SharingError('duplicate-name')`). Screens map the code to a message. Translate SQLite constraint and trigger messages in the data layer (`dbErrors.ts`), never in the UI.
- Screens show loading, error (with retry) and empty or not-found states. They never show raw SQLite errors.

### Expense Sharing data rules

- **Tables:** `people`, `expense_groups` and `expense_group_members`. People are global and reused across groups, never copied per group.
- **Self identity:**
  - Exactly one `people.is_self = 1` row represents the device owner. A partial unique index allows at most one.
  - It is created by first-use setup, can be renamed and never changes its id.
  - Self cannot be archived (CHECK constraint) and is a member of every group (trigger plus repository).
  - Future expense calculations use this row as "you".
- **Names:** unique by `name_key` (case-folded, whitespace-collapsed), including archived people. A clash is reported as `duplicate-name`. The UI tells the user to restore the archived person rather than create a duplicate.
- **Deletion:**
  - People and groups are archived, never deleted. Foreign keys use `ON DELETE RESTRICT`.
  - Removing a member deletes only the membership row.
  - Archived people stay in their existing groups but cannot be added to new ones.
  - Archived groups are fully read-only until restored.
- **Database guarantees:** migration `0002_expense_sharing_rules.sql` is hand-written (`drizzle-kit generate --custom`). It holds triggers for the archive and self rules. Any future rebuild of these tables must recreate them.
- **Dates:** group dates are `YYYY-MM-DD` calendar-day strings, validated by CHECK (`date(x) IS x`, where `IS` makes a NULL from malformed input fail). They are picked with the native date dialog, never typed.

### Expenses (Expense Sharing phase 2)

- **Tables:**
  - `shared_expenses`: amount, date, method and notes.
  - `shared_expense_payers`: who paid and how much.
  - `shared_expense_shares`: what each person owes, plus the raw `split_value` they entered.
- **Columns:**
  - All amounts are INTEGER paise, enforced with `CHECK typeof = 'integer'`.
  - `split_value` is stored for faithful editing: paise for exact, basis points for percent (100% = 10000), integer shares for shares, NULL for equal.
- **Deletion:** payer and share rows CASCADE with their expense. People and groups RESTRICT.
- **Transactions:** create, update and delete run in one transaction. Update replaces the payer and share rows. Before commit, the repository re-reads the stored rows and requires that payers and shares each sum to the amount (`unbalanced` otherwise).
- **Triggers (`0004`):**
  - Payers and participants must be members of the expense's group.
  - Archived groups' expenses are read-only.
  - An expense cannot change group.
  - A member who appears on any of the group's expenses cannot be removed (`member-has-expenses`).
- **Archived people** can't be newly picked. They may stay on an expense they were already on.
- **Splitting** (`domain/split.ts`, integers only):
  - Equal, percent and shares use the largest-remainder method. Everyone gets floor(total × weight / Σweights). The leftover paise (fewer than the number of people) go one each to the largest remainders, with ties to the lower person id. That's deterministic and independent of names or selection order, and the result always sums exactly to the total.
  - Exact must sum to the total, with no rounding.
  - Percentages must sum to exactly 100.00%.
- **Rupee parsing** is string-based (`parseRupees`), with at most 2 decimals and a ₹1 crore maximum.
- **The form** shows live reconciliation from `previewExpense`. `validateExpense` uses the same parsing, so what the user sees matches what is saved.

### Balances and settlements (Expense Sharing phases 3 and 4)

- **`shared_settlements`** (migrations `0005` and `0006`): one row per recorded payment from one member to another.
  - INTEGER paise greater than 0, and `from <> to`.
  - Both people must be group members (trigger). Archived groups are read-only.
  - A settlement can't change group, and a member who appears on a payment can't be removed from the group.
  - `0006` adds that last trigger instead of editing `0004`.
- **Net balance:** net = paid on expenses − share of expenses + payments sent − payments received. It is computed in `domain/balances.ts` from SQL sums. Nothing is stored.
- **Suggestions** use the greedy algorithm: the largest creditor against the largest debtor, ties to the lower id. They are recomputed from the current nets, which always sum to zero.
- **Any payment between two different members is valid**, including partial payments and overpayments. `previewSettlement` shows the before and after for both people. The form explains when a payment creates a credit or reverses a position, and asks for confirmation before saving.

### Habits

- **Tables** (migrations `0007` and `0008`):
  - `habits`: `schedule_days` is a weekday bitmask with Monday = 1 and Sunday = 64 (CHECK 1–127), and `start_date` is a local day.
  - `habit_completions`: one row per habit per local day, enforced by a UNIQUE(`habit_id`, `completed_on`) constraint.
  - Habits are archived, never deleted.
- **Triggers:** completions of archived habits are read-only, none can be dated before the start date, and they can't be moved.
- **Days:** all days are `YYYY-MM-DD` local strings from `@/shared/dates`. Never use `new Date('YYYY-MM-DD')`, which parses as UTC.
- **Completing** is idempotent (`ON CONFLICT DO NOTHING`), and undo deletes only that day. Only scheduled days from the start date to today can change.
- **Stats** (`domain/stats.ts`) are derived and never stored:
  - Only scheduled days count, and unscheduled days don't break a streak.
  - A scheduled past day without a completion breaks it.
  - Today is in progress: done extends the streak, while not yet done neither breaks it nor counts against the completion rate.
  - Stats use the current schedule, so editing the schedule recalculates history.

### Expense Tracker

- **Folder:** `src/features/expense-tracker`, routes under `app/tracker/`. It shares no tables or code with Expense Sharing except the generic helpers in `@/shared` (money, names, search).
- **Tables** (migrations `0009` and `0010`):
  - `tracker_categories`: `name`, `name_key` (unique per `type`), `type` (`income` or `expense`), `is_archived`.
  - `tracker_transactions`: `type`, `amount_paise` (INTEGER, 1 to ₹1 crore), `category_id`, `title`, `transaction_date` (local `YYYY-MM-DD`), `notes`.
  - `tracker_budgets`: `category_id`, `category_type` (always `expense`), `month` (`YYYY-MM`, CHECK `date(month || '-01')`), `amount_paise`. UNIQUE(`month`, `category_id`).
- **Composite foreign keys:** transactions reference `(category_id, type)` and budgets `(category_id, category_type)` against a unique `(id, type)` on categories. SQLite therefore rejects an expense in an income category and a budget on an income category. Both keys are `ON DELETE RESTRICT ON UPDATE RESTRICT`, so a used category can't be deleted or change type. The repository checks the same rules first and throws `TrackerError` codes. No triggers are needed.
- **Default categories** are seeded by the hand-written migration `0010`. Migrations run once per database, so restarting never reseeds and renamed, archived or deleted defaults are never restored.
- **Categories:** archived categories stay on existing transactions and budgets but can't be picked for new ones. A transaction being edited may keep its archived category, but can't move to a different archived one. Only unused categories can be deleted.
- **Months:** a transaction counts in the month of its `transaction_date`, whatever day it was entered. A month is its first to last local day inclusive; queries compare ISO day strings, never timestamps.
- **Summaries** are derived: one SQL `SUM` per (type, category) for the month, then `summarizeMonth` in `domain/summary.ts`. Nothing is stored. `toSafePaise` refuses any SQLite integer beyond 2^53 instead of rounding it.
- **Budgets:** one per category per month, never carried over. Spending is the SUM of that category's expenses dated in the month. Status: within (< 80%), near (80% to 100% inclusive), over (> 100%). Percentages are integer basis points and not capped; only the progress bar is capped. Totals cover budgeted categories only; unbudgeted spending is reported separately.
- **Correlated subqueries** (usage counts, budget spending) use explicit table aliases. Drizzle omits table names from column references in queries without joins, which silently turns `category_id = id` into a self-comparison.
- **History** is newest day first, then newest id, and loads 50 rows at a time (the limit grows on scroll).

### Money (applies to Expense Sharing phase 2 and Expense Tracker)

- Store every amount as an **INTEGER of minor units** (INR in paise). Use a CHECK such as `typeof(amount) = 'integer'`.
- Never use SQLite `REAL` or JavaScript floating-point arithmetic as the source of truth. Convert to rupees only for display.
- Splits must sum exactly. Distribute any remainder paise deterministically, for example to the first participants in a stable order.
- Record who paid in explicit payer rows and each person's share in participant split rows. Both reference `people.id` and `expense_groups.id`.
- Balances and "who owes whom" are always **derived** from expenses and settlements, never stored as editable values.
- Block removing a member, or archiving a group, that would orphan or silently change existing expenses. Add that check when expenses exist.

### Foreign-key policy

- Foreign keys are enforced from the start. SQLite defaults them to off per connection, so `PRAGMA foreign_keys = ON` runs immediately after opening, before any transaction, and is read back to confirm.
- SQLite silently ignores that PRAGMA inside a transaction. The Drizzle expo migrator wraps all pending migrations in one `BEGIN ... COMMIT`, so a `PRAGMA foreign_keys=OFF` inside a migration file does nothing. Tests demonstrate this.
- `PRAGMA foreign_key_check` runs after migrations. Any violation fails initialization (`verify` stage).
- Declare `references(...)` with an explicit `onDelete` behavior. Use `cascade` only when child rows must never outlive the parent.

### Migrations

- Prefer additive migrations: new tables, new nullable or defaulted columns, new indexes. Prefer expand-then-contract over changing or dropping things in place.
- **Committed migrations are immutable.** Never edit, rename, reorder or delete a migration file, its snapshot or its journal entry once it is merged. Fix mistakes with a new migration. The runtime hash is empty, so Drizzle cannot detect an edited migration.
- **Timestamps must increase.** Drizzle compares each migration's `when` with the newest applied one, and silently skips older ones. The app therefore validates the journal at startup (idx sequence, strictly increasing `when`, unique tags, SQL present), then checks that the number of recorded migrations equals the journal length. A skipped migration, or a database written by a newer app version, fails initialization instead of running on an unknown schema. `tests/core/database/migrationSafety.test.ts` runs the same validation on the committed journal in every `pnpm test`.
- **After merging branches that both added migrations:** do not hand-edit the journal. If neither branch's migration has been applied outside development, delete the later branch's generated migration files (SQL, snapshot, journal entry), merge the schema changes, and run `pnpm db:generate` again so the new migration gets a newer timestamp and the next idx. Then reset your development database (uninstall the dev build or clear its data). If a migration has already shipped, leave it untouched and add a new one on top.
- Do not squash or regenerate migration history after any release. The applied-count check assumes the journal only grows.
- Do not patch `node_modules` or Drizzle internals, and do not replace the migrator.

### Table-rebuild safety

SQLite cannot alter some table definitions in place, and drizzle-kit may emit "create new table, copy rows, drop old table, rename" for them. With foreign keys enforced this can delete or orphan child rows.

- Avoid rebuilds. Use additive changes. `ADD COLUMN`, `RENAME COLUMN` and `DROP COLUMN` do not need a rebuild when the Android SQLite version supports them.
- Never ship a rebuild migration through the normal migrator as generated, and never add `PRAGMA foreign_keys=OFF` to a migration file.
- A rebuild needs a dedicated, reviewed procedure at connection level, outside any transaction. This procedure does not exist yet. No rebuild migration may be merged until it is implemented and tested on real SQLite:
  1. Close other users of the connection and write a verified backup of the database file.
  2. Run `PRAGMA integrity_check` and `PRAGMA foreign_key_check`. Stop if either reports a problem.
  3. `PRAGMA foreign_keys = OFF` on the connection, then `BEGIN`.
  4. Create the new table, copy rows, drop the old table, rename, recreate indexes and triggers.
  5. Run `PRAGMA foreign_key_check` inside the transaction. Roll back if it returns anything.
  6. `COMMIT`, then `PRAGMA foreign_keys = ON` and read it back.
  7. Run `integrity_check` and `foreign_key_check` again.
  8. On any failure, restore the backup and fail initialization. Never continue if referential integrity cannot be guaranteed.

### Backup and data safety

- Android Auto Backup is off (`android.allowBackup: false`). Personal data is never uploaded automatically, and no backup or cloud dependency exists.
- Explicit export and import will be built in a future milestone. Import must call `closeDatabase()` before replacing the file.
- Uninstalling the app deletes all data. The failure screen tells users not to uninstall.

## 7. Android configuration

- `app.json` sets `android.allowBackup` to `false` explicitly.
- `android.blockedPermissions` removes `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` and `VIBRATE`. Libraries (for example `expo-file-system`) and Expo's defaults would otherwise add them.
- `INTERNET` is intentionally kept. Metro and development tooling need it, and it cannot be limited to debug builds with `app.json` alone. The app makes no network calls.
- The React Native debug manifest keeps `SYSTEM_ALERT_WINDOW` and cleartext traffic for development tooling. Release builds do not use that file.
- After changing permissions or backup settings, run `expo prebuild --platform android` in a scratch copy of the project and inspect `android/app/src/main/AndroidManifest.xml`. Do not create `android/` inside the project.

## 8. Offline-first requirements

- Every core feature must work with no network. Do not add a feature that needs connectivity.
- No backend, API layer, authentication or cloud sync unless explicitly requested.
- Do not add AsyncStorage or SecureStore without a concrete requirement. Prefer a SQLite table.
- Do not add network calls, analytics or crash-reporting SDKs without explicit approval.

## 9. State management

- Persisted data is read through repositories.
- Use Zustand only for business state that several components genuinely share. Keep presentation state local to components.
- Update multiple related store values in one `set` call.

## 10. Testing expectations

- `pnpm test` runs two Jest projects (`jest.config.js`):
  - **unit** (`jest-expo`): components, hooks, pure logic. `expo-sqlite` is native and unavailable, so tests that touch it use **mocks**. Mocked tests prove our logic (ordering, error stages, single connection, what users see). They do **not** verify native Expo SQLite behavior, and must say so in their header.
  - **sqlite-integration** (plain Node, `better-sqlite3`): **real SQLite** and Drizzle's real expo migrator against SQL generated by the installed `drizzle-kit`. These verify SQL, foreign keys, rollback and ordering. They do not exercise native `expo-sqlite`. `better-sqlite3` compiles SQLite with foreign keys on, so these tests turn them off first to behave like a default connection.
- Run one project with `pnpm exec jest --selectProjects unit` or `--selectProjects sqlite-integration`.
- `better-sqlite3` is a dev dependency only and must never be imported from `app/` or `src/`.
- Add tests for new business behavior: domain rules, mappers, validators, repositories (against real SQLite) and key screens.
- Every new migration must be covered by an integration test that applies it to a database containing realistic data from the previous schema.
- Test behavior through public interfaces, not implementation details. Reuse existing test helpers (`tests/integration/helpers/sqlite.ts`).
- Before the first release, also run an on-device smoke test: cold start, upgrade over a previous build with data, and the failure screen.

## 11. Dependency management

- Install Expo-related packages with `pnpm exec expo install <package>`. It resolves SDK-compatible versions. For other packages use `pnpm add`.
- Add a dependency only with a clear need. Prefer Expo modules over third-party libraries.
- Use stable releases. No `rc`, `beta` or `next` tags. `drizzle-orm` and `drizzle-kit` are pinned exactly on the stable 0.x line, because 0.x minors can break.
- `eslint` stays on major 9 because `eslint-plugin-react` (via `eslint-config-expo`) crashes on ESLint 10. Revisit when upstream supports it.
- `babel.config.js` names `babel-preset-expo`, so it is a direct dev dependency, and its peer `@babel/runtime` is a direct dependency (compiled app code imports its helpers). pnpm's isolated `node_modules` does not expose transitive packages to the project root. Without these, Babel cannot resolve them, and the failure can stay hidden behind Jest's transform cache. Do not remove them.
- `@react-native-community/datetimepicker` (SDK-pinned) provides the native date dialog, used only through `@/shared/components/DateField`. Jest maps it to `tests/mocks/datetimepicker.ts`.
- Do not add `react-native-web`; the app targets Android only.
- Commit `pnpm-lock.yaml`.
- After changing dependencies run `pnpm expo-doctor` and `pnpm exec expo install --check`.

### Dependency build scripts

pnpm skips dependency install scripts unless approved. The decision is recorded in `pnpm-workspace.yaml` (`allowBuilds`) and is **not to approve any**:

- `better-sqlite3` ships N-API prebuilt binaries inside the package, so it works without its script (and across Node versions). pnpm lists it only because of `binding.gyp`.
- `esbuild` and `@parcel/watcher` get their binaries from platform-specific packages. `drizzle-kit generate` and Jest work without their scripts.

pnpm 10.33 still prints an "Ignored build scripts" notice. It is informational. Approve a script only after a concrete failure proves it is required, and record the reason here.

## 12. Expo specifics

- Expo changes between SDKs. Before touching an Expo, Router or React Native API, check the `expo` major version in `package.json` and read `https://docs.expo.dev/versions/v<major>.0.0/`. The doc index is `https://docs.expo.dev/llms.txt`. Do not rely on memory.
- Native-code libraries outside Expo Go require a development build: `pnpm exec expo run:android`.
- Expo Router docs: https://docs.expo.dev/router/introduction.md

## 13. Commands

```bash
pnpm install                 # install dependencies
pnpm start                   # start the Metro dev server
pnpm android                 # start and open on an Android emulator or device
pnpm typecheck               # tsc --noEmit
pnpm lint                    # expo lint (includes architecture boundary rules)
pnpm test                    # unit + real-SQLite integration tests
pnpm format                  # prettier --write
pnpm format:check            # prettier --check
pnpm db:generate             # generate Drizzle migrations
pnpm expo-doctor             # expo-doctor project health check
```

## 14. Rules for future feature development

1. Plan first: state the feature's scope, its schema and its screens before coding.
2. Create `src/features/<name>/{data,domain,presentation}`. Remove `.gitkeep` only when a folder gets real files.
3. Define the schema in `data/<name>.schema.ts`, run `pnpm db:generate`, and commit the output. Follow the migration and foreign-key rules in section 6.
4. Write domain types and rules first, then the repository, then hooks, then UI.
5. Add a thin route in `app/` that renders the feature's screen. Register navigation only when the feature is asked for.
6. Reuse `@/shared` components and `useTheme()`. Do not copy UI between features.
7. Add tests for new business behavior, including an integration test for each migration and repository.
8. Before finishing, run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm format:check`. Report what actually ran and its result.
9. After a feature is complete, do one maintainability review: duplicated logic, large files, dead code, weak typing. Refactor only where it improves maintainability without changing behavior.
10. Do not make unrequested changes outside the task's scope.
