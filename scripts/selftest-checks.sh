#!/usr/bin/env bash
# Proves that the checks can fail: writes files that break each rule of this project on purpose,
# runs the checks on them, and lists every rule that stayed silent. Removes its files on exit.
# The rules that come with the presets (typescript-eslint, React) are not probed one by one.
# Rules that share one message are probed one line each: `expect_at` looks for the line.
# Run it after any change to eslint.config.mjs, .dependency-cruiser.cjs or check-size.sh.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2

A=src/features/probe-a
B=src/features/probe-b
CORE=src/core/probe
OUT=src/bootstrap/probe
NET=packages/networking/probe
DS=src/design-system/probe
for d in "$A" "$B" "$CORE" "$OUT" "$NET" "$DS"; do
  [ -e "$d" ] && { echo "$d already exists, not touching it" >&2; exit 2; }
done
made_packages=0
[ -d packages ] || made_packages=1
log=$(mktemp)
cleanup() {
  rm -rf "$A" "$B" "$CORE" "$OUT" "$NET" "$DS" "$log" "$log".*
  [ "$made_packages" -eq 1 ] && rmdir packages/networking packages 2>/dev/null
  return 0
}
trap cleanup EXIT

mkdir -p "$A"/{domain,service,data,presentation} "$B"/domain "$CORE" "$OUT" "$NET" "$DS"
echo "export const b = 1;" >"$B/domain/b.ts"
echo "export { b } from './domain/b';" >"$B/index.ts"
echo "import { View } from 'react-native'; export const v = View;" >"$A/domain/framework.ts"
echo "import { d } from '../data/d'; export const s = d;" >"$A/service/skips.ts"
echo "import { Text } from 'react-native'; export const d = 1; export const t = Text; import { p } from '../presentation/p'; export const q = p;" >"$A/data/d.ts"
echo "export const p = 1;" >"$A/presentation/p.ts"
echo "import { d } from '../data/d'; export const x = d;" >"$A/presentation/data.ts"
echo "import { isDeviceLockSet } from '@modules/moneta-device'; export const lock = isDeviceLockSet;" >"$A/presentation/native.ts"
echo "import { b } from '@/features/probe-b'; export const y = b;" >"$A/presentation/cross.ts"
echo "import { b } from '@/features/probe-b/domain/b'; export const z = b;" >"$OUT/deep.ts"
echo "import { b } from '@/features/probe-b'; import { View } from 'react-native'; export const c = [b, View];" >"$CORE/knows.ts"
echo "import { v } from '../../../src/features/probe-a/domain/framework'; export const n = v;" >"$NET/n.ts"
echo "import { two } from './two'; export const one = (): number => two();" >"$CORE/one.ts"
echo "import { one } from './one'; export const two = (): number => one();" >"$CORE/two.ts"
echo "import { nope } from './does-not-exist'; export const no = nope;" >"$CORE/missing.ts"
echo "import { z } from '@/bootstrap/probe/deep'; export const up = z;" >"$A/service/shell.ts"
echo "import { b } from '@/features/probe-b'; export const w = b;" >"$DS/feature.ts"
echo "import { useLanguage } from '@/i18n/use-language'; export const l = useLanguage;" >"$DS/words.ts"
echo "export const fake = 1;" >"$A/service/fake-store.ts"
echo "import { fake } from './fake-store'; export const f = fake;" >"$A/service/uses-fake.ts"
echo "import { I18nManager } from 'react-native'; export const rtl = I18nManager;" >"$A/presentation/platform.ts"

cat >"$A/presentation/Bad.tsx" <<'TSX'
import { StyleSheet, View } from 'react-native';
export const load = () => fetch('/me');
export function pay() { console.log(1); return load(); }
export const Bad = () => <View style={styles.box} />;
export const Inline = () => <View style={{ flex: 1 }} />;
const styles = StyleSheet.create({ box: { marginLeft: 4, backgroundColor: '#fff' } });
TSX
cat >"$A/domain/money.ts" <<'TS'
export interface Row { amount: number }
export interface Account { openingBalance: number }
export const pay = (fee: number) => fee;
export const cents = parseFloat('1.10');
export const more = Number.parseFloat('1.10');
export const rounded = (total: string) => Number(total);
export const plus = (row: { price: string }) => +row.price;
export interface Maybe { balance: number | null }
export interface Many { amounts: number[] }
export const later = (fee: number | undefined) => fee;
TS
# One line for each part of a pattern, so that a part that is cut out leaves its line silent.
money_names=(amount balance total fee price rate spent amountDue \
  paidAmount openBalance runningTotal lateFee unitPrice totalSpent paidAmounts)
for name in "${money_names[@]}"; do echo "export interface I_$name { $name: number }"; done >"$A/domain/names.ts"
sides=(marginLeft marginRight paddingLeft paddingRight left right borderLeftWidth borderRightWidth \
  borderLeftColor borderRightColor borderTopLeftRadius borderTopRightRadius borderBottomLeftRadius \
  borderBottomRightRadius)
{ for name in "${sides[@]}"; do echo "export const s_$name = { $name: 1 };"; done
  echo "export const l = { textAlign: 'left' };"
  echo "export const r = { textAlign: 'right' };"; } >"$A/domain/sides.ts"
platform=(Appearance AppState I18nManager NativeModules Settings)
for name in "${platform[@]}"; do echo "export { $name } from 'react-native';"; done >"$A/presentation/wide.ts"
said=(accessibilityHint accessibilityLabel error footer label message placeholder retryLabel title)
for name in "${said[@]}"; do echo "export const P_$name = () => <X $name=\"Hello\" />;"; done >"$A/presentation/Said.tsx"
cat >"$A/presentation/Words.tsx" <<'TSX'
import { Text } from 'react-native';
export const A = () => <Text>Hello</Text>;
export const B = () => <Text accessibilityLabel="Hello" />;
export const C = () => <Text accessibilityLabel={'Hello'} />;
export const D = ({ on }: { on: boolean }) => <Text accessibilityLabel={on ? 'Yes' : 'No'} />;
export const E = ({ on }: { on: boolean }) => <Text>{on ? 'Sent' : 'Not sent'}</Text>;
TSX
cat >"$A/presentation/Hooks.tsx" <<'TSX'
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
export function Hooks({ on, id }: { on: boolean; id: string }) {
  if (on) useState(0);
  useEffect(() => { document.title = id; }, []);
  return <View />;
}
const styles = StyleSheet.create({ never: { flex: 1 } });
TSX
{ echo "export const five = (a: string, b: string, c: string, d: string, e: string) => a + b + c + d + e;"
  echo "export const quiet = () => { try { JSON.parse('') } catch {} };"
  echo "const unused = 1;"
  echo "export const maze = (n: number) => { $(for i in $(seq 11); do printf 'if (n === %s) return %s; ' "$i" "$i"; done) return 0; };"
} >"$A/domain/shape.ts"
{ echo "export function long(): void {"; for _ in $(seq 45); do echo "  void 0;"; done; echo "}"; } >"$A/domain/long.ts"
for i in $(seq 260); do echo "export const v$i = $i;"; done >"$A/domain/file.ts"
for i in $(seq 260); do echo "let v$i = $i"; done >"$A/data/Big.swift"
cp "$A/data/Big.swift" "$A/data/Big.kt"

# The locale check reads folders it is given: one key per kind of mistake.
mkdir -p "$OUT/locales" "$OUT/words"
echo '{"a":"x {{n}}","only":"x","stale":"x","blank":"x","p_one":"x","p_other":"x"}' >"$OUT/locales/en.json"
echo '{"a":"x {{m}}","stale":"x","blank":"","p_other":"x"}' >"$OUT/locales/ar.json"
echo "t('a'); t('only'); t('p'); t('blank'); t('ghost'); t(\`p.\${x}\`);" >"$OUT/words/screen.tsx"

dirs=(src)
[ -d packages ] && dirs+=(packages)
# One line for each problem: path:line: message [rule]
one_line_each='let text = ""; process.stdin.on("data", (part) => (text += part)).on("end", () => {
  for (const file of JSON.parse(text)) for (const m of file.messages)
    console.log(`${file.filePath}:${m.line}: ${m.message} [${m.ruleId}]`);
});'
# At the same time, each into its own file, because together they take most of a minute.
pnpm exec depcruise --config .dependency-cruiser.cjs "${dirs[@]}" >"$log.arch" 2>&1 &
pnpm exec eslint --format json "$A" 2>"$log.lint-errors" | node -e "$one_line_each" >"$log.lint" 2>&1 &
CHANGED_FILES="$A/data/Big.swift $A/data/Big.kt" bash scripts/check-size.sh >"$log.size" 2>&1 &
node scripts/check-locales.mjs "$OUT/locales" "$OUT/words" >"$log.words" 2>&1 &
wait
cat "$log".* >"$log"

missed=0
expect() {
  if grep -qF -- "$1" "$log"; then echo "ok      $1"; else echo "SILENT  $1"; missed=1; fi
}
# expect_at <file> <line> <text>: the text was reported for that line.
expect_at() {
  if grep -E "/$1:$2:" "$log" | grep -qF -- "$3"; then
    echo "ok      $1:$2 $3"
  else
    echo "SILENT  $1:$2 $3"
    missed=1
  fi
}
for rule in no-circular domain-is-pure service-has-no-framework presentation-not-to-data \
  data-has-no-ui features-are-independent one-public-entry-point nothing-knows-the-shell \
  shared-knows-no-feature design-system-knows-only-core core-imports-nothing \
  no-test-helpers-in-the-app networking-stands-alone not-resolvable \
  "Use the API client" no-console react-native/no-inline-styles react-native/no-color-literals \
  "A screen does not change the platform" max-lines-per-function "File has too many lines" \
  "Big.swift" "Big.kt" "probe-a/presentation/native.ts" "missing key: ar only" \
  "missing key: src asks for ghost" "unused key: stale" "missing plural form: ar p_few" \
  "missing placeholder: ar a has no {{n}}" "empty text: ar blank" "built key in"; do
  expect "$rule"
done
for line in 1 2 3 8 9 10; do expect_at money.ts "$line" "Money is never a number"; done
for line in 4 5; do expect_at money.ts "$line" "parseFloat loses cents"; done
for line in 6 7; do expect_at money.ts "$line" "Turning money into a number"; done
expect_at Bad.tsx 6 "Use Start/End"
expect_at Words.tsx 2 "Strings not allowed in JSX"
for line in 3 4 5 6; do expect_at Words.tsx "$line" "Words on screen come from the locale files"; done
# each <file> <how many lines> <text>
each() { for line in $(seq "$2"); do expect_at "$1" "$line" "$3"; done; }
each names.ts "${#money_names[@]}" "Money is never a number"
each sides.ts "$((${#sides[@]} + 2))" "Use Start/End"
each wide.ts "${#platform[@]}" "A screen does not change the platform"
each Said.tsx "${#said[@]}" "Words on screen come from the locale files"
expect_at Hooks.tsx 4 "react-hooks/rules-of-hooks"
expect_at Hooks.tsx 5 "react-hooks/exhaustive-deps"
expect_at Hooks.tsx 8 "react-native/no-unused-styles"
expect_at shape.ts 1 "[max-params]"
expect_at shape.ts 2 "[no-empty]"
expect_at shape.ts 3 "no-unused-vars"
expect_at shape.ts 4 "[complexity]"
[ "$missed" -eq 0 ] && echo "Every rule can fail." || { echo "A silent rule protects nothing. Fix it."; exit 1; }
