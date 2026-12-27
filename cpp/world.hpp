// Iron Harbor - the world as the game rules see it: solid boxes and flat ground.
// Bullets, players, grenades and computer soldiers all use this file.
#pragma once
#include "vec3.hpp"

struct Box { float x0, y0, z0, x1, y1, z1; };

struct RayHit {
    float t = 0;          // distance in metres
    float nx = 0, ny = 0, nz = 0;
    int box = -1;         // which box, or -1 for the ground
    bool hit = false;
};

class World {
public:
    static constexpr int MAX_BOXES = 2048;
    static constexpr float HALF = 52;      // the map goes from -52 to 52 metres
    static constexpr int BINS = 26;        // the map is divided in 4 m squares, so we only look at boxes nearby
    static constexpr int MAX_LIST = 24000;

    Box boxes[MAX_BOXES];
    int count = 0;

    // Sort the boxes into squares. Call this after the boxes have changed.
    void rebuild() {
        for (int& s : start) s = 0;
        eachBin([&](int bin, int) { start[bin + 1]++; });
        for (int i = 0; i < BINS * BINS; i++) start[i + 1] += start[i];
        for (int i = 0; i < BINS * BINS; i++) fill[i] = start[i];
        eachBin([&](int bin, int box) { if (fill[bin] < MAX_LIST) list[fill[bin]++] = (short)box; });
    }

    // The nearest thing a straight line hits (the "slab" test: enter all three pairs of planes before leaving any).
    RayHit ray(Vec3 o, Vec3 d, float maxDistance, bool skipGround) const {
        RayHit best; best.t = maxDistance;
        const float ix = 1 / (d.x != 0 ? d.x : 1e-9f), iy = 1 / (d.y != 0 ? d.y : 1e-9f), iz = 1 / (d.z != 0 ? d.z : 1e-9f);
        int axis = 0;
        for (int i = 0; i < count; i++) {
            const Box& b = boxes[i];
            float a1 = (b.x0 - o.x) * ix, a2 = (b.x1 - o.x) * ix, enter = minf(a1, a2), leave = maxf(a1, a2); int side = 0;
            if (leave < 0 || enter > best.t) continue;  // most boxes stop here
            a1 = (b.z0 - o.z) * iz; a2 = (b.z1 - o.z) * iz; float in = minf(a1, a2); leave = minf(leave, maxf(a1, a2)); if (in > enter) { enter = in; side = 2; }
            if (enter > leave) continue;
            a1 = (b.y0 - o.y) * iy; a2 = (b.y1 - o.y) * iy; in = minf(a1, a2); leave = minf(leave, maxf(a1, a2)); if (in > enter) { enter = in; side = 1; }
            if (enter <= leave && enter > 0 && enter < best.t) { best.t = enter; best.box = i; best.hit = true; axis = side; }
        }
        if (!skipGround && d.y < 0) {
            float t = -o.y * iy;
            if (t > 0 && t < best.t) { best.t = t; best.box = -1; best.hit = true; best.ny = 1; return best; }
        }
        if (best.hit) { if (axis == 0) best.nx = -signf(d.x); else if (axis == 1) best.ny = -signf(d.y); else best.nz = -signf(d.z); }
        return best;
    }

    // Push a round body (seen from above) out of a box. True if it touched.
    static bool pushOut(float& x, float& z, const Box& b, float radius) {
        float cx = clampf(x, b.x0, b.x1), cz = clampf(z, b.z0, b.z1), dx = x - cx, dz = z - cz, d = dx * dx + dz * dz;
        if (d >= radius * radius) return false;
        if (d > 1e-9f) { d = __builtin_sqrtf(d); x = cx + dx / d * radius; z = cz + dz / d * radius; return true; }
        float left = x - b.x0, right = b.x1 - x, back = z - b.z0, front = b.z1 - z, m = minf(minf(left, right), minf(back, front));
        if (m == left) x = b.x0 - radius; else if (m == right) x = b.x1 + radius; else if (m == back) z = b.z0 - radius; else z = b.z1 + radius;
        return true;
    }

    // Push a standing body out of every wall that is too high to step over.
    void pushOutOfWalls(float& x, float& z, float feet, float head, float radius) const {
        near(x, z, [&](const Box& b) { if (b.y1 > feet && b.y0 < head) pushOut(x, z, b, radius); });
    }

    // The highest floor at this place that is not above "limit".
    float floorAt(float x, float z, float limit, float radius) const {
        float best = 0;
        near(x, z, [&](const Box& b) { if (x > b.x0 - radius && x < b.x1 + radius && z > b.z0 - radius && z < b.z1 + radius && b.y1 <= limit && b.y1 > best) best = b.y1; });
        return best;
    }

    // Is there room for a body between two heights?
    bool isFree(float x, float z, float low, float high, float radius) const {
        bool ok = true;
        near(x, z, [&](const Box& b) { if (x > b.x0 - radius && x < b.x1 + radius && z > b.z0 - radius && z < b.z1 + radius && b.y1 > low && b.y0 < high) ok = false; });
        return ok;
    }

    template <class F> void near(float x, float z, F visit) const {
        int bin = binOf(x) + BINS * binOf(z);
        for (int i = start[bin]; i < start[bin + 1] && i < MAX_LIST; i++) visit(boxes[list[i]]);
    }

private:
    int start[BINS * BINS + 1], fill[BINS * BINS];
    short list[MAX_LIST];

    static int binOf(float v) { int i = floori((v + HALF) / (2 * HALF / BINS)); return i < 0 ? 0 : i >= BINS ? BINS - 1 : i; }

    template <class F> void eachBin(F visit) {
        const float edge = 0.6f;  // a little wider than any body
        for (int i = 0; i < count; i++) {
            const Box& b = boxes[i];
            if (b.x1 <= b.x0) continue;  // switched off
            for (int z = binOf(b.z0 - edge); z <= binOf(b.z1 + edge); z++) for (int x = binOf(b.x0 - edge); x <= binOf(b.x1 + edge); x++) visit(x + BINS * z, i);
        }
    }
};
