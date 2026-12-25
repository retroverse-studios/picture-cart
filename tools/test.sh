#!/bin/sh
# Every check, side by side. Prints the failures, and stops with an error if there are any.
mkdir -p build; rm -f build/test-*.log
run() { name=$1; shift; "$@" > "build/test-$name.log" 2>&1 || touch "build/test-$name.failed"; }
rm -f build/test-*.failed
for t in cart show convert four music type kit pal menu long occasion album page-core; do run $t node --test "test/${t%-core}.test.mjs" & done
for n in 1 2; do run styles-$n env PART=$n node --test test/styles.test.mjs & done
for n in 1 2 3; do run move-$n env PART=$n node --test test/move.test.mjs & done
for n in 1 2 3 4 5 6; do run tune-$n env PART=$n node --test test/tune.test.mjs & done
run page node tools/test-page.mjs &
run play node tools/test-play.mjs &
run dress node tools/test-occasion.mjs &
run music-page node tools/test-music.mjs &
wait
for t in cart show convert styles-1 styles-2 four music type kit pal move-1 move-2 move-3 menu long occasion album tune-1 tune-2 tune-3 tune-4 tune-5 tune-6 page-core page play dress music-page; do
  if [ -e "build/test-$t.failed" ]; then echo "FAILED: $t"; cat "build/test-$t.log"; bad=1; else echo "passed: $t"; fi
done
[ -z "$bad" ]
