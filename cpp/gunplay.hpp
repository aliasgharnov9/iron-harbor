// Iron Harbor - shooting: spray patterns, accuracy, bullets through walls and hit boxes.
#pragma once
#include "world.hpp"

// Every automatic gun climbs the same way each time, so you can learn it and pull it down.
// Each pair is one shot: how much it climbs, and how much it goes to the side (1 = the gun's own kick).
struct SprayStep { float up, side; };
enum GunId { GUN_AK, GUN_MK18, GUN_MP5, GUN_P90, GUN_M249, GUN_GLOCK18, SPRAY_GUNS };

inline SprayStep sprayStep(int gun, int shot) {
    static const SprayStep AK[] = {{.70f, .02f}, {1.05f, -.10f}, {1.35f, .06f}, {1.40f, .12f}, {1.30f, -.08f}, {1.20f, -.22f}, {1.05f, -.30f}, {.80f, .35f}, {.45f, .95f}, {.30f, 1.15f}, {.20f, .85f}, {.35f, .30f}, {.25f, -.55f}, {.10f, -1.10f}, {.05f, -1.25f}, {.20f, -1.05f}, {.10f, -.80f}, {.25f, -.35f}, {.15f, .10f}, {.10f, -.45f}, {.05f, -.70f}, {.20f, .60f}, {.10f, 1.10f}, {.05f, 1.20f}, {.15f, .90f}, {.10f, .55f}, {.05f, .70f}, {.15f, .20f}, {.05f, -.40f}, {.10f, -.60f}};
    static const SprayStep MK18[] = {{.65f, 0}, {.95f, .06f}, {1.20f, .10f}, {1.25f, -.10f}, {1.10f, -.20f}, {.95f, -.28f}, {.75f, -.45f}, {.50f, -.60f}, {.35f, -.35f}, {.30f, .35f}, {.25f, .75f}, {.20f, .95f}, {.15f, .90f}, {.20f, .65f}, {.15f, .30f}, {.10f, .45f}, {.10f, .60f}, {.15f, -.15f}, {.10f, -.65f}, {.05f, -.85f}, {.10f, -.90f}, {.10f, -.55f}, {.05f, -.30f}, {.10f, .25f}, {.05f, .50f}, {.10f, .55f}, {.05f, .30f}, {.05f, -.20f}, {.10f, -.35f}, {.05f, -.30f}};
    static const SprayStep MP5[] = {{.60f, .05f}, {.85f, -.08f}, {1.00f, -.12f}, {1.00f, .10f}, {.90f, .25f}, {.70f, .40f}, {.50f, .45f}, {.35f, .20f}, {.30f, -.25f}, {.25f, -.50f}, {.20f, -.60f}, {.20f, -.45f}, {.15f, -.10f}, {.15f, .30f}, {.10f, .50f}, {.15f, .45f}};
    static const SprayStep P90[] = {{.55f, 0}, {.80f, .10f}, {.95f, .08f}, {.90f, -.12f}, {.75f, -.25f}, {.60f, -.35f}, {.40f, -.30f}, {.30f, .05f}, {.25f, .35f}, {.20f, .50f}, {.15f, .40f}, {.15f, .10f}, {.10f, -.25f}, {.15f, -.45f}, {.10f, -.40f}, {.10f, -.05f}};
    static const SprayStep M249[] = {{.90f, .08f}, {1.20f, -.15f}, {1.35f, .20f}, {1.25f, .25f}, {1.05f, -.30f}, {.85f, -.50f}, {.60f, -.65f}, {.40f, .20f}, {.30f, .80f}, {.20f, 1.05f}, {.20f, .70f}, {.15f, -.20f}, {.10f, -.95f}, {.15f, -1.10f}, {.10f, -.60f}, {.15f, .25f}};
    static const SprayStep GLOCK18[] = {{.80f, .06f}, {1.15f, -.15f}, {1.35f, .18f}, {1.35f, .30f}, {1.20f, -.25f}, {1.00f, -.50f}, {.80f, -.30f}, {.60f, .45f}, {.50f, .70f}, {.40f, .40f}, {.35f, -.35f}, {.30f, -.70f}};
    struct Table { const SprayStep* steps; int count; };
    static const Table TABLES[SPRAY_GUNS] = {{AK, 30}, {MK18, 30}, {MP5, 16}, {P90, 16}, {M249, 16}, {GLOCK18, 12}};
    const Table& t = TABLES[gun < 0 || gun >= SPRAY_GUNS ? 0 : gun];
    if (shot < t.count) return t.steps[shot];
    int loop = t.count / 2; return t.steps[t.count - loop + (shot - t.count) % loop];  // long sprays repeat the second half
}

// How far a bullet may miss, as a factor of the gun's own spread. Stand still, walk or crouch to shoot straight.
inline float inaccuracy(float speedShare, bool crouched, bool onGround, bool precise, bool phone, float sinceLanding) {
    float still = (crouched && onGround ? 0.7f : 1.f) * (precise ? 1.f : 0.45f);
    float running = (phone ? 2.f : 4.5f) * smoothstepf(0.34f, 0.95f, speedShare);
    float air = onGround ? 2.2f * (1 - smoothstepf(0, 0.25f, sinceLanding)) : 5.f;
    return still + running + air;
}

// One bullet: more likely near the middle than at the edge, as with a real gun.
inline Vec3 scatter(Vec3 forward, Vec3 right, Vec3 up, float spread, bool pellet, Random& rng) {
    float u = rng.next(), r = (pellet ? __builtin_sqrtf(u) : u) * spread, a = rng.next() * 6.2831853f;
    return (forward + right * (cosf2(a) * r) + up * (sinf2(a) * r)).normalized();
}

enum Material { MAT_CONCRETE, MAT_WOOD, MAT_METAL, MAT_GROUND };

struct Pierce { bool through = false; float exit = 0, next = 0, keeps = 0; };  // where it comes out, what it reaches next, how much damage is left

// Bullets go through thin things. How thick depends on the material and on the gun (power: pistol 0.6, rifle 1, sniper 1.5).
inline Pierce pierce(const World& world, const RayHit& h, Vec3 o, Vec3 d, int material, float power) {
    Pierce p;
    if (!h.hit || h.box < 0 || material == MAT_GROUND) return p;
    const Box& b = world.boxes[h.box];
    float out = 1e9f;
    if (absf(d.x) > 1e-6f) out = minf(out, ((d.x > 0 ? b.x1 : b.x0) - o.x) / d.x);
    if (absf(d.y) > 1e-6f) out = minf(out, ((d.y > 0 ? b.y1 : b.y0) - o.y) / d.y);
    if (absf(d.z) > 1e-6f) out = minf(out, ((d.z > 0 ? b.z1 : b.z0) - o.z) / d.z);
    float thick = out - h.t, most = (material == MAT_WOOD ? 1.3f : material == MAT_METAL ? 0.30f : 0.46f) * power;
    if (thick > most) return p;
    Vec3 q = o + d * (out + 0.02f);
    RayHit n = world.ray(q, d, 160, false);
    p.through = true; p.exit = out; p.next = n.hit ? out + 0.02f + n.t : 160; p.keeps = 0.75f - 0.5f * thick / most;
    return p;
}

// ---------------------------------------------------------------- hit boxes: capsules that follow the skeleton
enum Joint { J_NECK, J_TOP, J_PELVIS, J_SPINE, J_HIP_L, J_KNEE_L, J_ANKLE_L, J_SHOULDER_L, J_ELBOW_L, J_WRIST_L, J_HIP_R, J_KNEE_R, J_ANKLE_R, J_SHOULDER_R, J_ELBOW_R, J_WRIST_R, JOINTS };
enum BodyPart { PART_NONE, PART_HEAD, PART_CHEST, PART_BELLY, PART_LEG, PART_ARM };

struct BodyHit { BodyPart part = PART_NONE; float t = 0; };

// Where a ray enters a capsule (a line from a to b with a radius), or -1.
inline float rayCapsule(Vec3 o, Vec3 d, Vec3 a, Vec3 b, float radius) {
    Vec3 u = b - a, v = o - a;
    float A = u.dot(u), B = u.dot(d), D = u.dot(v), E = d.dot(v), den = A - B * B;
    float s = den < 1e-6f ? 0 : clampf((D - B * E) / den), t = maxf(0, B * s - E);
    s = clampf((o + d * t - a).dot(u) / maxf(A, 1e-6f));
    Vec3 q = a + u * s; t = (q - o).dot(d);
    if (t < 0) return -1;
    float dist = (o + d * t - q).length();
    return dist < radius ? maxf(0, t - __builtin_sqrtf(radius * radius - dist * dist) * 0.8f) : -1;
}

inline BodyHit rayBody(Vec3 o, Vec3 d, const Vec3* j, float scale, float maxDistance) {
    BodyHit best; best.t = maxDistance;
    auto test = [&](Vec3 a, Vec3 b, float r, BodyPart part) { float t = rayCapsule(o, d, a, b, r); if (t >= 0 && t < best.t) { best.t = t; best.part = part; } };
    auto mix = [](Vec3 a, Vec3 b, float t) { return a + (b - a) * t; };
    test(mix(j[J_NECK], j[J_TOP], 0.30f), mix(j[J_TOP], j[J_NECK], 0.15f), 0.125f * scale, PART_HEAD);
    test(j[J_SPINE], mix(j[J_NECK], j[J_SPINE], 0.12f), 0.20f * scale, PART_CHEST);
    test(j[J_PELVIS], j[J_SPINE], 0.19f * scale, PART_BELLY);
    for (int s = J_HIP_L; s <= J_HIP_R; s += J_HIP_R - J_HIP_L) {
        test(j[s], j[s + 1], 0.095f, PART_LEG); test(j[s + 1], j[s + 2], 0.075f, PART_LEG);
        test(j[s + 3], j[s + 4], 0.065f, PART_ARM); test(j[s + 4], j[s + 5], 0.055f, PART_ARM);
    }
    return best;
}
