// Iron Harbor - the functions the web page can call. JavaScript draws the game; the rules below run in C++.
// Numbers are passed through "io", a small piece of memory that both sides can see.
#include "gunplay.hpp"
#include "light.hpp"
#include "pathfinding.hpp"

#define EXPORT(name) extern "C" __attribute__((export_name(#name)))

static World world;
static PathFinder paths(world);
static LightBaker baker(world);
static Random rng;
static float io[1024];

static Vec3 readVec(int i) { return {io[i], io[i + 1], io[i + 2]}; }
static void writeVec(int i, Vec3 v) { io[i] = v.x; io[i + 1] = v.y; io[i + 2] = v.z; }

// The page calls this once, before anything else, so the objects above are set up one time only.
// (Without it, the linker sets them up again before every call, and the world would be empty each time.)
#ifdef __wasm__
extern "C" void __wasm_call_ctors();
EXPORT(start) void start() { __wasm_call_ctors(); }
#endif

EXPORT(io) float* ioPointer() { return io; }
EXPORT(boxes) float* boxPointer() { return &world.boxes[0].x0; }
EXPORT(maxBoxes) int maxBoxes() { return World::MAX_BOXES; }
EXPORT(setBoxes) void setBoxes(int n) { world.count = n; world.rebuild(); }
EXPORT(seed) void setSeed(unsigned s) { rng.state = s ? s : 1; }

// io: 0-3 distance and direction of the surface. Returns the box number, -1 for the ground, -2 for nothing.
EXPORT(ray) int ray(float ox, float oy, float oz, float dx, float dy, float dz, float most, int skipGround) {
    RayHit h = world.ray({ox, oy, oz}, {dx, dy, dz}, most, skipGround);
    if (!h.hit) return -2;
    io[0] = h.t; io[1] = h.nx; io[2] = h.ny; io[3] = h.nz;
    return h.box;
}

// io: 0-2 place, 3-5 speed, 6 on the ground, 7 landing, 8 jumped
EXPORT(movePlayer) void movePlayer(float dirX, float dirZ, float speed, float topSpeed, int jump, int crouch, float gateSide, float gateZ, float dt) {
    PlayerBody p; p.pos = readVec(0); p.vel = readVec(3); p.ground = io[6] > 0;
    Mover(world).update(p, {dirX, dirZ, speed, topSpeed, jump != 0, crouch != 0, gateSide, gateZ}, dt);
    writeVec(0, p.pos); writeVec(3, p.vel); io[6] = p.ground; io[7] = p.landing; io[8] = p.jumped;
}

// io: 0-2 place, 3 falling speed
EXPORT(moveBody) void moveBody(float vx, float vz, int careful, float dt) {
    Vec3 p = readVec(0); Mover(world).walkBody(p, io[3], vx, vz, careful, dt); writeVec(0, p);
}

EXPORT(spray) void spray(int gun, int shot) { SprayStep s = sprayStep(gun, shot); io[0] = s.up; io[1] = s.side; }
EXPORT(inaccuracy) float inaccuracyOf(float speedShare, int crouched, int ground, int precise, int phone, float landed) { return inaccuracy(speedShare, crouched, ground, precise, phone, landed); }

// io: 0-2 forward, 3-5 right, 6-8 up. The bullet's direction goes to 10-12.
EXPORT(scatter) void scatterBullet(float spread, int pellet) { writeVec(10, scatter(readVec(0), readVec(3), readVec(6), spread, pellet, rng)); }

// io: 0-3 as "ray" left them. Answer: 0 exit, 1 next thing it reaches, 2 share of the damage that is left.
EXPORT(pierce) int pierceBox(int box, float t, float ox, float oy, float oz, float dx, float dy, float dz, int material, float power) {
    RayHit h; h.hit = true; h.box = box; h.t = t;
    Pierce p = pierce(world, h, {ox, oy, oz}, {dx, dy, dz}, material, power);
    io[0] = p.exit; io[1] = p.next; io[2] = p.keeps; return p.through;
}

// io: 100.. the 16 joints of a body. Returns the part that was hit; io 0 is the distance.
EXPORT(rayBody) int rayBodyParts(float ox, float oy, float oz, float dx, float dy, float dz, float scale, float most) {
    Vec3 j[JOINTS]; for (int i = 0; i < JOINTS; i++) j[i] = readVec(100 + i * 3);
    BodyHit h = rayBody({ox, oy, oz}, {dx, dy, dz}, j, scale, most); io[0] = h.t; return h.part;
}

EXPORT(buildPaths) void buildPaths(float x, float y, float z) { paths.build({x, y, z}); }
EXPORT(isOpen) int isOpen(float x, float y, float z) { return paths.isOpen({x, y, z}); }
EXPORT(nearestOpen) int nearestOpen(float x, float y, float z) { int n = paths.nearest({x, y, z}); if (n < 0) return 0; writeVec(0, paths.position(n)); return 1; }
EXPORT(findPath) int findPath(float ax, float ay, float az, float bx, float by, float bz) {
    int n = paths.find({ax, ay, az}, {bx, by, bz}); for (int i = 0; i < n; i++) writeVec(i * 3, paths.path[i]); return n;
}

EXPORT(boxColors) float* boxColors() { return &baker.colors[0].r; }
EXPORT(lightSlice) float* lightSlice() { return baker.slice; }
// io: 0-2 direction to the sun, 3-5 colour of the ground
EXPORT(bakeLight) void bakeLight(int size, int floors, float step, float stepY, float originX, float originY, int k) {
    baker.bakeSlice({size, floors, step, stepY, originX, originY, readVec(0), {io[3], io[4], io[5]}}, k);
}

// The web build has no standard library, so these two are written here.
#ifdef __wasm__
extern "C" void* memset(void* p, int v, unsigned long n) { auto* b = (unsigned char*)p; while (n--) *b++ = (unsigned char)v; return p; }
extern "C" void* memcpy(void* to, const void* from, unsigned long n) { auto* a = (unsigned char*)to; auto* b = (const unsigned char*)from; while (n--) *a++ = *b++; return to; }
#endif
