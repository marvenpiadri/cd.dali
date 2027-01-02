import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  afterNextRender,
  effect,
  inject,
} from '@angular/core';
import { PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ClinicService } from '../../services/clinic.service';
import { ThemeService } from '../../services/theme.service';
import { TranslationService } from '../../services/translation.service';
import { TranslatePipe } from '../../pipes/translate.pipe';

@Component({
  selector: 'app-clinic-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  templateUrl: './clinic-map.html',
  styleUrl: './clinic-map.css',
})
export class ClinicMapComponent implements OnDestroy {
  clinic = inject(ClinicService);
  i18n = inject(TranslationService);
  private platformId = inject(PLATFORM_ID);

  @ViewChild('mapElement') mapElement!: ElementRef<HTMLDivElement>;

  readonly latitude = 33.9265;
  readonly longitude = -6.9125;
  readonly googleMapsDirectionsUrl = 'https://www.google.com/maps/dir/?api=1&destination=33.9265,-6.9125';
  readonly wazeDirectionsUrl = 'https://waze.com/ul?ll=33.9265,-6.9125&navigate=yes';

  private map: unknown = null;
  private L: typeof import('leaflet') | null = null;
  private tiles: import('leaflet').TileLayer | null = null;
  private theme = inject(ThemeService);


  constructor() {
    afterNextRender(() => {
      this.initLeafletMap();
    });
    // Light and dark map styles (CARTO basemaps, free without a key); read the signal first so the effect tracks it.
    effect(() => {
      const dark = this.theme.isDark();
      if (!this.L || !this.tiles || !this.map) return;
      this.tiles.remove();
      this.tiles = this.tileLayer(this.L, dark).addTo(this.map as import('leaflet').Map);
    });
  }

  private tileLayer(L: typeof import('leaflet'), dark: boolean) {
    return L.tileLayer(`https://{s}.basemaps.cartocdn.com/${dark ? 'dark_all' : 'rastertiles/voyager'}/{z}/{x}/{y}{r}.png`, {
      maxZoom: 19,
      subdomains: 'abcd',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    });
  }

  private async initLeafletMap() {
    if (!isPlatformBrowser(this.platformId) || !this.mapElement) return;

    try {
      const leafletModule = await import('leaflet');
      const L = (
        typeof leafletModule.map === 'function'
          ? leafletModule
          : leafletModule.default
      ) as typeof import('leaflet');

      if (typeof L?.map !== 'function') {
        throw new Error('Leaflet failed to expose its map API.');
      }

      if (this.map) {
        (this.map as { remove: () => void }).remove();
      }

      const container = this.mapElement.nativeElement;
      const mapInstance = L.map(container, {
        center: [this.latitude, this.longitude],
        zoom: 16,
        zoomControl: true,
        attributionControl: true,
      });

      this.map = mapInstance;

      mapInstance.attributionControl.setPrefix(false);
      this.L = L;
      this.tiles = this.tileLayer(L, this.theme.isDark()).addTo(mapInstance);
      L.marker([this.latitude, this.longitude], {icon: L.divIcon({className: 'clinic-pin', html: '<span></span>', iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -12]}), title: 'Centre Dentaire Dali'})
        .addTo(mapInstance)
        .bindPopup('<strong>Centre Dentaire Dali</strong>Avenue Hassan II, Témara');
      // The wheel scrolls the page until the map is clicked, so it does not trap the scroll.
      mapInstance.scrollWheelZoom.disable();
      mapInstance.on('focus', () => mapInstance.scrollWheelZoom.enable());
      mapInstance.on('blur', () => mapInstance.scrollWheelZoom.disable());

      setTimeout(() => {
        mapInstance.invalidateSize();
      }, 250);
    } catch (err) {
      console.error('Failed to initialize Leaflet map:', err);
    }
  }

  ngOnDestroy() {
    if (this.map) {
      (this.map as { remove: () => void }).remove();
      this.map = null;
    }
  }
}
