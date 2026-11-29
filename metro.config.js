const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Allows Drizzle's generated .sql migration files to be imported.
config.resolver.sourceExts.push('sql');

module.exports = config;
