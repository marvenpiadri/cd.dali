import {Routes} from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Centre Dentaire Dali | Clinique Dentaire & Soins d\'Excellence',
    loadComponent: () => import('./pages/home/home').then((m) => m.HomeComponent),
  },
  {
    path: 'atlas',
    pathMatch: 'full',
    redirectTo: 'atlas/inside-a-tooth',
  },
  {
    path: 'atlas/dictionary',
    title: 'Dictionnaire Dentaire A-Z | Centre Dentaire Dali',
    loadComponent: () => import('./pages/encyclopedia/dictionary').then((m) => m.DictionaryComponent),
  },
  {path: 'atlas/tooth-explorer', redirectTo: 'atlas/inside-a-tooth'},
  {path: 'atlas/dental-arch', redirectTo: 'atlas/gum-disease'},
  {path: 'atlas/jaw-anatomy', redirectTo: 'atlas/gum-disease'},
  {
    path: 'atlas/:slug',
    title: 'Comprendre un soin | Centre Dentaire Dali',
    loadComponent: () => import('./pages/care/care').then((m) => m.CareComponent),
  },
  {
    path: 'tools',
    title: 'Outils Dentaires Interactifs | Centre Dentaire Dali',
    loadComponent: () => import('./pages/tools/tools-hub').then((m) => m.ToolsHubComponent),
  },
  {
    path: 'clinic',
    title: 'Le Cabinet & Équipements de Pointe | Centre Dentaire Dali',
    loadComponent: () => import('./pages/clinic/clinic').then((m) => m.ClinicComponent),
  },
  {
    path: 'contact',
    title: 'Contact, Accès & Prise de Rendez-vous | Centre Dentaire Dali',
    loadComponent: () => import('./pages/contact/contact').then((m) => m.ContactComponent),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
