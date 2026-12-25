#!/usr/bin/env bash
# Proves that the checks can fail: writes files that break each rule on purpose, runs the
# checks on them, and lists every rule that stayed silent. Removes its files on exit.
# Run it after any change to eslint.config.mjs, .dependency-cruiser.cjs or check-size.sh.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2

A=src/features/probe-a
B=src/features/probe-b
CORE=src/core/probe
OUT=src/bootstrap/probe
NET=packages/networking/probe
for d in "$A" "$B" "$CORE" "$OUT" "$NET"; do
  [ -e "$d" ] && { echo "$d already exists, not touching it" >&2; exit 2; }
done
made_packages=0
[ -d packages ] || made_packages=1
log=$(mktemp)
cleanup() {
  rm -rf "$A" "$B" "$CORE" "$OUT" "$NET" "$log"
  [ "$made_packages" -eq 1 ] && rmdir packages/networking packages 2>/dev/null
  return 0
}
trap cleanup EXIT

mkdir -p "$A"/{domain,service,data,presentation} "$B"/domain "$CORE" "$OUT" "$NET"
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

cat >"$A/presentation/Bad.tsx" <<'TSX'
import { StyleSheet, View } from 'react-native';
export interface Row { amount: number }
export const cents = parseFloat('1.10');
export const load = () => fetch('/me');
export function pay(fee: number) { console.log(fee); return load(); }
export const Bad = () => <View style={styles.box} />;
export const Inline = () => <View style={{ flex: 1 }} />;
const styles = StyleSheet.create({ box: { marginLeft: 4, backgroundColor: '#fff' } });
TSX
{ echo "export function long(): void {"; for _ in $(seq 45); do echo "  void 0;"; done; echo "}"; } >"$A/domain/long.ts"
for i in $(seq 260); do echo "export const v$i = $i;"; done >"$A/domain/file.ts"
for i in $(seq 260); do echo "let v$i = $i"; done >"$A/data/Big.swift"
cp "$A/data/Big.swift" "$A/data/Big.kt"

# The locale check reads folders it is given: one key per kind of mistake.
mkdir -p "$OUT/locales" "$OUT/words"
echo '{"a":"x {{n}}","only":"x","stale":"x","p_one":"x","p_other":"x"}' >"$OUT/locales/en.json"
echo '{"a":"x {{m}}","stale":"x","p_other":"x"}' >"$OUT/locales/ar.json"
echo "t('a'); t('only'); t('p'); t('ghost'); t(\`p.\${x}\`);" >"$OUT/words/screen.tsx"

dirs=(src)
[ -d packages ] && dirs+=(packages)
{
  pnpm exec depcruise --config .dependency-cruiser.cjs "${dirs[@]}"
  pnpm exec eslint "$A"
  CHANGED_FILES="$A/data/Big.swift $A/data/Big.kt" bash scripts/check-size.sh
  node scripts/check-locales.mjs "$OUT/locales" "$OUT/words"
} >"$log" 2>&1

missed=0
expect() {
  if grep -qF -- "$1" "$log"; then echo "ok      $1"; else echo "SILENT  $1"; missed=1; fi
}
for rule in no-circular domain-is-pure service-has-no-framework presentation-not-to-data \
  data-has-no-ui features-are-independent one-public-entry-point shared-knows-no-feature \
  core-is-plain-typescript networking-stands-alone not-resolvable \
  "Money is never a number" "parseFloat loses cents" "Use Start/End" "Use the API client" \
  no-console react-native/no-inline-styles react-native/no-color-literals \
  max-lines-per-function "File has too many lines" "Big.swift" "Big.kt" "probe-a/presentation/native.ts" \
  "missing key: ar only" "missing key: src asks for ghost" "unused key: stale" \
  "missing plural form: ar p_few" "different placeholders: a" "built key in"; do
  expect "$rule"
done
[ "$missed" -eq 0 ] && echo "Every rule can fail." || { echo "A silent rule protects nothing. Fix it."; exit 1; }
