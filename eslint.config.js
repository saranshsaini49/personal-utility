const fs = require('node:fs');
const path = require('node:path');

const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Feature folders under src/features, discovered so new features are covered automatically. */
function listFeatures() {
  const featuresDir = path.join(__dirname, 'src', 'features');
  if (!fs.existsSync(featuresDir)) {
    return [];
  }
  return fs
    .readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

const features = listFeatures();

/** Layer rules inside each feature: domain <- data <- presentation (arrows point at what may be imported). */
const featureLayerZones = features.flatMap((feature) => [
  {
    target: `./src/features/${feature}/domain`,
    from: [`./src/features/${feature}/data`, `./src/features/${feature}/presentation`],
    message: 'domain code must not depend on data or presentation code.',
  },
  {
    target: `./src/features/${feature}/data`,
    from: `./src/features/${feature}/presentation`,
    message: 'data code must not depend on presentation code.',
  },
]);

/** A feature may only reach another feature through its public `index.ts`. */
const crossFeatureZones = features.flatMap((target) =>
  features
    .filter((from) => from !== target)
    .map((from) => ({
      target: `./src/features/${target}`,
      from: `./src/features/${from}`,
      except: ['./index.ts'],
      message: `Feature "${target}" may only import feature "${from}" through its public index.ts. Move shared code to src/shared or src/core.`,
    })),
);

const outsideDatabaseLayer = [
  './app',
  './src/shared',
  './src/features',
  './src/core/theme',
  './src/core/ui',
  './src/core/utils',
];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'drizzle/*'],
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          pathGroups: [{ pattern: '@/**', group: 'internal' }],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },

  // Architecture boundaries. See "Architecture and import boundaries" in AGENTS.md.
  {
    // Only the database module and feature `data/` folders may use the database libraries.
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    ignores: ['src/core/database/**', 'src/features/*/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'expo-sqlite',
              message:
                'Only src/core/database may use expo-sqlite. Access data through a repository.',
            },
            {
              name: 'drizzle-orm',
              message:
                'Only src/core/database and feature data/ folders may use drizzle-orm. Access data through a repository.',
            },
            {
              name: 'drizzle-kit',
              message: 'drizzle-kit is a build tool and must not be imported by app code.',
            },
            {
              name: '@/core/database',
              importNames: ['useDatabase'],
              message:
                'useDatabase is for repositories in a feature data/ folder. UI and domain code must call a repository instead.',
            },
          ],
          patterns: [
            {
              group: ['drizzle-orm/*', 'expo-sqlite/*'],
              message:
                'Only src/core/database and feature data/ folders may use the database libraries.',
            },
          ],
        },
      ],
    },
  },
  {
    // Repositories use Drizzle through AppDatabase. Only the core database module opens SQLite.
    files: ['src/features/*/data/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'expo-sqlite',
              message:
                'Repositories receive an AppDatabase from @/core/database. They must not use expo-sqlite directly.',
            },
          ],
          patterns: [{ group: ['expo-sqlite/*'], message: 'Use AppDatabase instead.' }],
        },
      ],
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              // Deep imports reach internals such as the connection and migration runner.
              target: outsideDatabaseLayer,
              from: './src/core/database',
              except: ['./index.ts'],
              message: 'Import from "@/core/database" only. Its other files are internal.',
            },
            {
              target: './src/core',
              from: ['./src/features', './src/shared'],
              message: 'src/core is the lowest layer and must not import features or shared code.',
            },
            {
              target: './src/shared',
              from: './src/features',
              message: 'src/shared must not depend on features. Move the shared code instead.',
            },
            ...crossFeatureZones,
            ...featureLayerZones,
          ],
        },
      ],
    },
  },
]);
