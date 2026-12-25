// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactNative from 'eslint-plugin-react-native';
import tseslint from 'typescript-eslint';

const MONEY = '/^(amount|balance|total|fee|price|rate|spent|limit)([A-Z].*)?$/';
const PHYSICAL = '/^((margin|padding)(Left|Right)|left|right|border(Left|Right)(Width|Color))$/';

const moneyRules = [
  {
    selector: `:matches(TSPropertySignature, PropertyDefinition)[key.name=${MONEY}] > TSTypeAnnotation > TSNumberKeyword`,
    message: 'Money is never a number. Use Money (or a decimal string at the network edge).',
  },
  {
    selector: `Identifier[name=${MONEY}] > TSTypeAnnotation > TSNumberKeyword`,
    message: 'Money is never a number. Use Money (or a decimal string at the network edge).',
  },
  {
    selector: 'CallExpression[callee.name="parseFloat"]',
    message: 'parseFloat loses cents. Parse decimal strings with Money.',
  },
  {
    selector: 'CallExpression[callee.property.name="parseFloat"]',
    message: 'parseFloat loses cents. Parse decimal strings with Money.',
  },
];
const layoutRules = [
  {
    selector: `Property[key.name=${PHYSICAL}]`,
    message: 'Use Start/End (marginStart, paddingEnd, start, end) so that Arabic mirrors.',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '.expo/**',
      'ios/**',
      'android/**',
      'coverage/**',
      'Moneta-Plan/**',
      '.claude/**',
      'expo-env.d.ts',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { react, 'react-hooks': reactHooks, 'react-native': reactNative },
    settings: { react: { version: '19.3' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react-native/no-color-literals': 'error',
      'react-native/no-inline-styles': 'error',
      'react-native/no-unused-styles': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      complexity: ['error', 10],
      'no-restricted-syntax': ['error', ...moneyRules, ...layoutRules],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use the API client. Only packages/networking calls fetch.' },
      ],
    },
  },
  {
    files: ['packages/networking/**/*.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/*.{js,cjs}'],
    languageOptions: { globals: globals.node, sourceType: 'commonjs' },
  },
  {
    files: ['**/*.test.js'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: globals.node, sourceType: 'module' },
    rules: { 'no-console': 'off' },
  },
);
