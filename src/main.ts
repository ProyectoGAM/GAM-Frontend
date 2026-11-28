import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { inject, provideAppInitializer } from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  RouteReuseStrategy,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { API_CONFIG } from './app/core/config/api.config';
import { MAPBOX_ACCESS_TOKEN } from './app/core/config/mapbox.config';
import { authInterceptor } from './app/core/auth/auth.interceptor';
import { AuthStore } from './app/core/auth/auth.store';
import { NativeStatusBarService } from './app/core/native/native-status-bar.service';
import { ThemeService } from './app/core/theme/theme.service';
import { environment } from './environments/environment';

// Replaced at build time for native packages; web keeps its same-origin API.
declare const GAM_API_ORIGIN: string | undefined;
const nativeOrigin = typeof GAM_API_ORIGIN === 'undefined' ? '' : GAM_API_ORIGIN;

bootstrapApplication(AppComponent, {
  providers: [
    {
      provide: RouteReuseStrategy,
      useClass: IonicRouteStrategy,
    },

    provideIonicAngular(),

    provideRouter(
      routes,
      withPreloading(PreloadAllModules),
      withComponentInputBinding(),
    ),

    provideHttpClient(withInterceptors([authInterceptor])),

    provideAppInitializer(() => inject(ThemeService).initialize()),

    provideAppInitializer(() => inject(NativeStatusBarService).initialize()),

    provideAppInitializer(() => inject(AuthStore).bootstrap()),

    {
      provide: API_CONFIG,
      useValue: {
        baseUrl: Capacitor.isNativePlatform() ? nativeOrigin.replace(/\/$/, '') + environment.apiUrl : environment.apiUrl,
      },
    },

    {
      provide: MAPBOX_ACCESS_TOKEN,
      useValue: environment.mapbox.accessToken,
    },
  ],
});
