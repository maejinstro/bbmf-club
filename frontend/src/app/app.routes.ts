import { Routes } from '@angular/router';
import { loggedGuard } from './core/guards/logged-guard';
import { adminGuard } from './core/guards/admin-guard';
import { quitGuard } from './core/guards/quit-guard';
import { joueursGuard } from './core/guards/joueurs-guard';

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
    loadComponent: () => import('./layout/layout.component/layout.component').then(m => m.LayoutComponent),
    canActivate: [loggedGuard],
    children: [
      { path: 'club', loadComponent: () => import('./features/club/club.component').then(m => m.ClubComponent) },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      { path: 'myProfile', loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent) },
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
        loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent),
        canActivate: [adminGuard]
      },
      {
        path: 'saisons',
        loadComponent: () => import('./features/saisons/saisons.component').then(m => m.SaisonsComponent),
        canActivate: [joueursGuard]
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
    loadComponent: () => import('./features/errors/unauthorized/unauthorized').then(m => m.unauthorized)
  },

  // Route inconnue (404) : Traitement explicite avec le composant NotFound
  {
    path: '**',
    loadComponent: () => import('./features/errors/not-found/not-found').then(m => m.NotFound)
  }
];
