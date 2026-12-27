// Iron Harbor - path finding for computer soldiers, on a map with floors above each other.
// The map is a grid of 1 m squares. Every square can have up to 3 floors (street, bridge, roof). Two floors are
// connected only if a soldier can really walk from one to the other, so stairs and bridges work by themselves.
#pragma once
#include "movement.hpp"

class PathFinder {
public:
    static constexpr int SIZE = 104, FLOORS = 3, NODES = SIZE * SIZE * FLOORS, MAX_PATH = 256;

    Vec3 path[MAX_PATH]; int pathLength = 0;

    explicit PathFinder(const World& w) : world(w) {}

    void build(Vec3 seed) {
        ready = false;
        for (int c = 0; c < SIZE * SIZE; c++) findFloors(c);
        for (int n = 0; n < NODES; n++) { links[n] = 0; reachable[n] = false; }
        for (int n = 0; n < NODES; n++) if (height[n] >= 0) for (int d = 0; d < 8; d++) { int f = floorTowards(n, d); if (f >= 0) links[n] |= (f + 1) << (d * 2); }
        // keep only what can be reached from the start: no soldier should aim for a closed room
        int first = nearest(seed), top = 0; if (first < 0) return;
        heap[top++] = first; reachable[first] = true;
        while (top) { int n = heap[--top]; for (int d = 0; d < 8; d++) { int m = neighbour(n, d); if (m >= 0 && !reachable[m]) { reachable[m] = true; heap[top++] = m; } } }
        ready = true;
    }

    // Can somebody stand here (at about this height)?
    bool isOpen(Vec3 p) const { int n = nodeAt(p); return n >= 0 && reachable[n]; }

    Vec3 position(int n) const { int c = n / FLOORS; return {c % SIZE - World::HALF + 0.5f, height[n], c / SIZE - World::HALF + 0.5f}; }

    // The nearest free place, looking in growing rings.
    int nearest(Vec3 p) const {
        int best = -1; float bd = 1e9f; int cx = clampCell(p.x), cz = clampCell(p.z);
        for (int r = 0; r < 7 && best < 0; r++) for (int z = cz - r; z <= cz + r; z++) for (int x = cx - r; x <= cx + r; x++) {
            if (x < 0 || z < 0 || x >= SIZE || z >= SIZE || (x > cx - r && x < cx + r && z > cz - r && z < cz + r)) continue;
            for (int f = 0; f < FLOORS; f++) { int n = (x + SIZE * z) * FLOORS + f; if (height[n] < 0 || (ready && !reachable[n])) continue; Vec3 q = position(n); float d = (q - p).length() + absf(q.y - p.y) * 3; if (d < bd) { bd = d; best = n; } }
        }
        return best;
    }

    // A* search, then remove the corners that are not needed. Fills "path" and returns its length, or -1.
    int find(Vec3 from, Vec3 to) {
        pathLength = 0;
        int start = nearest(from), goal = nearest(to);
        if (start < 0 || goal < 0) return -1;
        if (start == goal) { path[pathLength++] = position(goal); return pathLength; }
        for (int i = 0; i < NODES; i++) { cost[i] = 1e9f; from_[i] = -1; closed[i] = false; }
        Vec3 g = position(goal); heapSize = 0; cost[start] = 0; push(start, (position(start) - g).length());
        while (heapSize) {
            int n = pop(); if (n == goal) break; if (closed[n]) continue; closed[n] = true;
            for (int d = 0; d < 8; d++) {
                int m = neighbour(n, d); if (m < 0 || closed[m]) continue;
                float c = cost[n] + (position(m) - position(n)).length();
                if (c < cost[m]) { cost[m] = c; from_[m] = n; push(m, c + (position(m) - g).length()); }
            }
        }
        if (from_[goal] < 0) return -1;
        int count = 0; for (int n = goal; n != start && count < NODES; n = from_[n]) route[count++] = n;  // from the goal back to the start
        Vec3 at = position(start); int i = count - 1;
        while (i >= 0 && pathLength < MAX_PATH) {
            int j = i - 14 < 0 ? 0 : i - 14;
            while (j < i && !canWalk(at, position(route[j]))) j++;
            at = position(route[j]); path[pathLength++] = at; i = j - 1;
        }
        return pathLength;
    }

private:
    const World& world;
    bool ready = false;
    float height[NODES], cost[NODES], key[NODES * 2];
    int from_[NODES], route[NODES], heap[NODES * 2], heapSize = 0;
    unsigned short links[NODES]; bool reachable[NODES], closed[NODES];

    static int clampCell(float v) { int i = floori(v + World::HALF); return i < 0 ? 0 : i >= SIZE ? SIZE - 1 : i; }

    int nodeAt(Vec3 p) const {
        int c = clampCell(p.x) + SIZE * clampCell(p.z), best = -1; float bd = 1.2f;
        for (int f = 0; f < FLOORS; f++) { int n = c * FLOORS + f; if (height[n] >= 0 && absf(height[n] - p.y) < bd) { bd = absf(height[n] - p.y); best = n; } }
        return best;
    }

    bool canStand(float x, float z, float floor, float radius) const { return world.isFree(x, z, floor + 0.45f, floor + 1.75f, radius); }

    void findFloors(int c) {
        float x = c % SIZE - World::HALF + 0.5f, z = c / SIZE - World::HALF + 0.5f; int n = 0;
        for (int f = 0; f < FLOORS; f++) height[c * FLOORS + f] = -1;
        auto add = [&](float h) {
            for (int f = 0; f < n; f++) if (absf(height[c * FLOORS + f] - h) < 0.5f) return;
            if (n < FLOORS && canStand(x, z, h, 0.42f)) height[c * FLOORS + n++] = h;
        };
        add(world.floorAt(x, z, 0.4f, 0));
        world.near(x, z, [&](const Box& b) { if (b.y1 > 0.3f && b.y1 < 9 && x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1) add(b.y1); });
    }

    static void step(int d, int& dx, int& dz) { static const int X[] = {1, -1, 0, 0, 1, 1, -1, -1}, Z[] = {0, 0, 1, -1, 1, -1, 1, -1}; dx = X[d]; dz = Z[d]; }

    int floorTowards(int n, int d) const {
        int dx, dz; step(d, dx, dz); int c = n / FLOORS, x = c % SIZE + dx, z = c / SIZE + dz;
        if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return -1;
        for (int f = 0; f < FLOORS; f++) { int m = (x + SIZE * z) * FLOORS + f; if (height[m] >= 0 && absf(height[m] - height[n]) < 1.3f && canWalk(position(n), position(m))) return f; }
        return -1;
    }

    int neighbour(int n, int d) const {
        int f = (links[n] >> (d * 2) & 3) - 1; if (f < 0) return -1;
        int dx, dz; step(d, dx, dz); int c = n / FLOORS; return (c + dx + SIZE * dz) * FLOORS + f;
    }

    // Walk the straight line in small steps: never higher than one stair, never over an edge, never into a wall.
    bool canWalk(Vec3 a, Vec3 b) const {
        float l = hypotf2(b.x - a.x, b.z - a.z), h = a.y; int n = (int)(l / 0.18f) + 1;
        for (int i = 1; i <= n; i++) {
            float t = (float)i / n, x = lerpf(a.x, b.x, t), z = lerpf(a.z, b.z, t), f = world.floorAt(x, z, h + MoveRules::STEP, 0.05f);
            if (h - f > 0.5f || !canStand(x, z, f, 0.33f)) return false;
            h = f;
        }
        return absf(h - b.y) < 0.45f;  // a point can lie exactly on the edge of a step
    }

    void push(int n, float k) {
        if (heapSize >= NODES * 2) return;
        int i = heapSize++;
        while (i) { int p = (i - 1) / 2; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; }
        heap[i] = n; key[i] = k;
    }

    int pop() {
        int top = heap[0], last = heap[--heapSize]; float k = key[heapSize]; int i = 0;
        for (;;) { int c = 2 * i + 1; if (c >= heapSize) break; if (c + 1 < heapSize && key[c + 1] < key[c]) c++; if (k <= key[c]) break; heap[i] = heap[c]; key[i] = key[c]; i = c; }
        heap[i] = last; key[i] = k; return top;
    }
};
