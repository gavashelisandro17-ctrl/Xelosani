using System.Collections.Generic;
using Game.Core;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Game.Client
{
    /// <summary>
    /// Entry point. Starts by itself when you press Play in any scene: creates the world, reads input,
    /// ticks the simulation and keeps one view per entity.
    /// </summary>
    public sealed class GameRunner : MonoBehaviour
    {
        public World World { get; private set; }
        public Entity Player { get; private set; }
        public int TargetId { get; private set; }
        public Entity Target => World.Find(TargetId);

        readonly Dictionary<int, EntityView> views = new Dictionary<int, EntityView>();
        CameraRig rig;
        Hud hud;
        float accumulator;
        Vector2 pressedAt;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot() => new GameObject("Game").AddComponent<GameRunner>();

        void Awake()
        {
            // Use our own light so the game looks the same in every scene.
            foreach (var root in SceneManager.GetActiveScene().GetRootGameObjects())
                foreach (var l in root.GetComponentsInChildren<Light>()) l.enabled = false;

            World = new World(seed: 1);
            Player = World.AddPlayer("Hero");
            WorldBuilder.Build(World.Map, transform);

            foreach (var e in World.Entities)
            {
                var view = new GameObject(e.Name).AddComponent<EntityView>();
                view.transform.SetParent(transform);
                view.Init(e, World.Map);
                views[e.Id] = view;
            }

            var cam = Camera.main;
            if (cam == null)
            {
                cam = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener)).GetComponent<Camera>();
                cam.tag = "MainCamera";
            }
            rig = cam.gameObject.AddComponent<CameraRig>();
            rig.Init(views[Player.Id].transform, World.Map);
            hud = gameObject.AddComponent<Hud>();
            hud.Init(this, cam);
        }

        void Update()
        {
            ReadInput();

            accumulator += Mathf.Min(Time.deltaTime, 0.25f);
            while (accumulator >= World.TickSeconds)
            {
                World.Tick();
                accumulator -= World.TickSeconds;
            }

            foreach (var ev in World.Events)
            {
                if (views.TryGetValue(ev.Source, out var source)) source.OnSource(ev, World);
                if (views.TryGetValue(ev.Target, out var target)) target.OnTarget(ev);
                hud.OnEvent(ev);
            }
            World.Events.Clear();

            float alpha = accumulator / World.TickSeconds;
            foreach (var v in views.Values) v.Draw(alpha);

            if (Target != null && !Target.Alive) TargetId = 0;
        }

        void ReadInput()
        {
            float x = (Input.GetKey(KeyCode.D) ? 1 : 0) - (Input.GetKey(KeyCode.A) ? 1 : 0);
            float z = (Input.GetKey(KeyCode.W) ? 1 : 0) - (Input.GetKey(KeyCode.S) ? 1 : 0);
            Vector3 dir = Quaternion.Euler(0, rig.Yaw, 0) * new Vector3(x, 0, z);
            World.SetMove(Player.Id, new Vec2(dir.x, dir.z));

            if (Input.GetKeyDown(KeyCode.Space)) World.Jump(Player.Id);
            if (Input.GetKeyDown(KeyCode.Tab)) TargetId = NextTarget();
            if (Input.GetKeyDown(KeyCode.Escape)) TargetId = 0;

            // A click selects; holding and dragging does not.
            if (Input.GetMouseButtonDown(0)) pressedAt = Input.mousePosition;
            if (Input.GetMouseButtonUp(0) && ((Vector2)Input.mousePosition - pressedAt).magnitude < 8) TargetId = hud.PickAt(Input.mousePosition);

            if (Input.GetKey(KeyCode.Alpha1)) TryCast(AbilityId.Slash);          // hold to keep attacking
            if (Input.GetKeyDown(KeyCode.Alpha2)) TryCast(AbilityId.Firebolt);
            if (Input.GetKeyDown(KeyCode.Alpha3)) TryCast(AbilityId.Heal);
        }

        void TryCast(AbilityId id)
        {
            if (Target == null && id != AbilityId.Heal) TargetId = NextTarget();
            World.Cast(Player.Id, id, TargetId);
        }

        /// <summary>Nearest mob, or the next one further out when something is already selected.</summary>
        int NextTarget()
        {
            float Dist(Entity e) => Vec2.Distance(e.Pos, Player.Pos);
            var near = new List<Entity>();
            foreach (var e in World.Entities) if (!e.IsPlayer && e.Alive && Dist(e) < 30) near.Add(e);
            if (near.Count == 0) return 0;
            near.Sort((a, b) => Dist(a).CompareTo(Dist(b)));
            int i = near.FindIndex(e => e.Id == TargetId);
            return near[(i + 1) % near.Count].Id;
        }
    }
}
