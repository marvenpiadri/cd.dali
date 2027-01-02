import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {DomSanitizer} from '@angular/platform-browser';
import {ClinicService} from '../../services/clinic.service';
import {TranslationService} from '../../services/translation.service';
import {TranslatePipe} from '../../pipes/translate.pipe';

@Component({
  selector: 'app-clinic-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  templateUrl: './clinic-map.html',
  styleUrl: './clinic-map.css',
})
export class ClinicMapComponent {
  clinic = inject(ClinicService);
  i18n = inject(TranslationService);
  private sanitizer = inject(DomSanitizer);

  readonly googleMapsDirectionsUrl = 'https://www.google.com/maps/dir/?api=1&destination=33.9265,-6.9125';
  readonly wazeDirectionsUrl = 'https://waze.com/ul?ll=33.9265,-6.9125&navigate=yes';
  /** Google Maps embed (no API key needed). Only the language varies, and it is one of three fixed codes. */
  readonly embed = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(`https://maps.google.com/maps?q=33.9265,-6.9125&z=17&hl=${this.i18n.currentLang()}&output=embed`),
  );
}
