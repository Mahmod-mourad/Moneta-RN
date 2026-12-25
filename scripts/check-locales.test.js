/**
 * @jest-environment node
 */
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SCRIPT = path.join(__dirname, 'check-locales.mjs');
const made = [];

afterAll(() => {
  made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
});

const PLURAL_AR = {
  n_zero: 'لا شيء',
  n_one: 'واحد',
  n_two: 'اثنان',
  n_few: '{{count}} قليل',
  n_many: '{{count}} كثير',
  n_other: '{{count}} آخر',
};

function run({ en, ar, code }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'locales-'));
  made.push(root);
  fs.mkdirSync(path.join(root, 'locales'));
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, 'locales/en.json'), JSON.stringify(en));
  fs.writeFileSync(path.join(root, 'locales/ar.json'), JSON.stringify(ar));
  fs.writeFileSync(path.join(root, 'src/screen.tsx'), code);
  const result = spawnSync(
    process.execPath,
    [SCRIPT, path.join(root, 'locales'), path.join(root, 'src')],
    { encoding: 'utf8' },
  );
  return { status: result.status, output: result.stdout + result.stderr };
}

const good = {
  en: { a: { title: 'Hello {{name}}' }, n_one: '{{count}} thing', n_other: '{{count}} things' },
  ar: { a: { title: 'أهلا {{name}}' }, ...PLURAL_AR },
  code: "t('a.title', { name }); t('n', { count });",
};

it('accepts matching files whose keys are all used', () => {
  expect(run(good)).toMatchObject({ status: 0 });
});

it.each([
  ['a key one language does not have', { ar: { ...PLURAL_AR } }, 'missing key: ar a.title'],
  [
    'a key the code asks for that no file has',
    { code: `${good.code} t('a.nope');` },
    'missing key: src asks for a.nope',
  ],
  ['a key nothing uses', { code: "t('n', { count });" }, 'unused key: a.title'],
  [
    'a missing Arabic plural form',
    { ar: { a: good.ar.a, ...PLURAL_AR, n_few: undefined } },
    'missing plural form: ar n_few',
  ],
  [
    'another placeholder',
    { ar: { a: { title: 'أهلا {{who}}' }, ...PLURAL_AR } },
    'different placeholders: a.title',
  ],
  [
    'a key built from parts, which could not be checked',
    { code: `${good.code} t(\`a.\${part}\`);` },
    'built key',
  ],
])('fails on %s', (_name, change, message) => {
  const result = run({ ...good, ...change });
  expect(result.output).toContain(message);
  expect(result.status).toBe(1);
});
