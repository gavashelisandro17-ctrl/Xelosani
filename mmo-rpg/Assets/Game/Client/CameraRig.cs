using Game.Core;
using UnityEngine;

namespace Game.Client
{
    /// <summary>Third-person camera: right mouse drag (or Q/E) turns, wheel zooms.</summary>
    public sealed class CameraRig : MonoBehaviour
    {
        public float Yaw { get; private set; }
        float pitch = 22, distance = 10;
        Transform follow;
        WorldMap map;

        public void Init(Transform follow, WorldMap map) { this.follow = follow; this.map = map; }

        void LateUpdate()
        {
            if (Input.GetMouseButton(1))
            {
                Yaw += Input.GetAxis("Mouse X") * 4f;
                pitch = Mathf.Clamp(pitch - Input.GetAxis("Mouse Y") * 3f, -5f, 75f);
            }
            Yaw += ((Input.GetKey(KeyCode.E) ? 1 : 0) - (Input.GetKey(KeyCode.Q) ? 1 : 0)) * 110f * Time.deltaTime;
            distance = Mathf.Clamp(distance - Mathf.Clamp(Input.mouseScrollDelta.y, -3f, 3f), 4f, 20f);

            Vector3 focus = follow.position + Vector3.up * 1.7f;
            Vector3 pos = focus + Quaternion.Euler(pitch, Yaw, 0) * Vector3.back * distance;
            pos.y = Mathf.Max(pos.y, map.Height(new Vec2(pos.x, pos.z)) + 0.5f);   // never below the ground
            transform.position = pos;
            transform.rotation = Quaternion.LookRotation(focus - pos);
        }
    }
}
