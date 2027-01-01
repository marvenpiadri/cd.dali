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

/** Colour targets per presentation step: [tooth, gum, gum thickness, cavity teeth]. */
const STEPS = [
  {tooth: 0xf3ede0, gum: 0xe38b94, gumScale: 1, cavity: false},
  {tooth: 0xe2cf8e, gum: 0xe38b94, gumScale: 1, cavity: false},
  {tooth: 0xe9dfc4, gum: 0xb83a48, gumScale: 1.35, cavity: false},
  {tooth: 0xf0e8d6, gum: 0xe38b94, gumScale: 1, cavity: true},
  {tooth: 0xffffff, gum: 0xec9aa2, gumScale: 1, cavity: false},
] as const;

/** Procedural upper and lower dental arch. No model files: everything is generated here. */
@Component({
  selector: 'app-smile-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #host class="stage" role="img" [attr.aria-label]="label()"></div>`,
  styles: `
    :host { display: block; position: relative; width: 100%; height: 100%; }
    .stage { position: absolute; inset: 0; touch-action: pan-y; cursor: grab; }
    .stage:active { cursor: grabbing; }
    .stage canvas { display: block; width: 100%; height: 100%; }
  `,
})
export class SmileStageComponent implements OnDestroy {
  /** 0 healthy, 1 plaque, 2 inflamed gums, 3 cavities, 4 protected. */
  readonly step = input(0);
  readonly label = input('Modèle 3D des dents et des gencives');
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly platform = inject(PLATFORM_ID);
  private apply: ((step: number) => void) | null = null;
  private stop: (() => void) | null = null;

  constructor() {
    effect(() => {
      const s = this.step(); // read first: the effect must track it even before the scene exists
      this.apply?.(s);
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
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 0, 19);
    scene.add(new T.HemisphereLight(0xffffff, 0x445566, 1.15));
    const key = new T.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 6, 8);
    scene.add(key);
    const rim = new T.DirectionalLight(0x9fe3e6, 1.1);
    rim.position.set(-6, 2, -5);
    scene.add(rim);

    const rig = new T.Group();
    scene.add(rig);
    const teeth: {mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; cavity: boolean}[] = [];
    const gums: THREE.Mesh[] = [];
    const gumMat = new T.MeshStandardMaterial({color: STEPS[0].gum, roughness: 0.55});

    // Widths from the midline outward: 2 incisors, canine, 2 premolars, 3 molars.
    const widths = [0.78, 0.62, 0.8, 0.7, 0.7, 1.05, 1.1, 0.95];
    const heights = [1.05, 0.95, 1.1, 0.8, 0.78, 0.66, 0.64, 0.6];
    for (const upper of [true, false]) {
      const arch = new T.Group();
      arch.position.y = upper ? 0.3 : -0.3;
      const pts: THREE.Vector3[] = [];
      let along: number;
      const place: {x: number; z: number; a: number; i: number}[] = [];
      for (let side = -1; side <= 1; side += 2) {
        along = 0;
        for (let i = 0; i < 8; i++) {
          along += i === 0 ? widths[0] / 2 : (widths[i] + widths[i - 1]) / 2;
          const t = along / 4.6; // arch parameter
          const a = Math.min(t, 1.6);
          place.push({x: side * 3.0 * Math.sin(a), z: -4.2 * (1 - Math.cos(a)), a: side * a, i});
        }
      }
      place.sort((p, q) => p.x - q.x);
      for (const p of place) {
        const w = widths[p.i], h = heights[p.i];
        const mat = new T.MeshStandardMaterial({color: STEPS[0].tooth, roughness: 0.32});
        const geo = new T.SphereGeometry(1, 28, 20);
        const mesh = new T.Mesh(geo, mat);
        mesh.scale.set(w * 0.5, h * 0.66, (p.i > 4 ? 0.62 : p.i > 2 ? 0.46 : 0.3));
        mesh.position.set(p.x, upper ? -h * 0.62 : h * 0.62, p.z);
        mesh.rotation.y = -p.a;
        arch.add(mesh);
        teeth.push({mesh, mat, cavity: (p.i === 5 || p.i === 6) && (upper ? p.x > 0 : p.x < 0)});
        pts.push(new T.Vector3(p.x, 0, p.z));
      }
      const curve = new T.CatmullRomCurve3(pts);
      const gum = new T.Mesh(new T.TubeGeometry(curve, 80, 0.34, 14, false), gumMat);
      gum.position.y = upper ? 0.48 : -0.48;
      gum.scale.set(1, 1, 1);
      arch.add(gum);
      gums.push(gum);
      rig.add(arch);
    }

    const target = {tooth: new T.Color(), gum: new T.Color(), gumScale: 1, cavity: false};
    const cavityCol = new T.Color(0x5b3a26);
    this.apply = (s) => {
      const c = STEPS[Math.max(0, Math.min(STEPS.length - 1, s))];
      target.tooth.set(c.tooth);
      target.gum.set(c.gum);
      target.gumScale = c.gumScale;
      target.cavity = c.cavity;
    };
    this.apply(this.step());

    const size = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the whole arch in frame on narrow screens.
      camera.position.z = Math.max(10.5, 4.6 / (0.2493 * camera.aspect));
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const pitch = 0.08;
    let yaw = 0, dragging = false, lastX = 0, lastY = 0, userYaw = 0, userPitch = 0;
    const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      userYaw = Math.max(-1.1, Math.min(1.1, userYaw + (e.clientX - lastX) * 0.006));
      userPitch = Math.max(-0.5, Math.min(0.6, userPitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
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
      const t = clock.elapsedTime;
      const dt = Math.min(clock.getDelta(), 0.1);
      const k = reduce ? 1 : 1 - Math.exp(-dt * 5);
      yaw = (reduce ? 0 : Math.sin(t * 0.35) * 0.28) + userYaw;
      rig.rotation.y += (yaw - rig.rotation.y) * 0.1;
      rig.rotation.x += (pitch + userPitch - rig.rotation.x) * 0.1;
      gumMat.color.lerp(target.gum, k);
      for (const g of gums) g.scale.y = g.scale.z += (target.gumScale - g.scale.z) * k;
      for (const tt of teeth) tt.mat.color.lerp(target.cavity && tt.cavity ? cavityCol : target.tooth, k);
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
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
      });
      teeth.forEach((x) => x.mat.dispose());
      gumMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }
}
