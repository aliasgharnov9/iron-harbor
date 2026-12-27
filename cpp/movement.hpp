// Iron Harbor - how a body moves.
// The player uses the ground and air rules of Counter-Strike, in metres: friction stops you quickly, tapping the
// opposite key stops you even faster, and turning in the air bends a jump.
#pragma once
#include "world.hpp"

struct MoveRules {
    static constexpr float FRICTION = 5.2f, ACCEL = 5.5f, STOP_SPEED = 2.03f, AIR_ACCEL = 12, AIR_CAP = 0.76f, GRAVITY = 20.3f, JUMP = 6.8f;
    static constexpr float RADIUS = 0.33f, STEP = 0.42f, TICKS = 128;  // 128 small steps a second: the same feeling at any frame rate
};

struct MoveInput {
    float dirX, dirZ;   // where the player wants to go (length 1, or 0)
    float speed;        // how fast they want to go
    float topSpeed;     // the running speed of the gun in their hands
    bool jump, crouch;
    float gateSide, gateZ;  // before the fight a gate keeps each team in its base; side 0 = open
};

struct PlayerBody {
    Vec3 pos, vel;
    bool ground = true, jumped = false;
    float landing = 0;  // how hard the last landing was
};

class Mover {
public:
    explicit Mover(const World& w) : world(w) {}

    void update(PlayerBody& p, MoveInput in, float dt) const {
        int n = (int)(dt * MoveRules::TICKS) + 1; float h = dt / n;
        p.jumped = false; p.landing = 0;
        for (int i = 0; i < n; i++) {
            if (in.jump && p.ground) jump(p, in);
            if (in.jump) in.jump = false;
            accelerate(p, in, h);
            if (in.gateSide != 0) { float room = (p.pos.z * in.gateSide - in.gateZ) / h; if (p.vel.z * in.gateSide < -room) p.vel.z = -in.gateSide * maxf(0, room); }
            p.vel.y -= MoveRules::GRAVITY * h;
            slide(p, in.crouch ? 1.15f : 1.8f, h);
        }
    }

    // Computer soldiers: they are told where to walk; walls, stairs and falling are handled here.
    void walkBody(Vec3& pos, float& velY, float vx, float vz, bool careful, float dt) const {
        Vec3 before = pos;
        pos.x += vx * dt; pos.z += vz * dt;
        for (int k = 0; k < 2; k++) world.pushOutOfWalls(pos.x, pos.z, pos.y + MoveRules::STEP, pos.y + 1.7f, 0.32f);
        float floor = world.floorAt(pos.x, pos.z, pos.y + MoveRules::STEP + 0.02f, 0.2f);
        if (careful && floor < pos.y - 0.9f && velY == 0) { pos = before; floor = world.floorAt(pos.x, pos.z, pos.y + MoveRules::STEP + 0.02f, 0.2f); }
        if (pos.y > floor + 0.4f || velY < 0) { velY -= MoveRules::GRAVITY * dt; pos.y += velY * dt; if (pos.y <= floor) { pos.y = floor; velY = 0; } }
        else { float d = floor - pos.y, most = 5 * dt; pos.y += clampf(d, -most, most); velY = 0; }  // walk smoothly up and down stairs
    }

private:
    const World& world;

    static void jump(PlayerBody& p, const MoveInput& in) {
        p.vel.y = MoveRules::JUMP; p.ground = false; p.jumped = true;
        float s = hypotf2(p.vel.x, p.vel.z), most = in.topSpeed * 1.1f;
        if (s > most) { p.vel.x *= most / s; p.vel.z *= most / s; }
    }

    static void accelerate(PlayerBody& p, const MoveInput& in, float dt) {
        float s = hypotf2(p.vel.x, p.vel.z);
        if (p.ground && s > 0) { float k = maxf(0, s - maxf(s, MoveRules::STOP_SPEED) * MoveRules::FRICTION * dt) / s; p.vel.x *= k; p.vel.z *= k; }
        float want = p.ground ? in.speed : minf(in.speed, MoveRules::AIR_CAP), missing = want - (p.vel.x * in.dirX + p.vel.z * in.dirZ);
        if (missing <= 0) return;
        float a = minf(missing, (p.ground ? MoveRules::ACCEL * maxf(in.speed, in.topSpeed * 0.6f) : MoveRules::AIR_ACCEL * in.speed) * dt);
        p.vel.x += in.dirX * a; p.vel.z += in.dirZ * a;
    }

    void slide(PlayerBody& p, float height, float dt) const {
        const float r = MoveRules::RADIUS, x0 = p.pos.x, z0 = p.pos.z;
        p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
        for (int k = 0; k < 2; k++) world.pushOutOfWalls(p.pos.x, p.pos.z, p.pos.y + (p.ground ? MoveRules::STEP : 0.05f), p.pos.y + height, r);
        p.pos.x = clampf(p.pos.x, -51.4f, 51.4f); p.pos.z = clampf(p.pos.z, -51.4f, 51.4f);
        p.vel.x = afterWall(p.vel.x, (p.pos.x - x0) / dt); p.vel.z = afterWall(p.vel.z, (p.pos.z - z0) / dt);
        p.pos.y += p.vel.y * dt;

        float floor = world.floorAt(p.pos.x, p.pos.z, p.pos.y + MoveRules::STEP + 0.02f, r * 0.8f);
        if (p.vel.y > 0 && !world.isFree(p.pos.x, p.pos.z, p.pos.y + height - 0.3f, p.pos.y + height + 0.02f, r * 0.8f)) p.vel.y = 0;  // head against a ceiling
        if (p.pos.y <= floor + (p.ground && p.vel.y <= 0 ? 0.3f : 0)) {
            if (!p.ground && p.vel.y < -3) p.landing = maxf(p.landing, clampf(-p.vel.y / 14));
            if (p.vel.y <= 0) { p.pos.y = p.pos.y < floor ? minf(floor, p.pos.y + maxf(0.001f, dt * 6)) : floor; if (absf(p.pos.y - floor) < 0.02f) p.pos.y = floor; p.vel.y = 0; p.ground = true; }
        } else p.ground = false;
    }

    // A wall takes away the speed that pointed into it and leaves the rest.
    static float afterWall(float v, float real) { return absf(real - v) > 0.01f ? (real * v > 0 ? signf(v) * minf(absf(real), absf(v)) : 0) : v; }
};
