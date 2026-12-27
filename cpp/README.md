# Iron Harbor: the C++ core

The rules of the game are written in C++17 and run in the browser as WebAssembly (`core.wasm`).
JavaScript (`../js`) does the drawing, sound, menus and online play. `../js/cpp.js` connects the two.

| File | What it does |
| --- | --- |
| `vec3.hpp` | A 3D vector, small maths functions, a random number generator |
| `world.hpp` | The map as solid boxes: what does a bullet hit, what does a body bump into, where is the floor |
| `movement.hpp` | Running, stopping, jumping and stairs, 128 small steps a second, with Counter-Strike's friction and acceleration |
| `gunplay.hpp` | Spray patterns, accuracy, bullets through walls, hit boxes (head, chest, stomach, legs, arms) |
| `pathfinding.hpp` | A* path finding on a map with floors above each other, so computer soldiers use stairs and bridges |
| `light.hpp` | Sunlight that bounces off walls, calculated once when the map loads |
| `exports.cpp` | The functions that JavaScript can call |
| `tests.cpp` | Checks for all of the above |

## Run the checks

```
g++ -std=c++17 -O2 tests.cpp -o tests
./tests
```

## Change something

Easy things to try:

- `movement.hpp`: `JUMP`, `GRAVITY`, `FRICTION` at the top.
- `gunplay.hpp`: the numbers in `AK[]` are its spray, one pair for each bullet: how far up, how far to the side.

Then build again. This needs [Zig](https://ziglang.org/download/), which contains a C++ compiler that can build for the web:

```
sh build.sh path/to/zig
```
