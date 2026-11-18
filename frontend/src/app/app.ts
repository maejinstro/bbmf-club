import { Component, signal, inject, DestroyRef } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { IonApp } from '@ionic/angular/ion-app';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';
import { Capacitor } from '@capacitor/core';

@Component({
  selector: 'app-root',
  imports: [IonApp, RouterOutlet, Footer, Header],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('club-web-app-f');

  constructor() {
    if (Capacitor.getPlatform() === 'ios') {
      void import('@capacitor/keyboard')
        .then(({ Keyboard }) => Keyboard.setAccessoryBarVisible({ isVisible: true }))
        .catch(error => console.warn('Réglage du clavier iOS indisponible', error));
      this.keepFocusedFieldVisible(inject(DestroyRef));
    }
  }

  private keepFocusedFieldVisible(destroy: DestroyRef): void {
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const field = document.activeElement;
          if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
          const viewport = window.visualViewport;
          const top = Math.max(viewport?.offsetTop ?? 0,
            document.querySelector('app-root > ion-app > header')?.getBoundingClientRect().bottom ?? 0) + 12;
          const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 12;
          const bounds = field.getBoundingClientRect();
          if (bounds.top < top || bounds.bottom > bottom) {
            field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
            const remaining = field.getBoundingClientRect().top - top;
            if (remaining < 0) window.scrollBy({ top: remaining, behavior: 'instant' });
          }
        });
      });
    };
    window.addEventListener('keyboardDidShow', reveal);
    window.addEventListener('orientationchange', reveal);
    window.addEventListener('resize', reveal);
    window.visualViewport?.addEventListener('resize', reveal);
    destroy.onDestroy(() => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keyboardDidShow', reveal);
      window.removeEventListener('orientationchange', reveal);
      window.removeEventListener('resize', reveal);
      window.visualViewport?.removeEventListener('resize', reveal);
    });
  }
}
