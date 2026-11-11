// Local QA uses a separate backend port. Hosted production routes API calls through its own origin.
// Never put secrets in this file.
const localQa = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '4300';
const localDev = ['localhost', '127.0.0.1'].includes(location.hostname);
window.__CLUB_CONFIG__ = { apiUrl: localDev && location.port === '4400' ? 'http://localhost:3100' : localQa ? 'http://127.0.0.1:3001' : localDev && location.port === '4200' ? 'http://localhost:3100' : '/api/v1' };
