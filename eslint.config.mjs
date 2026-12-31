// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactNative from 'eslint-plugin-react-native';
import tseslint from 'typescript-eslint';

// `amount`, `fees`, `amountDue` and `openingBalance`. Not `rate` at the end: `sampleRate` is no money.
// Not `limit`: a page of a list has one too. A limit on spending is called `limitAmount`.
const MONEY =
  '/^(amount|balance|total|fee|price|rate|spent)s?([A-Z].*)?$|[a-z0-9](Amount|Balance|Total|Fee|Price|Spent)s?$/';
const PHYSICAL =
  '/^((margin|padding)(Left|Right)|left|right|border(Left|Right)(Width|Color)|border(Top|Bottom)(Left|Right)Radius)$/';

const moneyRules = [
  {
    selector: `:matches(TSPropertySignature, PropertyDefinition)[key.name=${MONEY}] > TSTypeAnnotation > :matches(TSNumberKeyword, TSUnionType, TSArrayType):matches(TSNumberKeyword, :has(> TSNumberKeyword))`,
    message: 'Money is never a number. Use Money (or a decimal string at the network edge).',
  },
  {
    selector: `Identifier[name=${MONEY}] > TSTypeAnnotation > :matches(TSNumberKeyword, TSUnionType, TSArrayType):matches(TSNumberKeyword, :has(> TSNumberKeyword))`,
    message: 'Money is never a number. Use Money (or a decimal string at the network edge).',
  },
  {
    selector: `:matches(CallExpression[callee.name="Number"], UnaryExpression[operator="+"]) > :matches(Identifier[name=${MONEY}], MemberExpression[property.name=${MONEY}])`,
    message: 'Turning money into a number loses cents. Keep it a Money.',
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
    selector: `Property[key.name=${PHYSICAL}], Property[key.name="textAlign"][value.value=/^(left|right)$/]`,
    message: 'Use Start/End (marginStart, paddingEnd, start, end) so that Arabic mirrors.',
  },
];

/** What a screen would change for the whole phone or app. It asks for it through a port instead. */
const PLATFORM_WIDE = ['Appearance', 'AppState', 'I18nManager', 'NativeModules', 'Settings'];

/** Words that a person reads come from the locale files, also when they are given to a component. */
const WORDS_IN_PROPS =
  '/^(accessibilityHint|accessibilityLabel|error|footer|label|message|placeholder|retryLabel|title)$/';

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
    files: ['src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', { noStrings: true, ignoreProps: true }],
      'no-restricted-syntax': [
        'error',
        ...moneyRules,
        ...layoutRules,
        {
          selector: `JSXAttribute[name.name=${WORDS_IN_PROPS}] > Literal, JSXAttribute[name.name=${WORDS_IN_PROPS}] > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
          message: 'Words on screen come from the locale files: t(...).',
        },
        {
          selector: `:matches(JSXElement, JSXAttribute[name.name=${WORDS_IN_PROPS}]) > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression) > :matches(Literal[raw=/^['"]/], TemplateLiteral)`,
          message: 'Words on screen come from the locale files: t(...).',
        },
      ],
    },
  },
  {
    files: ['src/design-system/**/*.{ts,tsx}', 'src/features/*/presentation/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: PLATFORM_WIDE,
              message: 'A screen does not change the platform. Ask for it through a port.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/networking/**/*.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    // The one place that writes to the console, and only a development build uses it.
    files: ['src/bootstrap/write-to-console.ts'],
    rules: { 'no-console': 'off' },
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
    // Maestro runs these in an engine of its own. It has the first three, and a flow gives the rest.
    files: ['.maestro/helpers/*.js'],
    languageOptions: {
      globals: Object.fromEntries(
        [
          ...['http', 'json', 'output'],
          ...['CODE', 'COUNT', 'HAS', 'IS_ONLINE', 'KIND', 'METHOD', 'NOTE', 'OUTCOME'],
        ].map((name) => [name, 'readonly']),
      ),
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: globals.node, sourceType: 'module' },
    rules: { 'no-console': 'off' },
  },
);
