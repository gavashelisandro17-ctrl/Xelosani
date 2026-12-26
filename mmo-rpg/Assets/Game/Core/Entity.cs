using System.Collections.Generic;

namespace Game.Core
{
    public enum MobState { Idle, Chase, Return }

    /// <summary>A player or a mob. Only <see cref="World"/> changes it; clients just read.</summary>
    public sealed class Entity
    {
        public int Id { get; internal set; }
        public string Name { get; internal set; } = "";
        public MobTemplate Mob { get; internal set; }   // null for players
        public bool IsPlayer => Mob == null;

        public Vec2 Pos { get; internal set; }
        public Vec2 PrevPos { get; internal set; }      // last tick, for smooth drawing
        public float Air { get; internal set; }         // jump height above the ground
        public float PrevAir { get; internal set; }
        public float Yaw { get; internal set; }
        public float Radius { get; internal set; }

        public int Level { get; internal set; } = 1;
        public int Xp { get; internal set; }
        public int Hp { get; internal set; }
        public int MaxHp { get; internal set; }
        public float Mana { get; internal set; }
        public int MaxMana { get; internal set; }
        public int Power { get; internal set; }
        public bool Alive => Hp > 0;
        public float RespawnIn { get; internal set; }

        public int QuestIndex { get; internal set; }
        public int QuestCount { get; internal set; }
        public Quest Quest => IsPlayer && QuestIndex < GameData.Quests.Length ? GameData.Quests[QuestIndex] : null;

        internal readonly float[] Cooldowns = new float[GameData.Abilities.Length];
        public float Cooldown(AbilityId a) => Cooldowns[(int)a];

        internal Vec2 MoveInput, Home, WanderTo;
        internal float AirSpeed, SinceCombat = 999, RegenBank, AttackTimer, StateTimer;
        internal MobState State;
        internal int TargetId;
        internal readonly HashSet<int> Attackers = new HashSet<int>();
    }
}
