#!/bin/sh
# Every check, side by side. Prints the failures, and stops with an error if there are any.
mkdir -p build; rm -f build/test-*.log
run() { name=$1; shift; "$@" > "build/test-$name.log" 2>&1 || touch "build/test-$name.failed"; }
rm -f build/test-*.failed
for t in cart show convert type kit pal move menu long occasion page-core; do run $t node --test "test/${t%-core}.test.mjs" & done
run page node tools/test-page.mjs &
run play node tools/test-play.mjs &
run dress node tools/test-occasion.mjs &
wait
for t in cart show convert type kit pal move menu long occasion page-core page play dress; do
  if [ -e "build/test-$t.failed" ]; then echo "FAILED: $t"; cat "build/test-$t.log"; bad=1; else echo "passed: $t"; fi
done
[ -z "$bad" ]
