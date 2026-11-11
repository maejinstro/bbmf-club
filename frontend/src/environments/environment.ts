const config = (
  globalThis as typeof globalThis & {
    __CLUB_CONFIG__?: {
      apiUrl?: string;
    };
  }
).__CLUB_CONFIG__;

const local = typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname);
export const environment = {
  production: true,
  apiUrl: (config?.apiUrl || (local ? 'http://localhost:3100' : typeof location !== 'undefined' ? location.origin : '')).replace(/\/$/, '')
};
