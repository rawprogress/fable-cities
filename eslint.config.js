// Rules inlined from workspace eslint.config.base.mjs — the parent path is
// unavailable on CI (standalone checkout) and would resolve to the wrong
// location from inside a nested `.claude/worktrees/**` checkout anyway, so
// we keep this self-contained.
const baseIgnores = ['dist/**', 'coverage/**', 'node_modules/**', 'playwright-report/**']

const jsRules = {
  'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  'no-console': ['warn', { allow: ['warn', 'error'] }],
}

export default [
  { ignores: baseIgnores },
  // src/** is browser ES module game code (Three.js, plain JS) — apply the
  // shared rules as-is.
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      ...jsRules,
    },
  },
  // tools/**/*.mjs are Node CLI scripts (check.mjs, shot.mjs, etc.) whose
  // entire job is to print to the console — no no-console restriction here,
  // unlike the src/ block above.
  {
    files: ['tools/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  // tests/**/*.js (TEST-1) import describe/it/expect explicitly from 'vitest' rather than
  // relying on injected globals, so no vitestGlobals block is needed here.
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      ...jsRules,
    },
  },
]
