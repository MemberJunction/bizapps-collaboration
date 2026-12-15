import { Routes } from '@angular/router';
import { Frame02Component } from './frames/frame-02.component';
import { Frame03Component } from './frames/frame-03.component';
import { Frame04Component } from './frames/frame-04.component';
import { Frame08Component } from './frames/frame-08.component';
import { Frame09Component } from './frames/frame-09.component';
import { Frame10Component } from './frames/frame-10.component';

export const routes: Routes = [  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  { path: 'frame/02', component: Frame02Component },
  { path: 'frame/03', component: Frame03Component },
  { path: 'frame/04', component: Frame04Component },
  { path: 'frame/08', component: Frame08Component },
  { path: 'frame/09', component: Frame09Component },
  { path: 'frame/10', component: Frame10Component },
  { path: '', redirectTo: 'frame/02', pathMatch: 'full' },
];
