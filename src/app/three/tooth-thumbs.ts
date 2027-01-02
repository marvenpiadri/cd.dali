import type * as T from 'three';
import { load, partGeometry } from './jaw-scene';

/** Tint for the part of the tooth each condition touches: [share of the height counted from the crown tip, colour]. */
const TINT: Record<string, { from: 'crown' | 'root' | 'all'; share: number; color: number; metal?: boolean }> = {
  caries: { from: 'crown', share: 0.4, color: 0x5b2a16 },
  composite: { from: 'crown', share: 0.3, color: 0x9fb4c9 },
  crown: { from: 'crown', share: 0.55, color: 0xe3b04b, metal: true },
  veneer: { from: 'crown', share: 0.55, color: 0xf0c9d2 },
  endo: { from: 'root', share: 0.55, color: 0xff6a3d },
  implant: { from: 'all', share: 1, color: 0xb8bcc4, metal: true },
};
const ENAMEL = 0xefe9dc;

/** Renders the real tooth meshes (same ones as the 3D jaw) into small images, one WebGL context for all of them. */
export async function toothThumbs(): Promise<(fdi: number, condition: string) => string> {
  const [THREE, env, d] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'), load()]);
  const W = 180, H = 330, canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping;
  const pm = new THREE.PMREMGenerator(r), scene = new THREE.Scene();
  scene.environment = pm.fromScene(new env.RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-2, -3, 2); scene.add(key);
  const teeth = d.parts.filter((p) => p.group === 'tooth' && p.fdi);
  const tallest = Math.max(...teeth.map((p) => p.hi[2] - p.lo[2]));
  const halfH = tallest * 0.55, halfW = (halfH * W) / H, cam = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -500, 500);
  const mid = teeth.map((p) => [(p.lo[0] + p.hi[0]) / 2, (p.lo[1] + p.hi[1]) / 2]);
  const arch = [mid.reduce((a, m) => a + m[0], 0) / mid.length, mid.reduce((a, m) => a + m[1], 0) / mid.length]; // arch centre: teeth are viewed from outside, looking at the cheek/lip side
  const cache = new Map<string, string>();
  return (fdi, condition) => {
    const k = fdi + condition, hit = cache.get(k); if (hit) return hit;
    const p = teeth.find((t) => t.fdi === fdi); if (!p) return '';
    const g = partGeometry(THREE as typeof T, d, p), bb = g.boundingBox as T.Box3, c = bb.getCenter(new THREE.Vector3());
    const upper = fdi < 30, tip = upper ? bb.min.z : bb.max.z, h = bb.max.z - bb.min.z, tint = TINT[condition];
    const col = new Float32Array(g.getAttribute('position').count * 3), base = new THREE.Color(ENAMEL), alt = new THREE.Color(tint?.color ?? ENAMEL);
    for (let i = 0; i < col.length / 3; i++) {
      const t = Math.abs(g.getAttribute('position').getZ(i) - tip) / h; // 0 at the crown tip, 1 at the root end
      const hot = tint && (tint.from === 'all' || (tint.from === 'crown' ? t < tint.share : t > 1 - tint.share));
      (hot ? alt : base).toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: tint?.metal ? 0.3 : 0.5, metalness: tint?.metal ? 0.7 : 0 }));
    m.position.set(-c.x, -c.y, -c.z); scene.add(m);
    const o = new THREE.Vector2(c.x - arch[0], c.y - arch[1]).normalize(); cam.position.set(o.x * 300, o.y * 300, 0); cam.up.set(0, 0, 1); cam.lookAt(0, 0, 0); r.render(scene, cam);
    const url = canvas.toDataURL('image/png'); scene.remove(m); g.dispose(); (m.material as T.Material).dispose(); cache.set(k, url); return url;
  };
}
