/**
 * The ApexRx backend this app talks to. Set EXPO_PUBLIC_API_URL in mobile/.env
 * to use another one, e.g. a local backend on your computer:
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:8000
 * (a phone cannot reach 127.0.0.1 on your computer: use its network address).
 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://apexrx-smart.onrender.com').replace(/\/+$/, '');

/** The ApexRX website, for pages the app links to (joining as a pharmacy,
 * about, legal). Override with EXPO_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://apexrx-smart.netlify.app').replace(/\/+$/, '');
