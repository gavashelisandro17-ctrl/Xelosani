using System.Collections.Generic;
using Game.Core;
using UnityEngine;

namespace Game.Client
{
    /// <summary>Draws one entity: builds its placeholder model and animates it from the simulation state.</summary>
    public sealed class EntityView : MonoBehaviour
    {
        Entity e;
        WorldMap map;
        Transform model, weaponArm;
        readonly List<Transform> swingers = new List<Transform>();   // legs and arms, alternating
        float walk, moving, swing, flash, dead;

        public void Init(Entity entity, WorldMap map)
        {
            e = entity;
            this.map = map;
            model = Shapes.Pivot(transform, Vector3.zero, "Model");
            if (e.IsPlayer) BuildHero();
            else switch (e.Mob.Kind)
            {
                case MobKind.Slime: BuildSlime(); break;
                case MobKind.Wolf: BuildWolf(); break;
                default: BuildGolem(); break;
            }
            Draw(1);
        }

        public void Draw(float alpha)
        {
            float dt = Time.deltaTime;
            Vec2 p = Vec2.Lerp(e.PrevPos, e.Pos, alpha);
            transform.position = new Vector3(p.X, map.Height(p) + Mathf.Lerp(e.PrevAir, e.Air, alpha), p.Z);
            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.Euler(0, e.Yaw * Mathf.Rad2Deg, 0), 1 - Mathf.Exp(-14 * dt));

            float speed = Vec2.Distance(e.PrevPos, e.Pos) / World.TickSeconds;
            moving = Mathf.MoveTowards(moving, e.Alive && speed > 0.2f ? 1 : 0, dt * 6);
            walk += speed * dt * 2.2f / Mathf.Max(0.7f, e.Radius);
            swing = Mathf.MoveTowards(swing, 0, dt * 3.5f);
            flash = Mathf.MoveTowards(flash, 0, dt * 5);
            dead = Mathf.MoveTowards(dead, e.Alive ? 0 : 1, dt * (e.Alive ? 100 : 2.5f));

            for (int i = 0; i < swingers.Count; i++)
                swingers[i].localRotation = Quaternion.Euler(Mathf.Sin(walk + (i % 2) * Mathf.PI) * 35 * moving, 0, 0);
            if (weaponArm != null && swing > 0) weaponArm.localRotation = Quaternion.Euler(-130 * Mathf.Sin(swing * Mathf.PI), 0, 0);

            // Hit reaction, mob attack lunge, slime bounce and falling over on death.
            Vector3 scale = Vector3.one * (1 + flash * 0.15f);
            if (!e.IsPlayer && e.Mob.Kind == MobKind.Slime)
            {
                float b = Mathf.Sin(Time.time * 5 + e.Id) * 0.1f;
                scale = Vector3.Scale(scale, new Vector3(1 - b, 1 + b, 1 - b));
            }
            model.localScale = scale;
            model.localPosition = new Vector3(0, -dead * 0.1f, weaponArm == null ? Mathf.Sin(swing * Mathf.PI) * 0.6f : 0);
            model.localRotation = Quaternion.Euler(0, 0, dead * 85);
            model.gameObject.SetActive(e.Alive || e.IsPlayer || e.RespawnIn > e.Mob.RespawnSeconds - 3);
        }

        public void OnSource(GameEvent ev, World world)
        {
            if (ev.Kind == EventKind.Damage) swing = 1;
            if (ev.Kind != EventKind.Cast) return;
            var ability = (AbilityId)ev.Amount;
            if (ability == AbilityId.Firebolt)
            {
                var t = world.Find(ev.Target);
                if (t != null) Effect.Bolt(transform.position + Vector3.up * 1.3f, new Vector3(t.Pos.X, map.Height(t.Pos) + t.Radius, t.Pos.Z));
            }
            if (ability == AbilityId.Heal) Effect.Ring(transform, new Color(0.4f, 1f, 0.5f));
        }

        public void OnTarget(GameEvent ev)
        {
            if (ev.Kind == EventKind.Damage) flash = 1;
            if (ev.Kind == EventKind.LevelUp) Effect.Ring(transform, new Color(1f, 0.85f, 0.3f));
        }

        // ------------------------------------------------------------ placeholder models

        Transform Limb(Vector3 pivot, Vector3 size, Color color, bool swings = true)
        {
            var t = Shapes.Pivot(model, pivot, "Limb");
            Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, -size.y / 2, 0), size, color);
            if (swings) swingers.Add(t);
            return t;
        }

        void BuildHero()
        {
            Color skin = new Color(0.93f, 0.75f, 0.6f), tunic = new Color(0.2f, 0.35f, 0.65f), leather = new Color(0.35f, 0.24f, 0.16f), steel = new Color(0.8f, 0.83f, 0.88f);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 1.1f, 0), new Vector3(0.55f, 0.65f, 0.32f), tunic);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 0.82f, 0), new Vector3(0.58f, 0.12f, 0.35f), leather);
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(0, 1.65f, 0), Vector3.one * 0.42f, skin);
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(0, 1.73f, -0.04f), new Vector3(0.46f, 0.36f, 0.46f), leather);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 1.05f, -0.2f), new Vector3(0.5f, 0.9f, 0.05f), new Color(0.65f, 0.15f, 0.15f), new Vector3(8, 0, 0));
            Limb(new Vector3(-0.15f, 0.8f, 0), new Vector3(0.2f, 0.8f, 0.22f), leather);
            Limb(new Vector3(0.15f, 0.8f, 0), new Vector3(0.2f, 0.8f, 0.22f), leather);
            weaponArm = Limb(new Vector3(0.38f, 1.4f, 0), new Vector3(0.16f, 0.65f, 0.18f), skin);
            Limb(new Vector3(-0.38f, 1.4f, 0), new Vector3(0.16f, 0.65f, 0.18f), skin);
            Shapes.Add(PrimitiveType.Cube, weaponArm, new Vector3(0, -0.65f, 0.55f), new Vector3(0.06f, 0.12f, 1.1f), steel);
            Shapes.Add(PrimitiveType.Cube, weaponArm, new Vector3(0, -0.65f, 0.08f), new Vector3(0.3f, 0.08f, 0.08f), leather);
        }

        void BuildSlime()
        {
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(0, 0.45f, 0), new Vector3(1.3f, 0.95f, 1.3f), new Color(0.35f, 0.8f, 0.35f));
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(-0.2f, 0.6f, 0.52f), Vector3.one * 0.18f, Color.black);
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(0.2f, 0.6f, 0.52f), Vector3.one * 0.18f, Color.black);
        }

        void BuildWolf()
        {
            Color fur = new Color(0.38f, 0.38f, 0.42f), dark = new Color(0.24f, 0.24f, 0.28f);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 0.75f, 0), new Vector3(0.5f, 0.5f, 1.3f), fur);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 1.05f, 0.75f), new Vector3(0.42f, 0.42f, 0.45f), fur);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 0.97f, 1.08f), new Vector3(0.2f, 0.18f, 0.32f), dark);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(-0.14f, 1.33f, 0.68f), new Vector3(0.1f, 0.2f, 0.08f), dark);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0.14f, 1.33f, 0.68f), new Vector3(0.1f, 0.2f, 0.08f), dark);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 0.9f, -0.85f), new Vector3(0.14f, 0.14f, 0.6f), dark, new Vector3(-30, 0, 0));
            foreach (var (x, z) in new[] { (-0.18f, 0.5f), (0.18f, 0.5f), (0.18f, -0.5f), (-0.18f, -0.5f) })
                Limb(new Vector3(x, 0.6f, z), new Vector3(0.14f, 0.6f, 0.16f), dark);
        }

        void BuildGolem()
        {
            Color rock = new Color(0.47f, 0.45f, 0.42f), dark = new Color(0.34f, 0.33f, 0.32f), glow = new Color(1f, 0.55f, 0.1f);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 2.4f, 0), new Vector3(2.2f, 1.9f, 1.3f), rock, new Vector3(0, 0, 4));
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0, 3.7f, 0.2f), new Vector3(0.9f, 0.8f, 0.8f), dark);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(-0.2f, 3.75f, 0.62f), new Vector3(0.16f, 0.12f, 0.05f), glow);
            Shapes.Add(PrimitiveType.Cube, model, new Vector3(0.2f, 3.75f, 0.62f), new Vector3(0.16f, 0.12f, 0.05f), glow);
            Shapes.Add(PrimitiveType.Sphere, model, new Vector3(0, 2.5f, 0.62f), Vector3.one * 0.5f, glow);
            Limb(new Vector3(-0.6f, 1.5f, 0), new Vector3(0.75f, 1.5f, 0.8f), dark);
            Limb(new Vector3(0.6f, 1.5f, 0), new Vector3(0.75f, 1.5f, 0.8f), dark);
            Limb(new Vector3(1.5f, 3.2f, 0), new Vector3(0.75f, 2.3f, 0.8f), rock);
            Limb(new Vector3(-1.5f, 3.2f, 0), new Vector3(0.75f, 2.3f, 0.8f), rock);
        }
    }

    /// <summary>Short-lived visuals: the firebolt, and the ring for heal and level up.</summary>
    public sealed class Effect : MonoBehaviour
    {
        Vector3 from, to;
        Transform follow;
        float t, duration;

        public static void Bolt(Vector3 from, Vector3 to)
        {
            var fx = new GameObject("Firebolt").AddComponent<Effect>();
            fx.from = from; fx.to = to; fx.duration = 0.18f;
            Shapes.Add(PrimitiveType.Sphere, fx.transform, Vector3.zero, Vector3.one * 0.45f, new Color(1f, 0.5f, 0.1f));
            fx.Update();
        }

        public static void Ring(Transform follow, Color color)
        {
            var fx = new GameObject("Ring").AddComponent<Effect>();
            fx.follow = follow; fx.duration = 0.7f;
            for (int i = 0; i < 10; i++)
            {
                Vector3 dir = Quaternion.Euler(0, i * 36, 0) * Vector3.forward;
                Shapes.Add(PrimitiveType.Sphere, fx.transform, dir, Vector3.one * 0.16f, color);
            }
            fx.Update();
        }

        void Update()
        {
            t += Time.deltaTime / duration;
            if (t >= 1) { Destroy(gameObject); return; }
            if (follow == null) { transform.position = Vector3.Lerp(from, to, t); return; }
            transform.position = follow.position + Vector3.up * (t * 2.2f);
            transform.rotation = Quaternion.Euler(0, t * 240, 0);
            transform.localScale = Vector3.one * (1.1f - t * 0.6f);
        }
    }
}
