import {ChangeDetectionStrategy, Component, PLATFORM_ID, afterNextRender, computed, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {RouterLink} from '@angular/router';
import {ClinicService} from '../../services/clinic.service';
import {TranslationService} from '../../services/translation.service';
import {ClinicMapComponent} from '../../components/clinic-map/clinic-map';
import {FaqAccordionComponent} from '../../components/faq-accordion/faq-accordion';
import {JawComponent} from '../../components/jaw/jaw';
import {WhatsAppIconComponent} from '../../components/whatsapp-icon/whatsapp-icon';
import {TranslatePipe} from '../../pipes/translate.pipe';
import {STATE_DOT, ToothState} from '../../three/jaw-scene';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ClinicMapComponent, FaqAccordionComponent, JawComponent, WhatsAppIconComponent, TranslatePipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent {
  clinic = inject(ClinicService);
  i18n = inject(TranslationService);
  /** The reel: 0 scan, 1 tooth numbers, 2 chart, 3 plan. */
  readonly step = signal(0);
  readonly steps = [0, 1, 2, 3];
  /** The hero jaw's slow turn, with its own pause control. */
  readonly spin = signal(true);
  readonly motion = signal(true);
  readonly dots = STATE_DOT;
  readonly stateKeys: ToothState[] = ['caries', 'filling', 'crown', 'implant', 'rootcanal', 'missing'];
  readonly care = [
    {slug: 'tooth-decay', key: 'h2CareDecay'},
    {slug: 'gum-disease', key: 'h2CareGum'},
    {slug: 'root-canal', key: 'h2CareRoot'},
    {slug: 'implant-explorer', key: 'h2CareImplant'},
    {slug: 'crown-explorer', key: 'h2CareCrown'},
    {slug: 'veneer-explorer', key: 'h2CareVeneer'},
    {slug: 'wisdom-teeth', key: 'h2CareWisdom'},
  ];
  /** Labels the 3D jaw shows for each tooth state, in the current language. */
  readonly states = computed(() => Object.fromEntries(this.stateKeys.map((k) => [k, this.i18n.translate('h2St_' + k)])) as Record<ToothState, string>);
  private swipeX = 0;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      if (browser && matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.spin.set(false);
        this.motion.set(false);
      }
    });
  }

  go(i: number) {
    const n = this.steps.length;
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

  openWhatsAppGeneral() { window.open(this.clinic.generateWhatsAppUrl('first_visit'), '_blank', 'noopener,noreferrer'); }
  openWhatsAppEmergency() { window.open(this.clinic.generateWhatsAppUrl('emergency'), '_blank', 'noopener,noreferrer'); }
}
