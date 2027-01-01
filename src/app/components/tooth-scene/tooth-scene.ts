import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import type * as THREE from 'three';

export type ToothMode = 'anatomy' | 'decay' | 'root-canal' | 'implant' | 'crown' | 'veneer' | 'wisdom';

/** What is visible at each stage. Colours are hex; null hides the part. */
interface State {
  cut?: boolean; // remove the front half to show the inside
  tooth?: boolean; // natural tooth present
  gumBone?: boolean;
  enamel?: boolean;
  pulp?: number | null;
  decay?: number; // radius of the carious cavity
  filling?: number; // radius of the filling
  cap?: boolean; // ceramic crown over the tooth
  prep?: boolean; // tooth reduced for a crown
  screw?: boolean;
  abutment?: boolean;
  veneer?: boolean;
  tilt?: number; // radians, for an impacted wisdom tooth
  lift?: number;
  socket?: boolean;
}

export const TOOTH_STAGES: Record<ToothMode, State[]> = {
  anatomy: [{tooth: true}, {tooth: true, cut: true, pulp: 0xd9534f}, {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f}],
  decay: [
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, decay: 0.3},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, decay: 0.55},
    {tooth: true, cut: true, gumBone: true, pulp: 0x7a1f24, decay: 0.85},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, filling: 0.55},
  ],
  'root-canal': [
    {tooth: true, cut: true, gumBone: true, pulp: 0x6b2226},
    {tooth: true, cut: true, gumBone: true, pulp: 0x1d2b33},
    {tooth: true, cut: true, gumBone: true, pulp: 0xf0b3ad},
    {tooth: true, cut: true, gumBone: true, pulp: 0xf0b3ad, cap: true},
  ],
  implant: [
    {cut: true, gumBone: true},
    {cut: true, gumBone: true, screw: true},
    {cut: true, gumBone: true, screw: true, abutment: true},
    {cut: true, gumBone: true, screw: true, abutment: true, cap: true},
  ],
  crown: [
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, decay: 0.7},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, prep: true},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, prep: true, cap: true},
  ],
  veneer: [{tooth: true}, {tooth: true, enamel: false}, {tooth: true, veneer: true}],
  wisdom: [
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, tilt: 1.1},
    {tooth: true, cut: true, gumBone: true, pulp: 0xd9534f, tilt: 1.1, lift: 1.1},
    {cut: true, gumBone: true, socket: true},
  ],
};

/** Procedural cut-away tooth with gum and bone. No model files. */
@Component({
  selector: 'app-tooth-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #host class="stage" role="img" [attr.aria-label]="label()"></div>`,
  styles: `
    :host { display: block; position: relative; width: 100%; height: 100%; }
    .stage { position: absolute; inset: 0; touch-action: pan-y; cursor: grab; }
    .stage:active { cursor: grabbing; }
    .stage canvas { display: block; width: 100%; height: 100%; }
  `,
})
export class ToothSceneComponent implements OnDestroy {
  readonly mode = input.required<ToothMode>();
  readonly stage = input(0);
  readonly label = input('Modèle 3D d’une dent');
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly platform = inject(PLATFORM_ID);
  private apply: ((m: ToothMode, s: number) => void) | null = null;
  private stop: (() => void) | null = null;

  constructor() {
    effect(() => {
      const m = this.mode();
      const s = this.stage(); // read before the null check so the effect always tracks both
      this.apply?.(m, s);
    });
    afterNextRender(() => {
      if (isPlatformBrowser(this.platform)) void this.start();
    });
  }

  ngOnDestroy() {
    this.stop?.();
  }

  private async start() {
    const T = await import('three');
    const el = this.host().nativeElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new T.WebGLRenderer({antialias: true, alpha: true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 100);
    scene.add(new T.HemisphereLight(0xffffff, 0x445566, 1.2));
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 6, 8);
    scene.add(key);

    // Everything in the cut-away shares one clipping plane that removes the front half.
    const plane = new T.Plane(new T.Vector3(0, 0, -1), 0);
    const off = new T.Plane(new T.Vector3(0, 0, -1), 1e3);
    const mat = (color: number, rough = 0.4) =>
      new T.MeshStandardMaterial({color, roughness: rough, side: T.DoubleSide, clippingPlanes: [off]});
    const mats = {
      enamel: mat(0xf4efe4, 0.25), dentin: mat(0xe6d3a3), pulp: mat(0xd9534f, 0.6), gum: mat(0xe38b94, 0.55),
      bone: mat(0xcdb99a, 0.8), decay: mat(0x4a2e1c, 0.7), filling: mat(0xa9b4bb, 0.3), cap: mat(0xffffff, 0.2),
      screw: mat(0x9aa5ad, 0.35), socket: mat(0x5a1f25, 0.7),
    };
    const all = Object.values(mats);

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new T.Mesh(g, m);
      o.position.set(x, y, z);
      return o;
    };
    const crownGeo = () =>
      new T.LatheGeometry([[0, 1.75], [0.5, 1.7], [0.85, 1.5], [1.0, 1.05], [0.95, 0.65], [0.78, 0.35], [0.6, 0.2], [0, 0.2]].map(([r, y]) => new T.Vector2(r, y)), 32);
    const scaled = (o: THREE.Mesh, k: number, y: number) => {
      o.scale.setScalar(k);
      o.position.y = y;
      return o;
    };
    const rootGeo = (r: number) => new T.CylinderGeometry(r, r * 0.3, 2.1, 20, 1, false);

    const tooth = new T.Group();
    const enamel = mesh(crownGeo(), mats.enamel);
    const dentinCrown = scaled(mesh(crownGeo(), mats.dentin), 0.84, 0.1);
    const pulpCrown = scaled(mesh(crownGeo(), mats.pulp), 0.42, 0.55);
    const rootsDentin = [-0.42, 0.42].map((x) => mesh(rootGeo(0.42), mats.dentin, x, -0.85));
    const canals = [-0.42, 0.42].map((x) => mesh(rootGeo(0.13), mats.pulp, x, -0.85));
    const decay = mesh(new T.SphereGeometry(1, 24, 16), mats.decay, 0.2, 1.55, 0);
    const filling = mesh(new T.SphereGeometry(1, 24, 16), mats.filling, 0.2, 1.55, 0);
    const cap = scaled(mesh(crownGeo(), mats.cap), 1.08, -0.05);
    const prepCone = mesh(new T.CylinderGeometry(0.5, 0.78, 0.9, 24), mats.dentin, 0, 0.95, 0);
    const veneer = mesh(new T.SphereGeometry(1.03, 32, 20, 0, Math.PI, 0.2, 1.5), mats.cap, 0, 1.0, 0);
    veneer.scale.set(1, 0.9, 1);
    veneer.rotation.y = 0;
    tooth.add(enamel, dentinCrown, pulpCrown, ...rootsDentin, ...canals, decay, filling, cap, prepCone, veneer);

    const world = new T.Group();
    scene.add(world);
    const gumBlock = mesh(new T.BoxGeometry(3.6, 0.95, 3.04), mats.gum, 0, -0.1, 0);
    const bone = mesh(new T.BoxGeometry(3.6, 2.6, 3), mats.bone, 0, -1.85, 0);
    const socket = mesh(new T.CylinderGeometry(0.9, 0.5, 2.2, 24), mats.socket, 0, -0.75, 0);
    const screw = new T.Group();
    screw.add(mesh(new T.CylinderGeometry(0.4, 0.3, 2.0, 20), mats.screw, 0, -1.0));
    for (let i = 0; i < 7; i++) screw.add(mesh(new T.TorusGeometry(0.4 - i * 0.012, 0.06, 8, 20), mats.screw, 0, -0.2 - i * 0.27).rotateX(Math.PI / 2));
    const abutment = mesh(new T.CylinderGeometry(0.3, 0.42, 0.7, 20), mats.screw, 0, 0.35);
    const implantCrown = cap.clone();
    implantCrown.position.y = 0.55;
    world.add(bone, gumBlock, socket, screw, abutment, implantCrown, tooth);

    const cur = {s: {} as State, lift: 0, tilt: 0};
    this.apply = (m, i) => {
      const list = TOOTH_STAGES[m];
      const s = list[Math.max(0, Math.min(list.length - 1, i))];
      cur.s = s;
      const on = !!s.tooth;
      tooth.visible = on || !!s.cap;
      enamel.visible = on && s.enamel !== false && !s.prep;
      dentinCrown.visible = on && !s.prep;
      rootsDentin.forEach((r) => (r.visible = on));
      prepCone.visible = !!s.prep;
      pulpCrown.visible = on && s.pulp != null && !s.prep;
      canals.forEach((c) => (c.visible = on && s.pulp != null));
      if (s.pulp != null) mats.pulp.color.setHex(s.pulp);
      decay.visible = !!s.decay;
      decay.scale.setScalar(s.decay ?? 0);
      filling.visible = !!s.filling;
      filling.scale.setScalar(s.filling ?? 0);
      cap.visible = !!s.cap && m !== 'implant';
      veneer.visible = !!s.veneer;
      implantCrown.visible = m === 'implant' && !!s.cap;
      bone.visible = gumBlock.visible = !!s.gumBone;
      screw.visible = !!s.screw;
      abutment.visible = !!s.abutment;
      socket.visible = !!s.socket;
      const clip = s.cut ? plane : off;
      all.forEach((x) => (x.clippingPlanes = [clip]));
      cur.tilt = s.tilt ?? 0;
      cur.lift = s.lift ?? 0;
      // A veneer is judged from the front, everything else from the cut face.
    };
    this.apply(this.mode(), this.stage());

    const size = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.set(0, -0.2, Math.max(12, 3.2 / (0.2493 * camera.aspect)));
      camera.lookAt(0, -0.5, 0);
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let dragging = false, lastX = 0, userYaw = 0, t0 = 0;
    const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      userYaw = Math.max(-1, Math.min(1, userYaw + (e.clientX - lastX) * 0.006));
      lastX = e.clientX;
    };
    const up = () => { dragging = false; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    let visible = true, raf = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    const clock = new T.Clock();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      t0 += Math.min(clock.getDelta(), 0.1);
      // With the cut open we keep the face toward the viewer and only sway a little.
      const yaw = (reduce ? 0 : Math.sin(t0 * 0.4) * 0.18) + userYaw;
      world.rotation.y += (yaw - world.rotation.y) * 0.1;
      tooth.rotation.z += (cur.tilt - tooth.rotation.z) * 0.1;
      tooth.position.y += (cur.lift - tooth.position.y) * 0.1;
      renderer.render(scene, camera);
    };
    tick();

    this.stop = () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      all.forEach((x) => x.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }
}
