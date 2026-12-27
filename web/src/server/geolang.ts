// v0.1.0 (1) IP -> dil: yalniz TR Turkce, diger ulkeler Ingilizce. Ulke basligi varsa o kullanilir;
// yoksa x-forwarded-for ilk hop / soket IP ile kisa zaman asimli, onbellekli ulke sorgusu.
import type { IncomingMessage } from 'node:http';

export type GeoLang = { lang: 'tr' | 'en'; country: string | null; source: string };

const cache = new Map<string, { country: string | null; at: number }>();
const CACHE_MS = 10 * 60 * 1000;
const LOOKUP_MS = 1500;

const header = (req: IncomingMessage, k: string) => {
  const v = req.headers[k];
  return String(Array.isArray(v) ? v[0] : v ?? '').trim();
};

export function countryFromHeaders(req: IncomingMessage): string | null {
  const raw = header(req, 'cf-ipcountry') || header(req, 'x-vercel-ip-country') || header(req, 'cloudfront-viewer-country') || header(req, 'x-country-code');
  const cc = raw.toUpperCase();
  return /^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1' ? cc : null;
}

/** Dil tespiti icin istemci IP: XFF ilk hop (gorev kurali), yoksa soket. */
export function geoClientIp(req: IncomingMessage): string {
  const xff = header(req, 'x-forwarded-for').split(',').map(s => s.trim()).filter(Boolean);
  const ip = (xff[0] || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  return ip;
}

export function langForCountry(country: string | null | undefined): 'tr' | 'en' {
  return String(country ?? '').toUpperCase() === 'TR' ? 'tr' : 'en';
}

function isPrivate(ip: string): boolean {
  return !ip || ip === '::1' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fe80:|fc|fd)/i.test(ip);
}

async function lookupCountry(ip: string): Promise<string | null> {
  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.country;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), LOOKUP_MS);
  try {
    const r = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, { signal: ac.signal, headers: { accept: 'text/plain' } });
    const txt = (await r.text()).trim().toUpperCase();
    const country = r.ok && /^[A-Z]{2}$/.test(txt) ? txt : null;
    cache.set(ip, { country, at: Date.now() });
    return country;
  } catch {
    cache.set(ip, { country: null, at: Date.now() });
    return null;
  } finally { clearTimeout(t); }
}

export async function detectGeoLang(req: IncomingMessage): Promise<GeoLang> {
  const fromHdr = countryFromHeaders(req);
  if (fromHdr) return { lang: langForCountry(fromHdr), country: fromHdr, source: 'header' };
  const ip = geoClientIp(req);
  if (isPrivate(ip)) return { lang: 'en', country: null, source: 'fallback' };
  const country = await lookupCountry(ip);
  if (!country) return { lang: 'en', country: null, source: 'fallback' };
  return { lang: langForCountry(country), country, source: 'lookup' };
}

export function clearGeoCache() { cache.clear(); }
