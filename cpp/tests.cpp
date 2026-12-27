// Iron Harbor - checks for the C++ core.  Run:  g++ -std=c++17 -O2 tests.cpp -o tests && ./tests
#include <cmath>
#include <cstdio>
#include <initializer_list>
#include "gunplay.hpp"
#include "pathfinding.hpp"

static int failed = 0, passed = 0;
static void check(bool ok, const char* what) { if (ok) passed++; else { failed++; printf("FAILED: %s\n", what); } }
static bool close(float a, float b, float e = 0.01f) { return std::fabs(a - b) < e; }

static World world;
static PathFinder paths(world);

static void add(float x0, float y0, float z0, float x1, float y1, float z1) { world.boxes[world.count++] = {x0, y0, z0, x1, y1, z1}; }

int main() {
    // vectors and sine
    check(close(sinf2(0.7f), std::sin(0.7f), 1e-4f) && close(cosf2(4.f), std::cos(4.f), 1e-4f) && close(sinf2(-9.f), std::sin(-9.f), 1e-4f), "sine and cosine");

    // a wall, a flight of stairs up to a bridge 3.2 m high, and a street under it
    add(-5, 0, -10, 5, 3, -9.8f);
    for (int i = 0; i < 10; i++) add(-12 + i * 0.6f, 0, 4, -12 + (i + 1) * 0.6f, 0.32f * (i + 1), 6);
    add(-6, 3.0f, 4, 14, 3.2f, 6);
    world.rebuild();

    RayHit h = world.ray({0, 1.5f, 0}, {0, 0, -1}, 100, false);
    check(h.hit && close(h.t, 9.8f) && h.box == 0 && close(h.nz, 1), "a ray meets the wall");
    check(!world.ray({0, 5, 0}, {0, 0, -1}, 100, false).hit, "a ray goes over the wall");
    check(world.ray({0, 2, 0}, Vec3{1, -1, 0}.normalized(), 100, false).box == -1, "a ray meets the ground");

    // bullets through walls: a rifle goes through 20 cm, a weak pistol keeps less
    Pierce rifle = pierce(world, h, {0, 1.5f, 0}, {0, 0, -1}, MAT_CONCRETE, 1), pistol = pierce(world, h, {0, 1.5f, 0}, {0, 0, -1}, MAT_CONCRETE, 0.6f);
    check(rifle.through && close(rifle.exit, 10) && rifle.keeps > pistol.keeps, "a rifle goes through a thin wall");
    check(!pierce(world, h, {0, 1.5f, 0}, {0, 0, -1}, MAT_METAL, 0.6f).through, "a pistol does not go through 20 cm of metal");

    // movement: the speed of a gun is reached and never passed on the ground; the same at 30 and 240 frames a second
    Mover mover(world); float stopped[2];
    for (int k = 0; k < 2; k++) {
        PlayerBody p; p.pos = {20, 0, 0}; float dt = k ? 1 / 240.f : 1 / 30.f;
        for (float t = 0; t < 1.5f; t += dt) mover.update(p, {0, 1, 5, 5, false, false, 0, 0}, dt);
        check(close(p.vel.z, 5, 0.05f) && p.ground, "running speed");
        float z = p.pos.z; for (float t = 0; t < 1; t += dt) mover.update(p, {0, 0, 0, 5, false, false, 0, 0}, dt);
        stopped[k] = p.pos.z - z; check(p.vel.length() < 0.01f, "standing still again");
    }
    check(close(stopped[0], stopped[1], 0.03f), "the same stop at every frame rate");
    PlayerBody j; j.pos = {20, 0, 0}; float top = 0;
    for (int i = 0; i < 128; i++) { mover.update(j, {0, 0, 0, 5, i == 0, false, 0, 0}, 1 / 128.f); top = maxf(top, j.pos.y); }
    check(top > 1.05f && top < 1.2f && j.ground && close(j.pos.y, 0), "a jump goes up 1.1 m and lands");
    PlayerBody w; w.pos = {0, 0, -8}; for (int i = 0; i < 256; i++) mover.update(w, {0, -1, 5, 5, false, false, 0, 0}, 1 / 128.f);
    check(close(w.pos.z, -9.8f + 0.33f, 0.02f), "a wall stops the player");
    PlayerBody s; s.pos = {-14, 0, 5}; for (int i = 0; i < 256; i++) mover.update(s, {1, 0, 5, 5, false, false, 0, 0}, 1 / 128.f);
    check(close(s.pos.y, 3.2f, 0.05f), "the player walks up the stairs to the bridge");
    PlayerBody u; u.pos = {0, 0, 0}; for (int i = 0; i < 256; i++) mover.update(u, {0, 1, 5, 5, false, false, 0, 0}, 1 / 128.f);
    check(u.pos.z > 8 && close(u.pos.y, 0), "the player walks under the bridge");

    // path finding on two floors
    paths.build({20, 0, 0});
    check(paths.isOpen({4.5f, 3.2f, 5.f}) && paths.isOpen({4.5f, 0, 5.f}), "street and bridge at the same place");
    int n = paths.find({10, 0, 5}, {10, 3.2f, 5}); float length = 0; Vec3 at{10, 0, 5};
    for (int i = 0; i < n; i++) { length += (paths.path[i] - at).length(); at = paths.path[i]; }
    check(n > 1 && close(at.y, 3.2f) && length > 30, "the way from under the bridge to the top goes round by the stairs");
    Vec3 body{10, 0, 5}; float vy = 0; int i = 0;
    for (int k = 0; k < 4000 && i < n; k++) { Vec3 d = paths.path[i] - body; float l = hypotf2(d.x, d.z); if (l < 0.3f) { i++; continue; } mover.walkBody(body, vy, d.x / l * 4, d.z / l * 4, false, 1 / 60.f); }
    check(i == n && close(body.y, 3.2f, 0.05f), "a computer soldier can walk that way");

    // stairs whose steps end exactly in the middle of a grid square, in both directions
    for (int dir : {1, -1}) {
        world.count = 0; for (int s = 0; s < 10; s++) { float a = 17.5f * dir - dir * 0.55f * s, e = a - dir * 0.55f; add(minf(a, e), 0, 25.05f, maxf(a, e), 0.36f * (s + 1), 26.6f); }
        add(dir > 0 ? 6 : -12, 3.4f, 20, dir > 0 ? 12 : -6, 3.6f, 26.6f); world.rebuild(); paths.build({0, 0, 40});
        check(paths.find({0, 0, 40}, {8.5f * dir, 3.6f, 22.5f}) > 0 && close(paths.path[paths.pathLength - 1].y, 3.6f), "stairs on the edge of the grid");
    }

    // hit boxes: a standing soldier
    Vec3 b[JOINTS]; b[J_PELVIS] = {0, 1, 0}; b[J_SPINE] = {0, 1.25f, 0}; b[J_NECK] = {0, 1.5f, 0}; b[J_TOP] = {0, 1.78f, 0};
    for (int k = 0; k < 2; k++) { float x = k ? 0.1f : -0.1f; int o = k * 6; b[J_HIP_L + o] = {x, 0.95f, 0}; b[J_KNEE_L + o] = {x, 0.5f, 0}; b[J_ANKLE_L + o] = {x, 0.08f, 0}; b[J_SHOULDER_L + o] = {x * 2, 1.45f, 0}; b[J_ELBOW_L + o] = {x * 3, 1.2f, 0}; b[J_WRIST_L + o] = {x * 3, 0.95f, 0}; }
    auto hit = [&](float x, float y) { return rayBody({x, y, 10}, {0, 0, -1}, b, 1, 100).part; };
    check(hit(0, 1.66f) == PART_HEAD && hit(0, 1.38f) == PART_CHEST && hit(0, 1.1f) == PART_BELLY && hit(0.1f, 0.4f) == PART_LEG && hit(0.5f, 1.4f) == PART_NONE, "hit boxes");

    // shooting
    check(inaccuracy(0, false, true, true, false, 9) <= 1.01f && inaccuracy(1, false, true, true, false, 9) > 5 && inaccuracy(0, true, true, true, false, 9) < 0.75f, "standing is accurate, running is not");
    check(sprayStep(GUN_AK, 3).up > 1.2f && sprayStep(GUN_AK, 500).up < 0.4f, "a spray climbs and then goes to the sides");
    Random r; float widest = 0; for (int k = 0; k < 5000; k++) { Vec3 d = scatter({0, 0, -1}, {1, 0, 0}, {0, 1, 0}, 0.02f, false, r); widest = maxf(widest, hypotf2(d.x, d.y)); }
    check(widest <= 0.0201f && widest > 0.018f, "bullets stay inside the spread");

    printf("%d checks passed, %d failed\n", passed, failed);
    return failed != 0;
}
