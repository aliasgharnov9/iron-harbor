// Iron Harbor - bounced light. A grid of points is laid over the map; from every point we look in 24 directions
// and ask: is there open sky, or a sunny wall or street that throws some light back? The graphics card blends the answers.
#pragma once
#include "world.hpp"

struct Color { float r, g, b; };

struct LightGrid { int size, floors; float step, stepY, originX, originY; Vec3 sun; Color ground; };

class LightBaker {
public:
    static constexpr int MAX_SLICE = 80 * 12;
    Color colors[World::MAX_BOXES];   // the colour of every box
    float slice[MAX_SLICE * 5];       // for each point: red, green, blue, open sky, and 1 if the point is not inside a wall

    explicit LightBaker(const World& w) : world(w) {
        const float GOLDEN = 2.39996f;
        for (int i = 0; i < UP; i++) { float y = __builtin_sqrtf((i + 0.5f) / UP), a = i * GOLDEN, r = __builtin_sqrtf(1 - y * y); rays[i] = {cosf2(a) * r, y, sinf2(a) * r}; }
        for (int i = 0; i < DOWN; i++) { float y = -0.85f + i * 0.13f, a = i * GOLDEN, r = __builtin_sqrtf(1 - y * y); rays[UP + i] = {cosf2(a) * r, y, sinf2(a) * r}; }
    }

    void bakeSlice(const LightGrid& g, int k) {
        for (int j = 0; j < g.floors; j++) for (int i = 0; i < g.size; i++) {
            Vec3 p{g.originX + (i + 0.5f) * g.step, maxf(0.12f, g.originY + (j + 0.5f) * g.stepY), g.originX + (k + 0.5f) * g.step};
            float* out = slice + (i + g.size * j) * 5; for (int c = 0; c < 5; c++) out[c] = 0;
            if (inside(p)) continue;
            Color sum{0, 0, 0}; int sky = 0;
            for (int n = 0; n < UP + DOWN; n++) if (!bounce(g, p, rays[n], sum) && n < UP) sky++;
            out[0] = sum.r / 24; out[1] = sum.g / 24; out[2] = sum.b / 24; out[3] = (float)sky / UP; out[4] = 1;
        }
    }

private:
    static constexpr int UP = 14, DOWN = 10;
    const World& world; Vec3 rays[UP + DOWN];

    bool inside(Vec3 p) const {
        bool yes = false;
        world.near(p.x, p.z, [&](const Box& b) { if (p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1) yes = true; });
        return yes;
    }

    // False if the ray reaches the sky; otherwise the light that comes back from what it hits.
    bool bounce(const LightGrid& g, Vec3 p, Vec3 d, Color& sum) const {
        RayHit h = world.ray(p, d, 40, false);
        if (!h.hit) return false;
        Vec3 n{h.nx, h.ny, h.nz}; float facing = n.dot(g.sun), light = 0.10f;
        if (facing > 0 && !world.ray(p + d * h.t + n * 0.03f, g.sun, 70, true).hit) light += facing * 2.6f;
        const Color& c = h.box < 0 ? g.ground : colors[h.box];
        sum.r += c.r * light; sum.g += c.g * light * 0.93f; sum.b += c.b * light * 0.82f;
        return true;
    }
};
