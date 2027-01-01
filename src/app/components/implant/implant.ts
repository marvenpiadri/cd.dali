import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ImplantScene } from '../../three/implant-scene';

/** Dontalist's implant model, pulled apart by the scroll step. three.js and the model load only in the browser, near the screen. */
@Component({
  selector: 'app-implant',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #c role="img" [attr.aria-label]="label()"></canvas>@if (failed()) { <p class="fail">{{ label() }}</p> }`,
  styles: `:host { display: block; position: relative; touch-action: pan-y; cursor: grab; } canvas { width: 100%; height: 100%; display: block; } .fail { position: absolute; inset: auto 0 0; padding: 24px; opacity: .7; font-size: 14px; }`,
})
export class ImplantComponent {
  /** 0 = together; later steps pull the parts apart and pick one (screw, abutment, crown). */
  readonly step = input(0);
  readonly label = input('');
  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private scene: ImplantScene | null = null;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID)), destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser) return;
      let gone = false;
      const start = async () => {
        try {
          const { ImplantScene } = await import('../../three/implant-scene');
          const s = await ImplantScene.create(this.canvas().nativeElement);
          if (gone) { s.dispose(); return; }
          this.scene = s; this.apply(this.step());
        } catch { this.failed.set(true); }
      };
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: '600px' });
      io.observe(this.host.nativeElement);
      destroy.onDestroy(() => { gone = true; io.disconnect(); this.scene?.dispose(); });
    });
    effect(() => { const s = this.step(); this.apply(s); }); // read the signal before the optional scene, or the effect never tracks it
  }
  private apply(s: number): void { this.scene?.setExplode(s > 0 ? 1 : 0); this.scene?.select([-1, 1, 2, 0][s] ?? -1); }
}
