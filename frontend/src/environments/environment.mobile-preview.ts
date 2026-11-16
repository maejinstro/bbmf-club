// Isolated simulator preview. No remote API and no credentials.
// Served by backend/scripts/ios-local-proxy.mjs with a simulator-only trusted cert.
export const environment = {
  production: true,
  apiUrl: 'https://127.0.0.1:9443/api/v1',
};
