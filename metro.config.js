const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Support .cjs modules (required by some Supabase / inngest deps)
config.resolver.sourceExts.push('cjs');

module.exports = config;
