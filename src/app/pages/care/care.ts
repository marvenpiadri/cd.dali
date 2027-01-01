import {ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {map} from 'rxjs';
import {TranslationService} from '../../services/translation.service';
import type {ToothState} from '../../three/jaw-scene';
import {ClinicService} from '../../services/clinic.service';
import {ImplantComponent} from '../../components/implant/implant';
import {JawComponent} from '../../components/jaw/jaw';
import {WhatsAppIconComponent} from '../../components/whatsapp-icon/whatsapp-icon';
import {TranslatePipe} from '../../pipes/translate.pipe';

interface Care {
  slug: string;
  /** FDI number of the tooth the jaw turns to after the first step; 'jaw' keeps the whole mouth, 'implant' shows the implant model. */
  focus: number | 'jaw' | 'implant';
  steps: number;
}

/** One entry per treatment page. The copy lives in the translation keys `c_<slug>_…`. */
export const CARE: Care[] = [
  {slug: 'inside-a-tooth', focus: 21, steps: 3},
  {slug: 'tooth-decay', focus: 12, steps: 5},
  {slug: 'gum-disease', focus: 'jaw', steps: 3},
  {slug: 'root-canal', focus: 46, steps: 4},
  {slug: 'implant-explorer', focus: 'implant', steps: 4},
  {slug: 'crown-explorer', focus: 21, steps: 3},
  {slug: 'veneer-explorer', focus: 11, steps: 3},
  {slug: 'wisdom-teeth', focus: 38, steps: 3},
];

@Component({
  selector: 'app-care',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ImplantComponent, JawComponent, WhatsAppIconComponent, TranslatePipe],
  templateUrl: './care.html',
  styleUrl: './care.css',
})
export class CareComponent {
  private clinic = inject(ClinicService);
  private i18n = inject(TranslationService);
  readonly all = CARE;
  /** Labels the 3D jaw shows for each tooth state, in the current language. */
  readonly states = computed(() => Object.fromEntries((['caries', 'filling', 'crown', 'implant', 'rootcanal', 'missing'] as const).map((k) => [k, this.i18n.translate('h2St_' + k)])) as Record<ToothState, string>);

  readonly step = signal(0);
  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), {initialValue: ''});
  readonly care = computed(() => CARE.find((c) => c.slug === this.slug()) ?? null);
  /** Translation key prefix, e.g. `c_tooth_decay`. */
  readonly k = computed(() => 'c_' + (this.care()?.slug ?? '').replaceAll('-', '_'));
  /** Jaw step for the whole-mouth view: gum-disease walks through the story, the others start on the charted mouth. */
  readonly jawStep = computed(() => (this.care()?.focus === 'jaw' ? [1, 2, 3][this.step()] ?? 2 : 2));
  readonly toothFocus = computed(() => { const f = this.care()?.focus; return typeof f === 'number' && this.step() > 0 ? f : null; });
  readonly indexes = computed(() => Array.from({length: this.care()?.steps ?? 0}, (_, i) => i));

  constructor() {
    const router = inject(Router);
    afterNextRender(() => {
      if (!this.care()) void router.navigateByUrl('/', {replaceUrl: true});
    });
  }

  private swipeX = 0;
  go(i: number) {
    const n = this.indexes().length;
    this.step.set(((i % n) + n) % n);
  }
  swipeStart(e: PointerEvent) { this.swipeX = e.clientX; }
  swipeEnd(e: PointerEvent) {
    const dx = e.clientX - this.swipeX;
    if (Math.abs(dx) > 40) this.go(this.step() + (dx < 0 ? 1 : -1));
  }
  key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') this.go(this.step() + 1);
    else if (e.key === 'ArrowLeft') this.go(this.step() - 1);
  }

  openWhatsApp() {
    window.open(this.clinic.generateWhatsAppUrl('first_visit'), '_blank', 'noopener,noreferrer');
  }
}
