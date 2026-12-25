// The architecture as a check that fails the build. See docs/adr/001.
// src/app -> src/bootstrap -> feature index -> presentation -> service -> domain
// data implements the ports that service owns.
const FEATURE = '^src/features/([^/]+)/';
const UI = '(^|node_modules/)(react|react-native|expo[^/]*|@expo|react-native-[^/]+)(/|$)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'domain-is-pure',
      comment: 'Domain holds rules only: its own files and src/core.',
      severity: 'error',
      from: { path: `${FEATURE}domain/` },
      to: { pathNot: '^src/(features/$1/domain|core)/' },
    },
    {
      name: 'service-has-no-framework',
      comment: 'Use cases reach the outside only through ports they own.',
      severity: 'error',
      from: { path: `${FEATURE}service/` },
      to: { pathNot: '^src/(features/$1/(service|domain)|core)/' },
    },
    {
      name: 'presentation-not-to-data',
      severity: 'error',
      from: { path: `${FEATURE}presentation/` },
      to: {
        path: '^(src/(features/[^/]+/data|database)|packages/networking|modules)/|expo-sqlite|expo-secure-store',
      },
    },
    {
      name: 'data-has-no-ui',
      severity: 'error',
      from: { path: `${FEATURE}data/` },
      to: {
        path: '^src/(features/[^/]+/presentation|design-system)/|node_modules/(react|expo-router)/',
      },
    },
    {
      name: 'features-are-independent',
      comment: 'A feature never imports another one. Wire them in src/bootstrap.',
      severity: 'error',
      from: { path: FEATURE },
      to: { path: '^src/features/', pathNot: '^src/features/$1/' },
    },
    {
      name: 'one-public-entry-point',
      comment: 'From outside, import a feature only through its index.ts.',
      severity: 'error',
      from: { pathNot: '^src/features/' },
      to: { path: '^src/features/[^/]+/', pathNot: '^src/features/[^/]+/index\\.ts$' },
    },
    {
      name: 'nothing-knows-the-shell',
      comment: 'src/bootstrap puts the app together, and only the routes in src/app use it.',
      severity: 'error',
      from: { pathNot: '^src/(bootstrap|app)/' },
      to: { path: '^src/(bootstrap|app)/' },
    },
    {
      name: 'shared-knows-no-feature',
      severity: 'error',
      from: { path: '^(src/(core|design-system|i18n|api|database)|packages|modules)/' },
      to: { path: '^src/features/' },
    },
    {
      name: 'design-system-knows-only-core',
      severity: 'error',
      from: { path: '^src/design-system/' },
      to: { path: '^(src|modules|packages)/', pathNot: '^src/(design-system|core)/' },
    },
    {
      name: 'core-imports-nothing',
      comment: 'Core is plain TypeScript: no framework, no library, no other folder.',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { pathNot: '^src/core/' },
    },
    {
      name: 'no-test-helpers-in-the-app',
      severity: 'error',
      from: { pathNot: '/(fake|test)-[^/]+$' },
      to: { path: '^(src|packages)/.*/(fake|test)-[^/]+$' },
    },
    {
      name: 'networking-stands-alone',
      severity: 'error',
      from: { path: '^packages/networking/', pathNot: '\\.test\\.' },
      to: { path: `^src/|${UI}` },
    },
    { name: 'not-resolvable', severity: 'error', from: {}, to: { couldNotResolve: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.test\\.tsx?$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'react-native', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
