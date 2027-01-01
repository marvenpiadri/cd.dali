import {ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, inject, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {map} from 'rxjs';
import {ClinicService} from '../../services/clinic.service';
import {SmileStageComponent} from '../../components/smile-stage/smile-stage';
import {ToothMode, ToothSceneComponent} from '../../components/tooth-scene/tooth-scene';
import {WhatsAppIconComponent} from '../../components/whatsapp-icon/whatsapp-icon';
import {TranslatePipe} from '../../pipes/translate.pipe';

interface Care {
  slug: string;
  mode: ToothMode | 'jaw';
  steps: number;
}

/** One entry per treatment page. The copy lives in the translation keys `c_<slug>_…`. */
export const CARE: Care[] = [
  {slug: 'inside-a-tooth', mode: 'anatomy', steps: 3},
  {slug: 'tooth-decay', mode: 'decay', steps: 5},
  {slug: 'gum-disease', mode: 'jaw', steps: 3},
  {slug: 'root-canal', mode: 'root-canal', steps: 4},
  {slug: 'implant-explorer', mode: 'implant', steps: 4},
  {slug: 'crown-explorer', mode: 'crown', steps: 3},
  {slug: 'veneer-explorer', mode: 'veneer', steps: 3},
  {slug: 'wisdom-teeth', mode: 'wisdom', steps: 3},
];

@Component({
  selector: 'app-care',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SmileStageComponent, ToothSceneComponent, WhatsAppIconComponent, TranslatePipe],
  templateUrl: './care.html',
  styleUrl: './care.css',
})
export class CareComponent implements OnDestroy {
  private clinic = inject(ClinicService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly all = CARE;
  readonly step = signal(0);
  private slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), {initialValue: ''});
  readonly care = computed(() => CARE.find((c) => c.slug === this.slug()) ?? null);
  /** Translation key prefix, e.g. `c_tooth_decay`. */
  readonly k = computed(() => 'c_' + (this.care()?.slug ?? '').replaceAll('-', '_'));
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
