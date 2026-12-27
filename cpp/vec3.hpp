// Iron Harbor - a small 3D vector.
#pragma once

struct Vec3 {
    float x = 0, y = 0, z = 0;

    Vec3 operator+(const Vec3& o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(const Vec3& o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float k) const { return {x * k, y * k, z * k}; }
    float dot(const Vec3& o) const { return x * o.x + y * o.y + z * o.z; }
    float length() const { return __builtin_sqrtf(dot(*this)); }
    Vec3 normalized() const { float l = length(); return l > 1e-6f ? *this * (1 / l) : *this; }
};

inline float minf(float a, float b) { return a < b ? a : b; }
inline float maxf(float a, float b) { return a > b ? a : b; }
inline float absf(float a) { return a < 0 ? -a : a; }
inline float signf(float a) { return a > 0 ? 1.f : a < 0 ? -1.f : 0.f; }
inline float clampf(float a, float lo = 0, float hi = 1) { return a < lo ? lo : a > hi ? hi : a; }
inline float lerpf(float a, float b, float t) { return a + (b - a) * t; }
inline float hypotf2(float a, float b) { return __builtin_sqrtf(a * a + b * b); }
inline float smoothstepf(float lo, float hi, float x) { float t = clampf((x - lo) / (hi - lo)); return t * t * (3 - 2 * t); }
inline int floori(float a) { int i = (int)a; return a < i ? i - 1 : i; }

// Sine without a maths library: fold the angle into -pi/2..pi/2, then a short series.
inline float sinf2(float a) {
    const float PI = 3.14159265f;
    a -= 2 * PI * floori(a / (2 * PI) + 0.5f);
    if (a > PI / 2) a = PI - a; else if (a < -PI / 2) a = -PI - a;
    float s = a * a;
    return a * (1 - s / 6 * (1 - s / 20 * (1 - s / 42 * (1 - s / 72))));
}
inline float cosf2(float a) { return sinf2(a + 1.57079633f); }

// xorshift: a fast random number generator
struct Random {
    unsigned state = 2463534242u;
    float next() { state ^= state << 13; state ^= state >> 17; state ^= state << 5; return (state >> 8) / 16777216.f; }  // 0..1
};
