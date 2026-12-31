import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ClinicService} from '../../services/clinic.service';
import {TranslationService} from '../../services/translation.service';
import {ClinicMapComponent} from '../../components/clinic-map/clinic-map';
import {FaqAccordionComponent} from '../../components/faq-accordion/faq-accordion';
import {SmileStageComponent} from '../../components/smile-stage/smile-stage';
import {WhatsAppIconComponent} from '../../components/whatsapp-icon/whatsapp-icon';
import {TranslatePipe} from '../../pipes/translate.pipe';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ClinicMapComponent, FaqAccordionComponent, SmileStageComponent, WhatsAppIconComponent, TranslatePipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnDestroy {
  clinic = inject(ClinicService);
  i18n = inject(TranslationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Presentation step shown on the jaw: 0 healthy … 4 protected. */
  readonly step = signal(0);
  readonly steps = [0, 1, 2, 3, 4];
  readonly care = [
    {slug: 'tooth-decay', key: 'h2CareDecay'},
    {slug: 'gum-disease', key: 'h2CareGum'},
    {slug: 'root-canal', key: 'h2CareRoot'},
    {slug: 'implant-explorer', key: 'h2CareImplant'},
    {slug: 'crown-explorer', key: 'h2CareCrown'},
    {slug: 'veneer-explorer', key: 'h2CareVeneer'},
    {slug: 'wisdom-teeth', key: 'h2CareWisdom'},
  ];
  private io?: IntersectionObserver;

  constructor() {
    afterNextRender(() => {
      // The step whose text crosses the middle of the viewport drives the jaw.
      this.io = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && this.step.set(Number((e.target as HTMLElement).dataset['step']))),
        {rootMargin: '-45% 0px -45% 0px'},
      );
      this.host.nativeElement.querySelectorAll('[data-step]').forEach((n) => this.io!.observe(n));
    });
  }

  ngOnDestroy() {
    this.io?.disconnect();
  }

  openWhatsAppGeneral() {
    window.open(this.clinic.generateWhatsAppUrl('first_visit'), '_blank', 'noopener,noreferrer');
  }

  openWhatsAppEmergency() {
    window.open(this.clinic.generateWhatsAppUrl('emergency'), '_blank', 'noopener,noreferrer');
  }
}
