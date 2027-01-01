import {ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, inject, signal} from '@angular/core';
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
export class CareComponent implements OnDestroy {
  private clinic = inject(ClinicService);
  private i18n = inject(TranslationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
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
  private io?: IntersectionObserver;

  constructor() {
    const router = inject(Router);
    afterNextRender(() => {
      if (!this.care()) void router.navigateByUrl('/', {replaceUrl: true});
      this.io = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && this.step.set(Number((e.target as HTMLElement).dataset['step']))),
        {rootMargin: '-45% 0px -45% 0px'},
      );
      this.observe();
    });
  }

  /** Steps are re-rendered when the route param changes; observe the new nodes. */
  observe() {
    this.step.set(0);
    this.io?.disconnect();
    queueMicrotask(() => this.host.nativeElement.querySelectorAll('[data-step]').forEach((n) => this.io?.observe(n)));
  }

  ngOnDestroy() {
    this.io?.disconnect();
  }

  openWhatsApp() {
    window.open(this.clinic.generateWhatsAppUrl('first_visit'), '_blank', 'noopener,noreferrer');
  }
}
