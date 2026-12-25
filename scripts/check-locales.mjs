/**
 * Fails when the texts and the code disagree: a key a language lacks, a key the code asks for that
 * no file has, a key nothing uses, a plural form a language needs and does not have, a text with
 * nothing in it, or different placeholders. The languages are compared with each other, and so
 * are the plural forms of one text.
 *
 *   node scripts/check-locales.mjs [locales-folder] [source-folder]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [localesDir = 'src/locales', sourceDir = 'src'] = process.argv.slice(2);

const CATEGORY = /_(zero|one|two|few|many|other)$/;
const SOURCE = /\.(ts|tsx|js)$/;
const NOT_APP_CODE = /(\.test\.[a-z]+|\.d\.ts)$|(^|\/)(test|fake)-[^/]+\.ts$/;

function flatten(object, prefix = '') {
  return Object.entries(object).flatMap(([key, value]) =>
    typeof value === 'object'
      ? flatten(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(value)]],
  );
}

function readLocales(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({
      language: basename(file, '.json'),
      texts: new Map(flatten(JSON.parse(readFileSync(join(dir, file), 'utf8')))),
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

const placeholders = (text) =>
  [...new Set([...text.matchAll(/\{\{\s*([^},\s]+)/g)].map((match) => match[1]))].sort();

/** The forms for exactly none, one and two can say the number in words. */
const COUNT_IN_WORDS = /_(zero|one|two)$/;

/** Every text of a key has to have the same placeholders, in each language and plural form. */
function comparePlaceholders(locales, key, pluralBases) {
  const texts = locales.flatMap(({ language, texts: all }) =>
    [...all]
      .filter(([name]) => baseOf(name, pluralBases) === key)
      .map(([name, value]) => ({ language, name, names: placeholders(value) })),
  );
  const expected = [...new Set(texts.flatMap(({ names }) => names))];
  return texts.flatMap(({ language, name, names }) =>
    expected
      .filter((one) => !names.includes(one))
      .filter((one) => !(one === 'count' && COUNT_IN_WORDS.test(name)))
      .map((one) => `missing placeholder: ${language} ${name} has no {{${one}}}`),
  );
}

function compareKey({ language, texts }, key, pluralBases) {
  if (!pluralBases.has(key)) return texts.has(key) ? [] : [`missing key: ${language} ${key}`];
  return new Intl.PluralRules(language)
    .resolvedOptions()
    .pluralCategories.filter((category) => !texts.has(`${key}_${category}`))
    .map((category) => `missing plural form: ${language} ${key}_${category}`);
}

function compareLocales(locales, keys, pluralBases) {
  const empty = locales.flatMap(({ language, texts }) =>
    [...texts]
      .filter(([, value]) => value.trim() === '')
      .map(([name]) => `empty text: ${language} ${name}`),
  );
  const different = keys.flatMap((key) => {
    const missing = locales.flatMap((locale) => compareKey(locale, key, pluralBases));
    return missing.length > 0 ? missing : comparePlaceholders(locales, key, pluralBases);
  });
  return [...empty, ...different];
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

const locales = readLocales(localesDir);
// What the phone shows itself, such as the reason for Face ID. No code asks for those keys.
const systemDir = join(localesDir, 'system');
const system = existsSync(systemDir) ? readLocales(systemDir) : [];
const systemKeys = [...new Set(system.flatMap(({ texts }) => [...texts.keys()]))];
const allKeys = locales.flatMap(({ texts }) => [...texts.keys()]);
const pluralBases = new Set(
  allKeys.filter((key) => key.endsWith('_other')).map((key) => key.replace(CATEGORY, '')),
);
const keys = [...new Set(allKeys.map((key) => baseOf(key, pluralBases)))];
const problems = [
  ...compareLocales(locales, keys, pluralBases),
  ...compareLocales(system, systemKeys, new Set()),
  ...compareCode(readSources(sourceDir), keys),
];

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`locales: ${keys.length} keys agree in ${locales.length} languages and are all used`);
