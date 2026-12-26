using System;

namespace Game.Core
{
    public enum AbilityId { Slash, Firebolt, Heal }

    public sealed class Ability
    {
        public string Name = "";
        public float Range, Cooldown, Multiplier, HealFraction;
        public int ManaCost;
        public bool IsHeal => HealFraction > 0;
    }

    public enum MobKind { Slime, Wolf, Golem }

    public sealed class MobTemplate
    {
        public MobKind Kind;
        public string Name = "";
        public int Level, MaxHp, Power, Xp;
        public float Speed, Radius, AggroRange, AttackInterval, RespawnSeconds;
    }

    public sealed class Camp
    {
        public MobKind Kind; public Vec2 Center; public float Radius; public int Count;
    }

    public sealed class Quest
    {
        public string Title = "", Hint = "";
        public MobKind Target; public int Count, RewardXp;
    }

    /// <summary>All balance numbers live here. Change these to tune the game.</summary>
    public static class GameData
    {
        public const int MaxLevel = 20;
        public const float PlayerSpeed = 6f, PlayerRadius = 0.4f, JumpSpeed = 7f, Gravity = 20f;
        public const float PlayerRespawnSeconds = 5f, LeashDistance = 26f, OutOfCombatSeconds = 5f;

        // Order matches AbilityId.
        public static readonly Ability[] Abilities =
        {
            new Ability { Name = "Slash",    Range = 2.5f, Cooldown = 0.7f, Multiplier = 1f },
            new Ability { Name = "Firebolt", Range = 18f,  Cooldown = 3f,   Multiplier = 2.2f, ManaCost = 12 },
            new Ability { Name = "Heal",     Cooldown = 9f, HealFraction = 0.35f, ManaCost = 20 },
        };

        // Order matches MobKind.
        public static readonly MobTemplate[] Mobs =
        {
            new MobTemplate { Kind = MobKind.Slime, Name = "Green Slime", Level = 1, MaxHp = 55, Power = 6, Xp = 20,
                Speed = 2.5f, Radius = 0.6f, AggroRange = 5f, AttackInterval = 1.6f, RespawnSeconds = 12 },
            new MobTemplate { Kind = MobKind.Wolf, Name = "Forest Wolf", Level = 3, MaxHp = 150, Power = 11, Xp = 45,
                Speed = 5.2f, Radius = 0.7f, AggroRange = 9f, AttackInterval = 1.5f, RespawnSeconds = 18 },
            new MobTemplate { Kind = MobKind.Golem, Name = "Stone Golem", Level = 6, MaxHp = 1100, Power = 26, Xp = 300,
                Speed = 3.2f, Radius = 1.5f, AggroRange = 11f, AttackInterval = 2.2f, RespawnSeconds = 60 },
        };

        public static readonly Camp[] Camps =
        {
            new Camp { Kind = MobKind.Slime, Center = new Vec2(38, 24),  Radius = 12, Count = 7 },
            new Camp { Kind = MobKind.Wolf,  Center = new Vec2(-58, 8),  Radius = 15, Count = 6 },
            new Camp { Kind = MobKind.Golem, Center = new Vec2(-5, 78),  Radius = 13, Count = 1 },
        };

        public static readonly Quest[] Quests =
        {
            new Quest { Title = "Slime Trouble", Hint = "Slimes gather north-east of the village.", Target = MobKind.Slime, Count = 8, RewardXp = 100 },
            new Quest { Title = "The Wolf Pack", Hint = "Wolves hunt in the western forest.", Target = MobKind.Wolf, Count = 8, RewardXp = 150 },
            new Quest { Title = "Heart of Stone", Hint = "A golem sleeps far to the north.", Target = MobKind.Golem, Count = 1, RewardXp = 400 },
        };

        public static int XpToNext(int level) => 60 * level;
        public static int PlayerHp(int level) => 100 + 20 * (level - 1);
        public static int PlayerMana(int level) => 50 + 8 * (level - 1);
        public static int PlayerPower(int level) => 10 + 3 * (level - 1);
        public static MobTemplate Mob(MobKind k) => Mobs[(int)k];
        public static Ability Get(AbilityId a) => Abilities[(int)a];
    }
}
