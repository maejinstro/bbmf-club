import { ApplicationConfig, Injector, inject, provideEnvironmentInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideIonicAngular } from '@ionic/angular/provide';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { Capacitor } from '@capacitor/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideEnvironmentInitializer(()=>{
      const injector = inject(Injector);
      if (Capacitor.isNativePlatform()) {
        void import('./core/services/native-push.service').then(m => injector.get(m.NativePushService));
      }
    }),
    provideIonicAngular(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
  ]
};
