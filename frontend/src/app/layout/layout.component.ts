import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink],
  template: `
    <header class="navbar">
      <div class="logo">Club Management</div>
      
      <nav class="nav-links">
        @if (authService.isAuthenticated()) {
          <a routerLink="/dashboard">Accueil</a>
          
          <!-- 5. Conditionnement de l'affichage de l'administration au rôle admin -->
          @if (authService.hasRole('admin')) {
            <a routerLink="/admin" class="admin-badge">Administration</a>
          }
          
          <div class="user-menu">
            <!-- 3. Affichage du nom de l'utilisateur connecté -->
            <span>Bonjour, <strong>{{ authService.currentUser()?.username }}</strong></span>
            <!-- 4. Déclenchement de logout() -->
            <button (click)="onLogout()" class="logout-btn">Déconnexion</button>
          </div>
        } @else {
          <a routerLink="/login">Connexion</a>
        }
      </nav>
    </header>

    <main class="content-container">
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .navbar { display: flex; justify-content: space-between; align-items: center; padding: 1rem 2rem; background: #2c3e50; color: white; }
    .logo { font-weight: bold; font-size: 1.2rem; }
    .nav-links { display: flex; align-items: center; gap: 20px; }
    .nav-links a { color: white; text-decoration: none; }
    .nav-links a:hover { text-decoration: underline; }
    .admin-badge { color: #f1c40f !important; font-weight: bold; }
    .user-menu { display: flex; align-items: center; gap: 15px; border-left: 1px solid #4f6b85; padding-left: 15px; }
    .logout-btn { background: #e74c3c; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; }
    .content-container { padding: 20px; max-width: 1200px; margin: 0 auto; }
  `]
})
export class LayoutComponent {
  public authService = inject(AuthService);

  onLogout(): void {
    this.authService.logout();
  }
}