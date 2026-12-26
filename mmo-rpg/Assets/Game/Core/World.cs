using System;
using System.Collections.Generic;

namespace Game.Core
{
    public enum EventKind { Cast, Damage, Heal, Death, LevelUp, Respawn, QuestDone, Error }

    public readonly struct GameEvent
    {
        public readonly EventKind Kind; public readonly int Source, Target, Amount; public readonly bool Crit; public readonly string Text;
        public GameEvent(EventKind kind, int source, int target, int amount = 0, bool crit = false, string text = "")
        { Kind = kind; Source = source; Target = target; Amount = amount; Crit = crit; Text = text; }
    }

    /// <summary>
    /// The whole game simulation, with no Unity code in it. Clients only send commands (SetMove, Jump, Cast)
    /// and read the result, so this class can later run unchanged on a dedicated server.
    /// </summary>
    public sealed class World
    {
        public const float TickSeconds = 1f / 30f;

        public readonly WorldMap Map;
        public IReadOnlyList<Entity> Entities => entities;
        /// <summary>What happened since the reader last cleared the list.</summary>
        public readonly List<GameEvent> Events = new List<GameEvent>();

        readonly List<Entity> entities = new List<Entity>();
        readonly Dictionary<int, Entity> byId = new Dictionary<int, Entity>();
        readonly Random rng;
        int nextId = 1;

        public World(int seed = 1)
        {
            rng = new Random(seed);
            Map = new WorldMap(seed, GameData.Camps);
            foreach (var camp in GameData.Camps)
                for (int i = 0; i < camp.Count; i++) SpawnMob(camp);
        }

        public Entity Find(int id) => byId.TryGetValue(id, out var e) ? e : null;

        // ---------------------------------------------------------------- commands

        public Entity AddPlayer(string name)
        {
            var p = Add(new Entity { Name = name, Radius = GameData.PlayerRadius });
            ApplyLevel(p);
            Place(p, VillageSpawn());
            return p;
        }

        public void RemovePlayer(int id)
        {
            var e = Find(id);
            if (e == null || !e.IsPlayer) return;
            entities.Remove(e);
            byId.Remove(id);
        }

        /// <summary>Direction to walk in. Longer vectors are cut to length 1, so a client cannot speed-hack.</summary>
        public void SetMove(int id, Vec2 dir)
        {
            var p = Find(id);
            if (p == null || !p.IsPlayer) return;
            if (float.IsNaN(dir.X) || float.IsNaN(dir.Z) || float.IsInfinity(dir.X) || float.IsInfinity(dir.Z)) dir = Vec2.Zero;
            p.MoveInput = dir.Length > 1 ? dir.Normalized : dir;
        }

        public void Jump(int id)
        {
            var p = Find(id);
            if (p != null && p.IsPlayer && p.Alive && p.Air <= 0) p.AirSpeed = GameData.JumpSpeed;
        }

        public bool Cast(int casterId, AbilityId abilityId, int targetId)
        {
            var p = Find(casterId);
            if (p == null || !p.IsPlayer || !p.Alive) return false;
            if (!Enum.IsDefined(typeof(AbilityId), abilityId)) return false;
            var a = GameData.Get(abilityId);
            if (p.Cooldowns[(int)abilityId] > 0) return false;
            if (p.Mana < a.ManaCost) return Fail(p, "Not enough mana");

            Entity t = p;
            if (!a.IsHeal)
            {
                t = Find(targetId);
                if (t == null || t.IsPlayer || !t.Alive) return Fail(p, "No target");
                if (Vec2.Distance(p.Pos, t.Pos) - t.Radius > a.Range) return Fail(p, "Too far away");
            }

            p.Mana -= a.ManaCost;
            p.Cooldowns[(int)abilityId] = a.Cooldown;
            Events.Add(new GameEvent(EventKind.Cast, p.Id, t.Id, (int)abilityId));
            if (a.IsHeal)
            {
                int healed = Math.Min(p.MaxHp - p.Hp, (int)(p.MaxHp * a.HealFraction));
                p.Hp += healed;
                Events.Add(new GameEvent(EventKind.Heal, p.Id, p.Id, healed));
            }
            else
            {
                p.Yaw = (t.Pos - p.Pos).Yaw;
                t.Attackers.Add(p.Id);
                Hit(p, t, a.Multiplier);
            }
            return true;
        }

        // -------------------------------------------------------------- simulation

        public void Tick()
        {
            const float dt = TickSeconds;
            foreach (var e in entities)
            {
                e.PrevPos = e.Pos;
                e.PrevAir = e.Air;
                if (!e.Alive)
                {
                    e.RespawnIn -= dt;
                    if (e.RespawnIn <= 0) Respawn(e);
                    continue;
                }
                e.SinceCombat += dt;
                for (int i = 0; i < e.Cooldowns.Length; i++) e.Cooldowns[i] = Math.Max(0, e.Cooldowns[i] - dt);
                if (e.IsPlayer) TickPlayer(e, dt); else TickMob(e, dt);
            }
        }

        void TickPlayer(Entity p, float dt)
        {
            if (p.MoveInput.Length > 0.01f)
            {
                p.Pos = Map.Resolve(p.Pos + p.MoveInput * (GameData.PlayerSpeed * dt), p.Radius);
                p.Yaw = p.MoveInput.Yaw;
            }
            if (p.Air > 0 || p.AirSpeed > 0)
            {
                p.Air += p.AirSpeed * dt;
                p.AirSpeed -= GameData.Gravity * dt;
                if (p.Air <= 0) { p.Air = 0; p.AirSpeed = 0; }
            }
            p.Mana = Math.Min(p.MaxMana, p.Mana + 3f * dt);
            Regen(p, p.SinceCombat > GameData.OutOfCombatSeconds ? 0.06f : 0.005f, dt);
        }

        void TickMob(Entity m, float dt)
        {
            m.AttackTimer -= dt;
            m.StateTimer -= dt;
            switch (m.State)
            {
                case MobState.Idle:
                    Regen(m, 0.05f, dt);
                    var seen = NearestPlayer(m.Pos, m.Mob.AggroRange);
                    if (seen != null) { StartChase(m, seen); break; }
                    if (m.StateTimer <= 0)
                    {
                        m.StateTimer = 3 + (float)rng.NextDouble() * 5;
                        m.WanderTo = m.Home + Vec2.FromAngle(rng.NextDouble() * Math.PI * 2, (float)rng.NextDouble() * 4);
                    }
                    Step(m, m.WanderTo, 0.35f, 0.3f, dt);
                    break;

                case MobState.Chase:
                    var t = Find(m.TargetId);
                    if (t == null || !t.Alive || InVillage(t.Pos) || Vec2.Distance(m.Pos, m.Home) > GameData.LeashDistance)
                    {
                        m.State = MobState.Return;
                        m.StateTimer = 12;
                        m.Attackers.Clear();
                        break;
                    }
                    float reach = m.Radius + t.Radius + 0.9f;
                    Step(m, t.Pos, 1f, reach * 0.9f, dt);
                    m.Yaw = (t.Pos - m.Pos).Yaw;
                    if (Vec2.Distance(m.Pos, t.Pos) <= reach && m.AttackTimer <= 0)
                    {
                        m.AttackTimer = m.Mob.AttackInterval;
                        Hit(m, t, 1f);
                    }
                    break;

                case MobState.Return:
                    Regen(m, 0.3f, dt);
                    Step(m, m.Home, 1.3f, 0.5f, dt);
                    if (m.StateTimer <= 0) Place(m, m.Home);     // stuck behind something
                    if (Vec2.Distance(m.Pos, m.Home) < 1f)
                    {
                        m.State = MobState.Idle;
                        m.Hp = m.MaxHp;
                        m.WanderTo = m.Home;
                    }
                    break;
            }
        }

        void Step(Entity m, Vec2 to, float speedScale, float stopAt, float dt)
        {
            Vec2 delta = to - m.Pos, push = Vec2.Zero;
            float dist = delta.Length, max = m.Mob.Speed * speedScale * dt;
            if (dist > stopAt)
            {
                push = delta.Normalized * Math.Min(max, dist - stopAt);
                m.Yaw = delta.Yaw;
            }
            foreach (var o in entities)      // do not stand inside another mob
            {
                if (o == m || o.IsPlayer || !o.Alive) continue;
                Vec2 away = m.Pos - o.Pos;
                float overlap = m.Radius + o.Radius - away.Length;
                if (overlap > 0) push += (away.Length < 1e-4f ? new Vec2(m.Id < o.Id ? 1 : -1, 0) : away.Normalized) * Math.Min(overlap, 2f * dt);
            }
            m.Pos = Map.Resolve(m.Pos + push, m.Radius);
        }

        void StartChase(Entity m, Entity target)
        {
            m.State = MobState.Chase;
            m.TargetId = target.Id;
            m.AttackTimer = Math.Max(m.AttackTimer, 0.5f);
        }

        void Hit(Entity from, Entity to, float multiplier)
        {
            bool crit = from.IsPlayer && rng.NextDouble() < 0.1;
            float raw = from.Power * multiplier * (0.9f + 0.2f * (float)rng.NextDouble()) * (crit ? 1.5f : 1f);
            int dmg = Math.Max(1, (int)Math.Round(raw));
            to.Hp = Math.Max(0, to.Hp - dmg);
            from.SinceCombat = to.SinceCombat = 0;
            Events.Add(new GameEvent(EventKind.Damage, from.Id, to.Id, dmg, crit));

            if (to.Hp == 0) Die(from, to);
            else if (!to.IsPlayer && to.State != MobState.Chase) StartChase(to, from);
        }

        void Die(Entity killer, Entity e)
        {
            e.RespawnIn = e.IsPlayer ? GameData.PlayerRespawnSeconds : e.Mob.RespawnSeconds;
            e.Air = e.AirSpeed = 0;
            Events.Add(new GameEvent(EventKind.Death, killer.Id, e.Id));
            if (e.IsPlayer) return;
            foreach (int id in e.Attackers)      // everyone who helped gets full credit
            {
                var p = Find(id);
                if (p == null || !p.Alive || Vec2.Distance(p.Pos, e.Pos) > 40) continue;
                GainXp(p, e.Mob.Xp);
                AdvanceQuest(p, e.Mob.Kind);
            }
            e.Attackers.Clear();
        }

        void AdvanceQuest(Entity p, MobKind killed)
        {
            var q = p.Quest;
            if (q == null || q.Target != killed || ++p.QuestCount < q.Count) return;
            p.QuestIndex++;
            p.QuestCount = 0;
            Events.Add(new GameEvent(EventKind.QuestDone, p.Id, p.Id, q.RewardXp, false, q.Title));
            GainXp(p, q.RewardXp);
        }

        void GainXp(Entity p, int xp)
        {
            if (p.Level >= GameData.MaxLevel) return;
            p.Xp += xp;
            while (p.Level < GameData.MaxLevel && p.Xp >= GameData.XpToNext(p.Level))
            {
                p.Xp -= GameData.XpToNext(p.Level);
                p.Level++;
                ApplyLevel(p);
                Events.Add(new GameEvent(EventKind.LevelUp, p.Id, p.Id, p.Level));
            }
            if (p.Level >= GameData.MaxLevel) p.Xp = 0;
        }

        // ----------------------------------------------------------------- helpers

        static bool InVillage(Vec2 p) => p.Length < WorldMap.VillageRadius;

        static void ApplyLevel(Entity p)
        {
            p.MaxHp = p.Hp = GameData.PlayerHp(p.Level);
            p.MaxMana = GameData.PlayerMana(p.Level);
            p.Mana = p.MaxMana;
            p.Power = GameData.PlayerPower(p.Level);
        }

        static void Regen(Entity e, float fractionPerSecond, float dt)
        {
            if (e.Hp >= e.MaxHp) { e.RegenBank = 0; return; }
            e.RegenBank += e.MaxHp * fractionPerSecond * dt;
            int whole = (int)e.RegenBank;
            e.RegenBank -= whole;
            e.Hp = Math.Min(e.MaxHp, e.Hp + whole);
        }

        Entity NearestPlayer(Vec2 pos, float range)
        {
            Entity best = null;
            foreach (var e in entities)
            {
                if (!e.IsPlayer || !e.Alive || InVillage(e.Pos)) continue;
                float d = Vec2.Distance(e.Pos, pos);
                if (d < range) { range = d; best = e; }
            }
            return best;
        }

        void SpawnMob(Camp camp)
        {
            var t = GameData.Mob(camp.Kind);
            Vec2 home = camp.Count == 1 ? camp.Center
                : camp.Center + Vec2.FromAngle(rng.NextDouble() * Math.PI * 2, (float)Math.Sqrt(rng.NextDouble()) * camp.Radius * 0.85f);
            var m = Add(new Entity { Name = t.Name, Mob = t, Level = t.Level, MaxHp = t.MaxHp, Hp = t.MaxHp, Power = t.Power, Radius = t.Radius });
            m.Home = m.WanderTo = Map.Resolve(home, t.Radius);
            m.Yaw = (float)(rng.NextDouble() * Math.PI * 2);
            Place(m, m.Home);
        }

        void Respawn(Entity e)
        {
            e.Hp = e.MaxHp;
            e.Mana = e.MaxMana;
            e.State = MobState.Idle;
            e.SinceCombat = 999;
            e.WanderTo = e.Home;
            Place(e, e.IsPlayer ? VillageSpawn() : e.Home);
            Events.Add(new GameEvent(EventKind.Respawn, e.Id, e.Id));
        }

        Vec2 VillageSpawn() => Vec2.FromAngle(rng.NextDouble() * Math.PI * 2, 5f);

        static void Place(Entity e, Vec2 pos) { e.Pos = e.PrevPos = pos; }

        bool Fail(Entity p, string why)
        {
            Events.Add(new GameEvent(EventKind.Error, p.Id, p.Id, 0, false, why));
            return false;
        }

        Entity Add(Entity e)
        {
            e.Id = nextId++;
            entities.Add(e);
            byId[e.Id] = e;
            return e;
        }
    }
}
