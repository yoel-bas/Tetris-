import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

// Enforces the subject's hard constraints:
//  - client + shared code must be `this`-free (functional style),
//    with the single exception of custom Error subclasses;
//  - the pure engine must not import React/Redux/socket.
export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  // Client + shared: no `this`, functional only.
  {
    files: ['src/client/**/*.{ts,tsx}', 'src/shared/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ThisExpression',
          message: 'Client/shared code must be this-free (use functional constructs).',
        },
      ],
      'react-hooks/rules-of-hooks': 'off',
    },
  },
  // The pure game engine must stay free of framework/transport imports.
  {
    files: ['src/shared/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*', '@reduxjs/*', 'react-redux', 'socket.io*'], message: 'The pure engine must not depend on framework or transport code.' },
          ],
        },
      ],
    },
  },
  // The only place `this` is allowed: custom Error subclasses.
  {
    files: ['src/shared/errors.ts', 'src/client/errors.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  // Server: object-oriented, Node globals, `this` permitted.
  {
    files: ['src/server/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  // Tests run under both node and browser-ish globals.
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-restricted-syntax': 'off' },
  },
);
