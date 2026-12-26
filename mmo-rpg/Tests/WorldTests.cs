using System;
using System.Linq;
using Game.Core;
using Xunit;

public class WorldTests
{
    static void Run(World w, float seconds) { for (float t = 0; t < seconds; t += World.TickSeconds) w.Tick(); }

    static Entity Nearest(World w, Entity p, MobKind k) => w.Entities
        .Where(e => !e.IsPlayer && e.Alive && e.Mob.Kind == k)
        .OrderBy(e => Vec2.Distance(e.Pos, p.Pos)).FirstOrDefault();

    /// Walks to a mob like a simple human would, side-stepping when an obstacle blocks the way.
    static void WalkTo(World w, Entity p, Vec2 to)
    {
        Vec2 dir = (to - p.Pos).Normalized;
        foreach (var o in w.Map.Props)
        {
            Vec2 rel = o.Pos - p.Pos;
            float ahead = rel.X * dir.X + rel.Z * dir.Z, side = rel.X * dir.Z - rel.Z * dir.X;
            if (ahead > 0 && ahead < o.Radius + 2 && Math.Abs(side) < o.Radius + 0.6f)
            {
                float s = side > 0 ? -1 : 1;
                dir = (dir + new Vec2(dir.Z, -dir.X) * (s * 1.5f)).Normalized;
                break;
            }
        }
        w.SetMove(p.Id, dir);
    }

    [Theory]
    [InlineData(1)] [InlineData(2)] [InlineData(3)] [InlineData(4)] [InlineData(5)]
    public void A_player_can_finish_every_quest(int seed)
    {
        var w = new World(seed);
        var p = w.AddPlayer("Bot");
        int deaths = 0; float time = 0;
        while (p.Quest != null && time < 1500)
        {
            time += World.TickSeconds;
            var m = Nearest(w, p, p.Quest.Target);
            bool resting = p.Hp < p.MaxHp * 0.8f && (m == null || Vec2.Distance(m.Pos, p.Pos) > 14);
            if (m == null || resting) w.SetMove(p.Id, Vec2.Zero);
            else
            {
                float gap = Vec2.Distance(m.Pos, p.Pos) - m.Radius;
                if (gap > 2f) WalkTo(w, p, m.Pos); else w.SetMove(p.Id, Vec2.Zero);
                if (p.Hp < p.MaxHp * 0.5f) w.Cast(p.Id, AbilityId.Heal, 0);
                if (gap < 18 && p.Mana >= 32) w.Cast(p.Id, AbilityId.Firebolt, m.Id);
                if (gap < 2.5f) w.Cast(p.Id, AbilityId.Slash, m.Id);
            }
            w.Tick();
            deaths += w.Events.Count(e => e.Kind == EventKind.Death && e.Target == p.Id);
            w.Events.Clear();
        }
        Assert.True(p.Quest == null, $"stuck on '{p.Quest?.Title}' at level {p.Level}, {deaths} deaths, pos {p.Pos.X:0},{p.Pos.Z:0}");
        Assert.True(deaths <= 3, $"too hard: {deaths} deaths");
        Assert.InRange(time, 60, 900);
        Console.WriteLine($"seed {seed}: {time:0}s, level {p.Level}, {deaths} deaths");
    }

    [Fact]
    public void Commands_from_a_cheating_client_are_limited()
    {
        var w = new World();
        var p = w.AddPlayer("A");
        w.Tick();
        w.SetMove(p.Id, new Vec2(1000, 0));
        w.Tick();
        Assert.True(Vec2.Distance(p.PrevPos, p.Pos) <= GameData.PlayerSpeed * World.TickSeconds * 1.01f);
        w.SetMove(p.Id, new Vec2(float.NaN, 0));
        w.Tick();
        Assert.False(float.IsNaN(p.Pos.X));

        var far = Nearest(w, p, MobKind.Golem);
        Assert.False(w.Cast(p.Id, AbilityId.Firebolt, far.Id));
        Assert.False(w.Cast(p.Id, (AbilityId)99, far.Id));
        Assert.False(w.Cast(p.Id, AbilityId.Slash, p.Id));
        Assert.Equal(far.MaxHp, far.Hp);
        Assert.True(w.Cast(p.Id, AbilityId.Heal, 0));
        Assert.False(w.Cast(p.Id, AbilityId.Heal, 0));   // cooldown
    }

    [Fact]
    public void Nobody_ends_up_inside_an_obstacle_or_outside_the_world()
    {
        var w = new World(7);
        var p = w.AddPlayer("A");
        var rng = new Random(1);
        for (int i = 0; i < 20000; i++)
        {
            if (i % 60 == 0) w.SetMove(p.Id, Vec2.FromAngle(rng.NextDouble() * 6.28, 1));
            w.Tick();
            Assert.True(p.Pos.Length <= WorldMap.PlayableRadius + 0.01f);
            foreach (var o in w.Map.Props) Assert.True(Vec2.Distance(p.Pos, o.Pos) >= o.Radius + p.Radius - 0.02f);
        }
    }

    [Fact]
    public void A_dead_player_returns_to_the_village_and_mobs_go_home()
    {
        var w = new World();
        var p = w.AddPlayer("A");
        for (int i = 0; i < 30 * 120 && p.Alive; i++) { WalkTo(w, p, Nearest(w, p, MobKind.Golem).Pos); w.Tick(); }
        Assert.False(p.Alive);
        w.SetMove(p.Id, Vec2.Zero);
        Run(w, 30);
        Assert.True(p.Alive);
        Assert.True(p.Pos.Length < WorldMap.VillageRadius);
        var g = Nearest(w, p, MobKind.Golem);
        Assert.True(Vec2.Distance(g.Pos, GameData.Camps[2].Center) < 6);
        Assert.Equal(g.MaxHp, g.Hp);
    }

    [Fact]
    public void Two_players_share_credit_and_can_leave()
    {
        var w = new World();
        Entity a = w.AddPlayer("A"), b = w.AddPlayer("B");
        var m = Nearest(w, a, MobKind.Slime);
        for (int i = 0; i < 30 * 60 && m.Alive; i++)
        {
            foreach (var p in new[] { a, b })
            {
                if (Vec2.Distance(p.Pos, m.Pos) > 2.5f) WalkTo(w, p, m.Pos); else w.SetMove(p.Id, Vec2.Zero);
                if (Vec2.Distance(a.Pos, m.Pos) < 3 && Vec2.Distance(b.Pos, m.Pos) < 3) w.Cast(p.Id, AbilityId.Slash, m.Id);
            }
            w.Tick();
        }
        Assert.False(m.Alive);
        Assert.Equal(1, a.QuestCount);
        Assert.Equal(1, b.QuestCount);
        w.RemovePlayer(b.Id);
        Run(w, 5);
        Assert.Null(w.Find(b.Id));
    }
}
