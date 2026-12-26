using System;

namespace Game.Core
{
    /// <summary>Position or direction on the ground (X = east, Z = north).</summary>
    public readonly struct Vec2
    {
        public readonly float X, Z;
        public Vec2(float x, float z) { X = x; Z = z; }

        public static readonly Vec2 Zero = new Vec2(0, 0);
        public static Vec2 operator +(Vec2 a, Vec2 b) => new Vec2(a.X + b.X, a.Z + b.Z);
        public static Vec2 operator -(Vec2 a, Vec2 b) => new Vec2(a.X - b.X, a.Z - b.Z);
        public static Vec2 operator *(Vec2 a, float s) => new Vec2(a.X * s, a.Z * s);

        public float Length => (float)Math.Sqrt(X * X + Z * Z);
        public Vec2 Normalized { get { float l = Length; return l < 1e-5f ? Zero : this * (1f / l); } }
        /// <summary>Angle in radians, 0 = north, clockwise. Matches Unity's Y rotation.</summary>
        public float Yaw => (float)Math.Atan2(X, Z);

        public static float Distance(Vec2 a, Vec2 b) => (a - b).Length;
        public static Vec2 Lerp(Vec2 a, Vec2 b, float t) => a + (b - a) * t;
        public static Vec2 FromAngle(double radians, float length) =>
            new Vec2((float)Math.Sin(radians) * length, (float)Math.Cos(radians) * length);
    }
}
