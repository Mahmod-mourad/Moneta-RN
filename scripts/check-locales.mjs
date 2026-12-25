/**
 * Fails when the texts and the code disagree: a key a language lacks, a key the code asks for that
 * no file has, a key nothing uses, a plural form a language needs and does not have, or different
 * placeholders. English and Arabic are compared with each other.
 *
 *   node scripts/check-locales.mjs [locales-folder] [source-folder]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [localesDir = 'src/locales', sourceDir = 'src'] = process.argv.slice(2);

const CATEGORY = /_(zero|one|two|few|many|other)$/;
const SOURCE = /\.(ts|tsx|js)$/;
const NOT_APP_CODE = /(\.test\.[a-z]+|\.d\.ts)$|(^|\/)(test-ports|fake-repository)\.ts$/;

function flatten(object, prefix = '') {
  return Object.entries(object).flatMap(([key, value]) =>
    typeof value === 'object'
      ? flatten(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(value)]],
  );
}

function readLocales() {
  return readdirSync(localesDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({
      language: basename(file, '.json'),
      texts: new Map(flatten(JSON.parse(readFileSync(join(localesDir, file), 'utf8')))),
    }));
}

function readSources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return readSources(path);
    const isAppCode = SOURCE.test(path) && !NOT_APP_CODE.test(path);
    return isAppCode ? [{ path, code: readFileSync(path, 'utf8') }] : [];
  });
}

/** A key with its plural endings taken off, when it has an `_other` form. */
function baseOf(key, pluralBases) {
  const base = key.replace(CATEGORY, '');
  return pluralBases.has(base) ? base : key;
}

function placeholders(texts, key, pluralBases) {
  const names = [...texts]
    .filter(([name]) => baseOf(name, pluralBases) === key)
    .flatMap(([, value]) => [...value.matchAll(/\{\{\s*([^},\s]+)/g)].map((match) => match[1]));
  return [...new Set(names)].sort().join(', ');
}

function compareKey({ language, texts }, key, pluralBases) {
  if (!pluralBases.has(key)) return texts.has(key) ? [] : [`missing key: ${language} ${key}`];
  return new Intl.PluralRules(language)
    .resolvedOptions()
    .pluralCategories.filter((category) => !texts.has(`${key}_${category}`))
    .map((category) => `missing plural form: ${language} ${key}_${category}`);
}

function compareLocales(locales, keys, pluralBases) {
  return keys.flatMap((key) => {
    const missing = locales.flatMap((locale) => compareKey(locale, key, pluralBases));
    if (missing.length > 0) return missing;
    const used = new Set(locales.map(({ texts }) => placeholders(texts, key, pluralBases)));
    return used.size > 1 ? [`different placeholders: ${key}`] : [];
  });
}

function compareCode(sources, keys) {
  const code = sources.map((source) => source.code).join('\n');
  const literals = new Set([...code.matchAll(/['"`]([\w.]+)['"`]/g)].map((match) => match[1]));
  const asked = [...code.matchAll(/\bt\(\s*['"`]([\w.]+)['"`]/g)].map((match) => match[1]);
  const known = new Set(keys);
  return [
    ...keys.filter((key) => !literals.has(key)).map((key) => `unused key: ${key}`),
    ...asked.filter((key) => !known.has(key)).map((key) => `missing key: src asks for ${key}`),
    ...sources
      .filter((source) => /\bt\(\s*`[^`]*\$\{/.test(source.code))
      .map((source) => `built key in ${source.path}: write every key out, so it can be checked`),
  ];
}

const locales = readLocales();
const allKeys = locales.flatMap(({ texts }) => [...texts.keys()]);
const pluralBases = new Set(
  allKeys.filter((key) => key.endsWith('_other')).map((key) => key.replace(CATEGORY, '')),
);
const keys = [...new Set(allKeys.map((key) => baseOf(key, pluralBases)))];
const problems = [
  ...compareLocales(locales, keys, pluralBases),
  ...compareCode(readSources(sourceDir), keys),
];

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`locales: ${keys.length} keys agree in ${locales.length} languages and are all used`);
