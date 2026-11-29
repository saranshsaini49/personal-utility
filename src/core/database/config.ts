/**
 * Development builds use a separate database file so that debugging and
 * schema experiments never touch data created by a release build.
 */
export const DATABASE_NAME = __DEV__ ? 'personal-utility.dev.db' : 'personal-utility.db';
