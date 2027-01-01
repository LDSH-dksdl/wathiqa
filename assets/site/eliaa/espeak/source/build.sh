#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="${1:-$here/output}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
src="$work/espeak-source"
native="$work/espeak-native"
cross="$work/espeak-wasm"
mkdir -p "$out" "$src"
sha256sum "$here/espeak-ng-724808c.tar.gz" > "$out/source-archive.sha256"
tar -xzf "$here/espeak-ng-724808c.tar.gz" --strip-components=1 -C "$src"
# Explicitly disable the unnecessary Sonic dependency instead of fetching it.
python - "$src/cmake/deps.cmake" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
old='if (SONIC_LIB AND SONIC_INC)'
assert s.count(old)==1
p.write_text(s.replace(old,'if (DEFINED USE_LIBSONIC AND NOT USE_LIBSONIC)\n  set(HAVE_LIBSONIC OFF)\nelseif (SONIC_LIB AND SONIC_INC)',1))
PY
flags=(-DBUILD_SHARED_LIBS=OFF -DENABLE_TESTS=OFF -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF -DUSE_ASYNC=OFF -DUSE_SPEECHPLAYER=OFF -DCMAKE_BUILD_TYPE=Release)
cmake -S "$src" -B "$native" "${flags[@]}"
cmake --build "$native" --target data -j 4
# Emscripten libc declares wide-character predicates in wchar.h too.
# Load its declarations before the upstream compatibility macros rename them.
python - "$src/src/include/compat/wctype.h" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
old='#include <ucd/ucd.h>'
assert s.count(old)==1
p.write_text(s.replace(old,'#include <wchar.h>\n'+old,1))
PY
emcmake cmake -S "$src" -B "$cross" "${flags[@]}" -DCOMPILE_INTONATIONS=OFF
cmake --build "$cross" --target espeak-ng -j 4
test -s "$native/espeak-ng-data/ar_dict"
cp "$src/COPYING" "$out/LICENSE"
emcc "$cross/src/libespeak-ng/libespeak-ng.a" "$cross/src/ucd-tools/libucd.a" --no-entry -O2 \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node \
  -sALLOW_MEMORY_GROWTH=1 -sFORCE_FILESYSTEM=1 \
  -sEXPORTED_FUNCTIONS='["_espeak_Initialize","_espeak_SetVoiceByName","_espeak_TextToPhonemesWithTerminator","_malloc","_free"]' \
  -sEXPORTED_RUNTIME_METHODS='["cwrap","lengthBytesUTF8","stringToUTF8","getValue","setValue"]' \
  --preload-file "$native/espeak-ng-data@/espeak-ng-data" \
  -o "$out/espeak-ng.mjs"
cp "$here/wrapper.mjs" "$out/espeak.mjs"
emcc --version > "$out/emscripten-version.txt"
(cd "$out" && sha256sum espeak-ng.mjs espeak-ng.wasm espeak-ng.data espeak.mjs LICENSE > SHA256SUMS)

