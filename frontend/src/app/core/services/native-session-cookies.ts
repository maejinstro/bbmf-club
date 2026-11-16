import { registerPlugin } from '@capacitor/core';
import { Injectable } from '@angular/core';

// Signals only: the HttpOnly cookie stays entirely inside the iOS cookie stores.
const cookies = registerPlugin<{ restore(): Promise<void>; persist(): Promise<void> }>('NativeSessionCookies');
@Injectable({ providedIn: 'root' })
export class NativeSessionCookieStore {
  restore(): Promise<void> { return cookies.restore(); }
  persist(): Promise<void> { return cookies.persist(); }
}
