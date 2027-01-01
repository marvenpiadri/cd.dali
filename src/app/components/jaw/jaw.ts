import { ChangeDetectionStrategy, Component, ElementRef, PLATFORM_ID, effect, inject, input, signal, viewChild, afterNextRender, DestroyRef } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { JawScene, ToothState } from '../../three/jaw-scene';

/** The 3D jaw. three.js and the model (about 3 MB) load only in the browser, and only when the stage is near the screen. */
@Component({
  selector: 'app-jaw',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jaw.html',
  styleUrl: './jaw.css',
})
export class JawComponent {
  readonly step = input(0);
  readonly hero = input(false);
  /** Offset the model to the right, for a hero with copy on the left. */
  readonly shift = input(false);
  /** FDI number of a tooth to face the camera; null shows the step view. */
  readonly focus = input<number | null>(null);
  /** Slow automatic rotation; the page offers a pause control. */
  readonly auto = input(true);
  readonly label = input('');
  readonly tooth = input('Tooth');
  readonly names = input.required<Record<ToothState, string>>();
  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('l');
  private scene: JawScene | null = null;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID)), destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser) return;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let gone = false;
      const start = async () => {
        try {
          const { JawScene } = await import('../../three/jaw-scene');
          const s = await JawScene.create({ canvas: this.canvas().nativeElement, layer: this.layer().nativeElement, names: this.names(), tooth: this.tooth(), reduced, shift: this.shift() });
          if (gone) { s.dispose(); return; }
          this.scene = s; s.setAuto(this.auto()); s.setStep(this.step(), this.hero(), true); if (this.focus() !== null) s.setFocus(this.focus());
        } catch { this.failed.set(true); }
      };
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: '700px' });
      io.observe(this.host.nativeElement);
      destroy.onDestroy(() => { gone = true; io.disconnect(); this.scene?.dispose(); });
    });
    effect(() => { const s = this.step(), h = this.hero(), f = this.focus(); if (f === null) this.scene?.setStep(s, h); else this.scene?.setFocus(f); });
    effect(() => { const n = this.names(), t = this.tooth(); this.scene?.setLabels(n, t); });
    effect(() => { const on = this.auto(); this.scene?.setAuto(on); }); // read the signal before the optional call, or the effect never tracks it
  }
}
