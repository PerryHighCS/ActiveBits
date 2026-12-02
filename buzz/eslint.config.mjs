import tseslint from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import globals from 'globals'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const tsconfigRootDir = dirname(fileURLToPath(import.meta.url))

const sharedRules = {
  'no-unused-vars': 'off',
  '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/await-thenable': 'error',
  '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
  '@typescript-eslint/strict-boolean-expressions': [
    'error',
    { allowNullableString: true, allowNullableBoolean: true, allowNullableObject: true, allowAny: false },
  ],
  'prefer-const': 'error',
}

const typescriptBlock = (files, project, globalNames, sourceType, ignores = []) => ({
  files,
  ignores,
  languageOptions: {
    ecmaVersion: 'latest',
    globals: globalNames,
    parser: tsParser,
    parserOptions: { sourceType, project, tsconfigRootDir },
  },
  plugins: { '@typescript-eslint': tseslint },
  rules: sharedRules,
})

export default [
  { ignores: ['node_modules'] },
  // Server-side module code and its node:test tests (Node, native type stripping).
  typescriptBlock(['server/**/*.ts', 'questions/**/*.ts'], './tsconfig.json', globals.node, 'module', ['questions/*/client/**', 'server/**/*.dom.test.ts']),
  // Browser scripts inlined into custom question definitions.
  typescriptBlock(['questions/*/client/**/*.ts'], './tsconfig.client.json', globals.browser, 'script', ['questions/*/client/**/*.test.ts']),
  // jsdom tests for those scripts, and Playwright specs.
  typescriptBlock(['questions/*/client/**/*.test.ts', 'server/probe/**/*.dom.test.ts', 'playwright/**/*.ts'], './tsconfig.client-test.json', globals.node, 'module'),
]
