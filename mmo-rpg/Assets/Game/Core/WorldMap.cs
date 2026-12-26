using System;
using System.Collections.Generic;

namespace Game.Core
{
    public enum PropKind { Tree, Rock, House, Well, Lake }

    /// <summary>A round obstacle. The client decides how each kind looks.</summary>
    public readonly struct Prop
    {
        public readonly PropKind Kind; public readonly Vec2 Pos; public readonly float Radius, Scale, Yaw;
        public Prop(PropKind kind, Vec2 pos, float radius, float scale, float yaw)
        { Kind = kind; Pos = pos; Radius = radius; Scale = scale; Yaw = yaw; }
    }

    /// <summary>Ground shape and obstacles. The same seed gives the same map on every machine.</summary>
    public sealed class WorldMap
    {
        public const float PlayableRadius = 100f, VillageRadius = 22f, WaterLevel = -0.6f, LakeRadius = 14f;
        public static readonly Vec2 LakePos = new Vec2(55, -45);

        public readonly List<Prop> Props = new List<Prop>();
        readonly int seed;

        public WorldMap(int seed, IEnumerable<Camp> camps)
        {
            this.seed = seed;
            var rng = new Random(seed);
            Props.Add(new Prop(PropKind.Well, Vec2.Zero, 1.4f, 1, 0));
            Props.Add(new Prop(PropKind.Lake, LakePos, LakeRadius, 1, 0));
            for (int i = 0; i < 6; i++)
            {
                Vec2 p = Vec2.FromAngle(i * Math.PI / 3 + Math.PI / 6, 14f);
                Props.Add(new Prop(PropKind.House, p, 3.4f, 1, (Vec2.Zero - p).Yaw));
            }
            var clearings = new List<Camp>(camps);
            for (int tries = 0, placed = 0; placed < 260 && tries < 5000; tries++)
            {
                Vec2 p = Vec2.FromAngle(rng.NextDouble() * Math.PI * 2, (float)Math.Sqrt(rng.NextDouble()) * (PlayableRadius + 8));
                bool rock = rng.NextDouble() < 0.25;
                float scale = 0.8f + (float)rng.NextDouble() * 0.7f, yaw = (float)(rng.NextDouble() * Math.PI * 2);
                if (p.Length < VillageRadius + 3 || Vec2.Distance(p, LakePos) < LakeRadius * 1.5f) continue;
                // Nothing on the world edge itself, or the edge could push someone into it.
                if (Math.Abs(p.Length - PlayableRadius) < 3.5f) continue;
                // Keep camps fightable, and leave gaps between props that anyone can walk through.
                if (clearings.Exists(c => Vec2.Distance(p, c.Center) < c.Radius)) continue;
                if (Props.Exists(o => Vec2.Distance(p, o.Pos) < o.Radius + 3.5f)) continue;
                Props.Add(new Prop(rock ? PropKind.Rock : PropKind.Tree, p, (rock ? 1.0f : 0.5f) * scale, scale, yaw));
                placed++;
            }
        }

        public float Height(Vec2 p)
        {
            float d = p.Length;
            float hills = (Noise(p.X * 0.035f, p.Z * 0.035f) - 0.35f) * 9f + (Noise(p.X * 0.11f + 50, p.Z * 0.11f) - 0.5f) * 1.6f;
            float h = hills * Smooth(VillageRadius, 48f, d);
            h += Smooth(PlayableRadius - 4, PlayableRadius + 25, d) * 26f;   // mountain ring
            float lake = Vec2.Distance(p, LakePos);
            h *= Smooth(LakeRadius * 1.3f, LakeRadius * 2f, lake);           // level the shore
            return h - 3f * (1 - Smooth(LakeRadius * 0.6f, LakeRadius * 1.2f, lake));
        }

        /// <summary>Pushes a circle out of obstacles and back inside the world edge.</summary>
        public Vec2 Resolve(Vec2 p, float radius)
        {
            foreach (var o in Props)
            {
                Vec2 away = p - o.Pos;
                float min = o.Radius + radius, d = away.Length;
                if (d >= min) continue;
                p = d < 1e-4f ? o.Pos + new Vec2(min, 0) : o.Pos + away * (min / d);
            }
            return p.Length > PlayableRadius ? p.Normalized * PlayableRadius : p;
        }

        static float Smooth(float a, float b, float x)
        {
            float t = Math.Max(0, Math.Min(1, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
        }

        float Noise(float x, float z)
        {
            int xi = (int)Math.Floor(x), zi = (int)Math.Floor(z);
            float u = Smooth(0, 1, x - xi), v = Smooth(0, 1, z - zi);
            float a = Hash(xi, zi) + (Hash(xi + 1, zi) - Hash(xi, zi)) * u;
            float b = Hash(xi, zi + 1) + (Hash(xi + 1, zi + 1) - Hash(xi, zi + 1)) * u;
            return a + (b - a) * v;
        }

        float Hash(int x, int z)
        {
            unchecked
            {
                uint h = (uint)(x * 374761393 + z * 668265263 + seed * 69069);
                h = (h ^ (h >> 13)) * 1274126177u;
                return ((h ^ (h >> 16)) & 0xffff) / 65535f;
            }
        }
    }
}
