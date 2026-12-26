using System;
using System.Collections.Generic;
using UnityEngine;

namespace Game.Client
{
    /// <summary>Builds placeholder models from primitives. Replace with real models in a later step.</summary>
    public static class Shapes
    {
        // CreatePrimitive needs these classes; naming them keeps them in stripped builds.
        static readonly Type[] Keep = { typeof(BoxCollider), typeof(SphereCollider), typeof(CapsuleCollider), typeof(MeshCollider) };
        static readonly Dictionary<Color, Material> cache = new Dictionary<Color, Material>();

        // Materials do not survive leaving Play mode, but statics can.
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        static void Reset() { cache.Clear(); GC.KeepAlive(Keep); }

        public static Transform Pivot(Transform parent, Vector3 pos, string name = "Pivot")
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = pos;
            return t;
        }

        public static Transform Add(PrimitiveType type, Transform parent, Vector3 pos, Vector3 scale, Color color, Vector3 euler = default)
        {
            var go = GameObject.CreatePrimitive(type);
            UnityEngine.Object.Destroy(go.GetComponent<Collider>());     // the simulation does the collisions
            var t = go.transform;
            t.SetParent(parent, false);
            t.localPosition = pos;
            t.localScale = scale;
            t.localEulerAngles = euler;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Colored(r.sharedMaterial, color);
            return t;
        }

        static Material Colored(Material source, Color color)
        {
            if (!cache.TryGetValue(color, out var m)) cache[color] = m = new Material(source) { color = color };
            return m;
        }

        /// <summary>The render pipeline's default material, without a tint.</summary>
        public static Material NewDefaultMaterial()
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Quad);
            var m = new Material(go.GetComponent<Renderer>().sharedMaterial) { color = Color.white };
            go.SetActive(false);
            UnityEngine.Object.Destroy(go);
            return m;
        }
    }
}
