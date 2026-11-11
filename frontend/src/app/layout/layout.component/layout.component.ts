import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.component.html',
    styleUrls: ['./layout.component.css']

})
export class LayoutComponent {
  public authService = inject(AuthService);
  readonly menuOpen = signal(false);

  onNavigationClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) this.menuOpen.set(false);
  }

  onLogout(): void {
    this.menuOpen.set(false);
    this.authService.logout();
  }
}
