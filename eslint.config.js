// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*'] },
  // Runs on Deno, so npm-style import resolution does not apply.
  { files: ['supabase/functions/**'], rules: { 'import/no-unresolved': 'off' } },
]);
