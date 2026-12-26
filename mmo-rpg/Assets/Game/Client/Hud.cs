using System.Collections.Generic;
using Game.Core;
using UnityEngine;

namespace Game.Client
{
    /// <summary>All on-screen UI. Laid out for a 1080 px high screen and scaled to fit.</summary>
    public sealed class Hud : MonoBehaviour
    {
        sealed class Floater { public Vector3 Pos; public string Text; public Color Color; public float Age; public int Size; }

        static readonly Color Panel = new Color(0.07f, 0.08f, 0.11f, 0.78f), Gold = new Color(1f, 0.83f, 0.35f),
            Red = new Color(0.8f, 0.2f, 0.2f), Blue = new Color(0.22f, 0.45f, 0.85f), Green = new Color(0.4f, 0.95f, 0.45f);

        GameRunner game;
        Camera cam;
        GUIStyle style;
        readonly List<Floater> floaters = new List<Floater>();
        string message = "";
        Color messageColor;
        float messageTime;

        float Scale => Screen.height / 1080f;
        float W => Screen.width / Scale;

        public void Init(GameRunner game, Camera cam)
        {
            this.game = game;
            this.cam = cam;
            Say("Welcome! Follow the dirt paths out of the village.", Gold, 6);
        }

        public void OnEvent(GameEvent ev)
        {
            var t = game.World.Find(ev.Target);
            int me = game.Player.Id;
            switch (ev.Kind)
            {
                case EventKind.Damage: Float(t, ev.Amount + (ev.Crit ? "!" : ""), ev.Target == me ? Red : ev.Crit ? Gold : Color.white, ev.Crit ? 40 : 28); break;
                case EventKind.Heal: Float(t, "+" + ev.Amount, Green, 28); break;
                case EventKind.Error: if (ev.Target == me) Say(ev.Text, Red, 1.5f); break;
                case EventKind.LevelUp: if (ev.Target == me) Say("Level " + ev.Amount + "!", Gold, 3); break;
                case EventKind.QuestDone: if (ev.Target == me) Say("Quest complete: " + ev.Text, Gold, 4); break;
            }
        }

        void Say(string text, Color color, float seconds) { message = text; messageColor = color; messageTime = seconds; }

        void Float(Entity e, string text, Color color, int size)
        {
            if (e != null) floaters.Add(new Floater { Pos = Head(e) + Random.insideUnitSphere * 0.4f, Text = text, Color = color, Size = size });
        }

        void Update()
        {
            messageTime -= Time.deltaTime;
            foreach (var f in floaters) f.Age += Time.deltaTime;
            floaters.RemoveAll(f => f.Age > 1);
        }

        /// <summary>The mob under the mouse, or 0.</summary>
        public int PickAt(Vector2 mouse)
        {
            int best = 0;
            float bestDistance = float.MaxValue;
            foreach (var e in game.World.Entities)
            {
                if (e.IsPlayer || !e.Alive) continue;
                Vector3 middle = (Head(e) + Ground(e)) / 2;
                Vector3 s = cam.WorldToScreenPoint(middle);
                if (s.z <= 0) continue;
                float reach = Mathf.Max(30 * Scale, (cam.WorldToScreenPoint(middle + cam.transform.up * (e.Radius + 0.4f)) - s).magnitude);
                if (((Vector2)s - mouse).magnitude < reach && s.z < bestDistance) { bestDistance = s.z; best = e.Id; }
            }
            return best;
        }

        Vector3 Ground(Entity e) => new Vector3(e.Pos.X, game.World.Map.Height(e.Pos) + e.Air, e.Pos.Z);
        Vector3 Head(Entity e) => Ground(e) + Vector3.up * (e.IsPlayer ? 2.1f : e.Mob.Kind == MobKind.Golem ? 4.5f : e.Mob.Kind == MobKind.Wolf ? 1.7f : 1.3f);

        // ------------------------------------------------------------------- drawing

        void OnGUI()
        {
            if (Event.current.type != EventType.Repaint) return;
            if (style == null) style = new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold, wordWrap = false, clipping = TextClipping.Overflow };
            GUI.matrix = Matrix4x4.Scale(new Vector3(Scale, Scale, 1));

            foreach (var e in game.World.Entities) if (!e.IsPlayer && e.Alive) NamePlate(e);
            foreach (var f in floaters)
                if (Project(f.Pos + Vector3.up * f.Age * 1.2f, 200, out var s))
                    Label(new Rect(s.x - 100, s.y - 20, 200, 40), f.Text, f.Size, new Color(f.Color.r, f.Color.g, f.Color.b, 1 - f.Age * f.Age), TextAnchor.MiddleCenter);

            var p = game.Player;
            Box(new Rect(24, 24, 350, 122), Panel);
            Label(new Rect(40, 30, 320, 32), p.Name + "   Level " + p.Level, 22, Color.white);
            Bar(new Rect(40, 66, 318, 26), p.Hp / (float)p.MaxHp, Red, p.Hp + " / " + p.MaxHp);
            Bar(new Rect(40, 98, 318, 22), p.Mana / p.MaxMana, Blue, (int)p.Mana + " / " + p.MaxMana);
            bool max = p.Level >= GameData.MaxLevel;
            Bar(new Rect(40, 126, 318, 10), max ? 1 : p.Xp / (float)GameData.XpToNext(p.Level), Gold, "");

            var t = game.Target;
            if (t != null)
            {
                Box(new Rect(W / 2 - 190, 24, 380, 76), Panel);
                Label(new Rect(W / 2 - 180, 28, 360, 32), t.Name + "   Level " + t.Level, 20, LevelColor(t), TextAnchor.MiddleCenter);
                Bar(new Rect(W / 2 - 172, 62, 344, 24), t.Hp / (float)t.MaxHp, Red, t.Hp + " / " + t.MaxHp);
            }

            QuestTracker(p);
            for (int i = 0; i < GameData.Abilities.Length; i++) AbilityButton(p, i);
            Label(new Rect(24, 1036, 1200, 28), "WASD move   Space jump   Right mouse / Q E camera   Wheel zoom   Tab or click target   1 2 3 abilities", 16, new Color(1, 1, 1, 0.75f));

            if (!p.Alive)
            {
                Box(new Rect(0, 0, W, 1080), new Color(0.25f, 0, 0, 0.45f));
                Label(new Rect(0, 420, W, 80), "You have fallen", 60, Color.white, TextAnchor.MiddleCenter);
                Label(new Rect(0, 500, W, 40), "Returning to the village in " + Mathf.CeilToInt(Mathf.Max(0, p.RespawnIn)), 26, Color.white, TextAnchor.MiddleCenter);
            }
            else if (messageTime > 0)
                Label(new Rect(0, 220, W, 50), message, 32, messageColor, TextAnchor.MiddleCenter);
        }

        void QuestTracker(Entity p)
        {
            var q = p.Quest;
            var r = new Rect(W - 424, 24, 400, 122);
            Box(r, Panel);
            if (q == null)
            {
                Label(new Rect(r.x + 16, r.y + 10, 370, 30), "All quests complete", 22, Gold);
                Label(new Rect(r.x + 16, r.y + 46, 370, 26), "The village is safe. More is coming.", 17, Color.white);
                return;
            }
            Label(new Rect(r.x + 16, r.y + 8, 370, 30), q.Title, 22, Gold);
            Label(new Rect(r.x + 16, r.y + 42, 370, 26), GameData.Mob(q.Target).Name + "  " + p.QuestCount + " / " + q.Count, 19, Color.white);
            Label(new Rect(r.x + 16, r.y + 76, 370, 26), q.Hint, 16, new Color(0.8f, 0.82f, 0.86f));
        }

        void AbilityButton(Entity p, int i)
        {
            var a = GameData.Abilities[i];
            const float size = 96;
            var r = new Rect(W / 2 - 160 + i * 112, 930, size, size);
            float cd = p.Cooldown((AbilityId)i);
            bool usable = p.Alive && p.Mana >= a.ManaCost;
            Box(r, Panel);
            Label(new Rect(r.x + 8, r.y + 4, 40, 26), (i + 1).ToString(), 18, Gold);
            Label(new Rect(r.x, r.y + 32, size, 30), a.Name, 18, usable ? Color.white : new Color(0.5f, 0.5f, 0.55f), TextAnchor.MiddleCenter);
            if (a.ManaCost > 0) Label(new Rect(r.x, r.y + 64, size, 26), a.ManaCost + " mana", 14, new Color(0.55f, 0.72f, 1f), TextAnchor.MiddleCenter);
            if (cd <= 0) return;
            float h = size * cd / a.Cooldown;
            Box(new Rect(r.x, r.yMax - h, size, h), new Color(0, 0, 0, 0.6f));
            if (a.Cooldown > 1) Label(r, Mathf.CeilToInt(cd).ToString(), 40, Color.white, TextAnchor.MiddleCenter);
        }

        void NamePlate(Entity e)
        {
            bool selected = e.Id == game.TargetId;
            if (!Project(Head(e), selected ? 60 : 32, out var s)) return;
            Label(new Rect(s.x - 120, s.y - 36, 240, 24), (selected ? "> " : "") + e.Name + (selected ? " <" : ""), selected ? 20 : 16, LevelColor(e), TextAnchor.MiddleCenter);
            if (selected || e.Hp < e.MaxHp) Bar(new Rect(s.x - 50, s.y - 10, 100, 9), e.Hp / (float)e.MaxHp, Red, "");
        }

        /// <summary>Red names are dangerous, white are fair, grey are easy.</summary>
        Color LevelColor(Entity e)
        {
            int d = e.Level - game.Player.Level;
            return d >= 2 ? new Color(1f, 0.4f, 0.35f) : d >= -1 ? Color.white : new Color(0.7f, 0.7f, 0.7f);
        }

        bool Project(Vector3 world, float maxDistance, out Vector2 gui)
        {
            Vector3 s = cam.WorldToScreenPoint(world);
            gui = new Vector2(s.x / Scale, (Screen.height - s.y) / Scale);
            return s.z > 0 && s.z < maxDistance;
        }

        void Label(Rect r, string text, int size, Color color, TextAnchor anchor = TextAnchor.MiddleLeft)
        {
            style.fontSize = size;
            style.alignment = anchor;
            style.normal.textColor = new Color(0, 0, 0, color.a * 0.8f);
            GUI.Label(new Rect(r.x + 1.5f, r.y + 1.5f, r.width, r.height), text, style);
            style.normal.textColor = color;
            GUI.Label(r, text, style);
        }

        static void Box(Rect r, Color color)
        {
            GUI.color = color;
            GUI.DrawTexture(r, Texture2D.whiteTexture);
            GUI.color = Color.white;
        }

        void Bar(Rect r, float fill, Color color, string text)
        {
            Box(r, new Color(0, 0, 0, 0.6f));
            Box(new Rect(r.x, r.y, r.width * Mathf.Clamp01(fill), r.height), color);
            if (text != "") Label(r, text, 16, Color.white, TextAnchor.MiddleCenter);
        }
    }
}
