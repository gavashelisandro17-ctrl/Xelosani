using Game.Core;
using UnityEngine;
using UnityEngine.Rendering;

namespace Game.Client
{
    /// <summary>Turns the map data into something visible: ground, water, trees, houses and light.</summary>
    public static class WorldBuilder
    {
        const float Half = 130f;     // the ground reaches past the playable edge, into the mountains
        const int Cells = 200;       // 201 x 201 vertices, below the 65k limit of a 16-bit mesh

        public static void Build(WorldMap map, Transform parent)
        {
            Lighting(parent);
            Ground(map, parent);
            var props = Shapes.Pivot(parent, Vector3.zero, "Props");
            foreach (var p in map.Props) Place(p, map, props);
        }

        static void Lighting(Transform parent)
        {
            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.transform.SetParent(parent);
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.93f, 0.8f);
            sun.intensity = 1.1f;
            sun.shadows = LightShadows.Soft;
            sun.transform.rotation = Quaternion.Euler(42, -35, 0);
            RenderSettings.sun = sun;
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.45f, 0.5f, 0.58f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = new Color(0.72f, 0.81f, 0.88f);
            RenderSettings.fogStartDistance = 60;
            RenderSettings.fogEndDistance = 230;
            QualitySettings.shadowDistance = 70;
        }

        static void Ground(WorldMap map, Transform parent)
        {
            int n = Cells + 1;
            var verts = new Vector3[n * n];
            var uvs = new Vector2[n * n];
            var tris = new int[Cells * Cells * 6];
            for (int z = 0, i = 0; z < n; z++)
                for (int x = 0; x < n; x++, i++)
                {
                    float u = x / (float)Cells, v = z / (float)Cells;
                    var p = new Vec2(Mathf.Lerp(-Half, Half, u), Mathf.Lerp(-Half, Half, v));
                    verts[i] = new Vector3(p.X, map.Height(p), p.Z);
                    uvs[i] = new Vector2(u, v);
                }
            for (int z = 0, t = 0; z < Cells; z++)
                for (int x = 0; x < Cells; x++)
                {
                    int a = z * n + x;
                    tris[t++] = a; tris[t++] = a + n; tris[t++] = a + 1;
                    tris[t++] = a + 1; tris[t++] = a + n; tris[t++] = a + n + 1;
                }
            var mesh = new Mesh { name = "Ground", vertices = verts, uv = uvs, triangles = tris };
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            var go = new GameObject("Ground", typeof(MeshFilter), typeof(MeshRenderer));
            go.transform.SetParent(parent);
            go.GetComponent<MeshFilter>().sharedMesh = mesh;
            var mat = Shapes.NewDefaultMaterial();
            mat.mainTexture = Paint(map);
            if (mat.HasProperty("_Glossiness")) mat.SetFloat("_Glossiness", 0);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0);
            go.GetComponent<MeshRenderer>().sharedMaterial = mat;
        }

        static Texture2D Paint(WorldMap map)
        {
            const int size = 512;
            Color grass = new Color(0.33f, 0.52f, 0.22f), meadow = new Color(0.47f, 0.6f, 0.27f), dirt = new Color(0.52f, 0.42f, 0.29f),
                  sand = new Color(0.76f, 0.69f, 0.48f), stone = new Color(0.46f, 0.45f, 0.44f);
            var px = new Color[size * size];
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    var p = new Vec2(Mathf.Lerp(-Half, Half, (x + 0.5f) / size), Mathf.Lerp(-Half, Half, (y + 0.5f) / size));
                    float noise = Mathf.PerlinNoise(p.X * 0.08f + 200, p.Z * 0.08f + 200), fine = Mathf.PerlinNoise(p.X * 0.9f + 300, p.Z * 0.9f + 300);
                    Color c = Color.Lerp(grass, meadow, noise);
                    c = Color.Lerp(c, dirt, Mathf.InverseLerp(11, 7, p.Length + noise * 3));               // village square
                    foreach (var camp in GameData.Camps)                                                   // paths to the camps
                        c = Color.Lerp(c, dirt, Mathf.InverseLerp(2.4f, 1.2f, PathDistance(p, camp.Center) + noise) * 0.85f);
                    c = Color.Lerp(c, sand, Mathf.InverseLerp(WorldMap.LakeRadius * 1.4f, WorldMap.LakeRadius * 1.15f, Vec2.Distance(p, WorldMap.LakePos) + noise * 2));
                    c = Color.Lerp(c, stone, Mathf.InverseLerp(98, 110, p.Length + noise * 6));
                    px[y * size + x] = c * (0.9f + 0.2f * fine);
                }
            var tex = new Texture2D(size, size) { wrapMode = TextureWrapMode.Clamp };
            tex.SetPixels(px);
            tex.Apply();
            return tex;
        }

        static float PathDistance(Vec2 p, Vec2 end)
        {
            float t = Mathf.Clamp01((p.X * end.X + p.Z * end.Z) / (end.X * end.X + end.Z * end.Z));
            return Vec2.Distance(p, end * t);
        }

        static void Place(Prop p, WorldMap map, Transform parent)
        {
            var t = Shapes.Pivot(parent, new Vector3(p.Pos.X, map.Height(p.Pos), p.Pos.Z), p.Kind.ToString());
            t.localRotation = Quaternion.Euler(0, p.Yaw * Mathf.Rad2Deg, 0);
            t.localScale = Vector3.one * p.Scale;
            Color wood = new Color(0.36f, 0.25f, 0.16f), stone = new Color(0.5f, 0.5f, 0.5f);
            switch (p.Kind)
            {
                case PropKind.Tree:
                    Shapes.Add(PrimitiveType.Cylinder, t, new Vector3(0, 1.3f, 0), new Vector3(0.5f, 1.5f, 0.5f), wood);
                    Shapes.Add(PrimitiveType.Sphere, t, new Vector3(0, 3.4f, 0), new Vector3(3.2f, 2.6f, 3.2f), new Color(0.2f, 0.42f, 0.19f));
                    Shapes.Add(PrimitiveType.Sphere, t, new Vector3(0.3f, 4.7f, 0.1f), new Vector3(2.2f, 2.1f, 2.2f), new Color(0.27f, 0.5f, 0.22f));
                    break;
                case PropKind.Rock:
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, 0.4f, 0), new Vector3(1.5f, 1.3f, 1.3f), stone, new Vector3(12, 0, 18));
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0.5f, 0.2f, 0.3f), new Vector3(0.9f, 0.9f, 0.9f), stone, new Vector3(30, 40, 5));
                    break;
                case PropKind.House:
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, 1.4f, 0), new Vector3(4.6f, 3f, 4.2f), new Color(0.82f, 0.75f, 0.62f));
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, 2.9f, 0), new Vector3(5f, 3.1f, 3.1f), new Color(0.6f, 0.27f, 0.2f), new Vector3(45, 0, 0));
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, 1f, 2.1f), new Vector3(1f, 2f, 0.15f), wood);
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(1.5f, 1.6f, 2.1f), new Vector3(0.8f, 0.8f, 0.12f), new Color(1f, 0.85f, 0.45f));
                    break;
                case PropKind.Well:
                    Shapes.Add(PrimitiveType.Cylinder, t, new Vector3(0, 0.45f, 0), new Vector3(2.6f, 0.5f, 2.6f), stone);
                    Shapes.Add(PrimitiveType.Cylinder, t, new Vector3(0, 0.9f, 0), new Vector3(2f, 0.08f, 2f), new Color(0.2f, 0.4f, 0.6f));
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(-1.1f, 1.5f, 0), new Vector3(0.18f, 2.4f, 0.18f), wood);
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(1.1f, 1.5f, 0), new Vector3(0.18f, 2.4f, 0.18f), wood);
                    Shapes.Add(PrimitiveType.Cube, t, new Vector3(0, 2.8f, 0), new Vector3(3f, 0.2f, 1.8f), new Color(0.6f, 0.27f, 0.2f));
                    break;
                case PropKind.Lake:
                    float size = WorldMap.LakeRadius * 2.4f;
                    t.position = new Vector3(p.Pos.X, WorldMap.WaterLevel, p.Pos.Z);
                    Shapes.Add(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(size, 0.02f, size), new Color(0.17f, 0.42f, 0.58f));
                    break;
            }
        }
    }
}
