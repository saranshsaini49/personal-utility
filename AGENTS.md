# Personal Utility: Project Instructions

Read this file before changing the project. It applies to every AI-assisted change.

## 1. Purpose

Personal Utility is a personal, long-term Android app made of independent utility modules (Books, Finance, Habits and others to come). Each module is a self-contained feature. The app is single-user, local-first and fully usable offline.

Current state: the Books module (MVP 1) is implemented: library with search, add, details, edit, delete and reading progress. No other modules exist yet. Do not add features unless asked.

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
    components/       Generic UI: Screen, Button, TextField, ProgressBar, FormLayout,
                      LoadingView, MessageView. Reuse these before writing new controls.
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
- Style with `StyleSheet.create` and theme colors from `useTheme()`. Support light and dark mode.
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
- `presentation/hooks/`: data hooks. Books uses `useLatestRequest`, which re-queries on screen focus so edits made on other screens show on return, and ignores stale responses. Move it to `src/shared/hooks` when a second feature needs it, instead of copying it.
- Screens show loading, error (with retry) and empty or not-found states. They never show raw SQLite errors.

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
