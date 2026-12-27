#!/bin/sh
# Builds the C++ core for the web page, after its checks have passed.  Usage: sh build.sh path/to/zig
cd "$(dirname "$0")" || exit 1
g++ -std=c++17 -O2 -Wall -Wextra tests.cpp -o tests.exe -static && ./tests.exe || exit 1
rm -f tests.exe
"${1:-zig}" c++ --target=wasm32-freestanding -std=c++17 -O3 -fno-exceptions -fno-rtti -nostdlib -Wall -Wl,--no-entry -Wl,--strip-all -o core.wasm exports.cpp && node check.mjs && ls -l core.wasm
