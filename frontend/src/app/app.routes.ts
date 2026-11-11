import { Routes } from '@angular/router';
import { loggedGuard } from './core/guards/logged-guard';
import { adminGuard } from './core/guards/admin-guard';
import { quitGuard } from './core/guards/quit-guard';
import { joueursGuard } from './core/guards/joueurs-guard';
import { LayoutComponent } from './layout/layout.component/layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { NotFound } from './features/errors/not-found/not-found';
import { unauthorized } from './features/errors/unauthorized/unauthorized';
import { AdminComponent } from './features/admin/admin.component';
import { ProfileComponent } from './features/profile/profile.component';

export const routes: Routes = [
  {
    path: 'calendrier',
    loadComponent: () => import('./features/public-matches/public-matches.component').then(m => m.PublicMatchesComponent),
  },

  // Page de login publique (protégée par quitGuard)
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    canActivate: [quitGuard]
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/password-reset/password-reset.component').then(m => m.PasswordResetComponent),
  },

  // Routes imbriquées dans le Layout principal
  {
    path: '',
    component: LayoutComponent,
    canActivate: [loggedGuard],
    children: [
      { path: 'club', loadComponent: () => import('./features/club/club.component').then(m => m.ClubComponent) },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => DashboardComponent)
      },
      { path: 'myProfile', component: ProfileComponent },
      {
        path: 'joueurs',
        loadComponent: () => import('./features/joueurs/joueurs.component').then(m => m.JoueursComponent),
        canActivate: [joueursGuard]
      },
      {
        path: 'matchs',
        loadComponent: () => import('./features/matchs/matchs.component').then(m => m.MatchsComponent)
      },
      {
        path: 'admin',
        component: AdminComponent,
        canActivate: [adminGuard]
      },
      {
        path: 'change-password',
        loadComponent: () => import('./features/auth/change-password/change-password.component').then(m => m.ChangePasswordComponent),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },

  {
    path: 'unauthorized',
    component: unauthorized
  },

  // Route inconnue (404) : Traitement explicite avec le composant NotFound
  {
    path: '**',
    component: NotFound
  }
];
