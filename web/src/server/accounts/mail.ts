// v0.0.6 e-posta: saglayici zinciri (sirayla denenir, biri basarili olunca durur):
//   1) Brevo HTTPS API   : BREVO_API_KEY + MAIL_FROM (ya da BREVO_FROM)            (Render ucretsizde SMTP portlari kapali olabilir -> HTTPS onerilir)
//   2) Resend HTTPS API  : RESEND_API_KEY + MAIL_FROM           (alternatif, kurulumu en kolay)
//   3) SMTP (nodemailer) : SMTP_HOST [+ SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE] + MAIL_FROM
// Hicbiri yoksa "mail not configured" loglanir; dogrulama kodu SADECE uretim disinda (NODE_ENV !== 'production' ve RENDER yok) konsola yazilir.
// Anahtar/sifre degerleri ASLA loglanmaz. Her istek zaman asimli (MAIL_TIMEOUT_MS, varsayilan 10 sn): Render'da asili kalan istek
// kayit akisini kilitlemez. Saglayici hatasi yanit govdesinin kisa, temizlenmis bir parcasiyla loglanir (sessiz hata yok).
export interface Mail { to: string; subject: string; text: string; devCode?: string }
export type Mailer = (m: Mail) => Promise<boolean>;
type Env = Record<string, string | undefined>;
/** Render panelinden yapistirilan degerler: bas/son bosluk, satir sonu ve cevreleyen tirnaklar atilir ("" -> yok). */
export function clean(v: string | undefined): string | undefined {
  if (v === undefined) return undefined;
  let t = v.trim(); if (t.length >= 2 && (t[0] === '"' || t[0] === "'") && t[t.length - 1] === t[0]) t = t.slice(1, -1).trim();
  return t || undefined;
}
/** Temizlenmis ortam: ayni anahtarlar, degerler clean() ile; BREVO_FROM, MAIL_FROM yoksa onun yerine gecer. */
export function normEnv(env: Env): Env {
  const out: Env = { ...env };
  for (const k of Object.keys(out)) out[k] = clean(out[k]);
  if (!out.MAIL_FROM && out.BREVO_FROM) out.MAIL_FROM = out.BREVO_FROM;
  return out;
}
type Log = (s: string) => void;
export type ProviderId = 'brevo' | 'resend' | 'smtp';
interface Provider { id: ProviderId; send: Mailer }

/** "Ad <e@posta>" ya da "e@posta" -> { name, email } */
export function parseFrom(from: string): { name: string; email: string } {
  const m = /^(.*)<(.+)>\s*$/.exec(from);
  return m ? { name: m[1].trim().replace(/^"|"$/g, '') || 'Crime and Cage', email: m[2].trim() } : { name: 'Crime and Cage', email: from.trim() };
}
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
/** Hata govdesinden e-posta/anahtar benzeri seyleri temizleyip kisaltir (loglarda sir/kisisel veri olmasin). */
export function scrub(s: string, secrets: (string | undefined)[] = []): string {
  let out = s.replace(/\s+/g, ' ').slice(0, 300);
  for (const k of secrets) if (k && k.length >= 4) out = out.split(k).join('***');
  return out.replace(/[^\s@"']+@[^\s@"']+/g, '<email>').replace(/(xkeysib|re)_[A-Za-z0-9_-]{6,}/g, '***');
}
/** Yapilandirma durumu (degerler degil, yalnizca hangi degiskenlerin dolu oldugu). Acilista loglanir. */
export function mailStatus(env0: Env = process.env): { providers: ProviderId[]; from: boolean; fromValid: boolean; warnings: string[] } {
  const env = normEnv(env0);
  const from = env.MAIL_FROM ?? '', fromValid = !!from && EMAIL_RE.test(parseFrom(from).email);
  const providers: ProviderId[] = [];
  if (env.BREVO_API_KEY) providers.push('brevo');
  if (env.RESEND_API_KEY) providers.push('resend');
  if (env.SMTP_HOST) providers.push('smtp');
  const warnings: string[] = [];
  if (!providers.length) warnings.push('no mail provider set (set BREVO_API_KEY or RESEND_API_KEY or SMTP_HOST)');
  if (providers.length && !from) warnings.push('MAIL_FROM is missing (example: Crime and Cage <noreply@yourdomain.com>)');
  else if (from && !fromValid) warnings.push('MAIL_FROM is not a valid address');
  if (env.BREVO_API_KEY && /^xsmtpsib-/i.test(env.BREVO_API_KEY)) warnings.push('BREVO_API_KEY looks like a Brevo SMTP key (xsmtpsib-...); the HTTPS API needs an API key (xkeysib-...) from Brevo > SMTP & API > API Keys');
  if (env.BREVO_API_KEY && from && fromValid) warnings.push('Brevo only sends from a verified sender: add the MAIL_FROM address under Brevo > Senders, Domains & Dedicated IPs and verify it (otherwise Brevo answers 400/403)');
  if (env.SMTP_HOST && env.SMTP_USER && !env.SMTP_PASS) warnings.push('SMTP_USER set but SMTP_PASS missing');
  if (providers.includes('smtp') && env.RENDER && !env.BREVO_API_KEY && !env.RESEND_API_KEY) warnings.push('Render free instances may block outbound SMTP ports; prefer BREVO_API_KEY or RESEND_API_KEY (HTTPS)');
  return { providers, from: !!from, fromValid, warnings };
}

async function timedFetch(f: typeof fetch, url: string, init: RequestInit, ms: number): Promise<Response> {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), ms);
  try { return await f(url, { ...init, signal: ac.signal }); } finally { clearTimeout(tm); }
}

/** Saglayici hatasina kisa, anlasilir ipucu (Zeyd Render loguna bakinca ne yapacagini bilsin). */
export function hint(id: string, status: number): string {
  if (status === 401) return id === 'brevo' ? ' [hint: BREVO_API_KEY rejected - use an API key (xkeysib-...), not an SMTP key]' : ' [hint: API key rejected]';
  if (status === 403) return id === 'brevo' ? ' [hint: Brevo blocked the call - sender/domain not verified or IP not allowed (Brevo > Security > Authorised IPs)]' : ' [hint: sender/domain not verified]';
  if (status === 400) return id === 'brevo' ? ' [hint: Brevo rejected the request - most often MAIL_FROM is not a verified Brevo sender]' : '';
  if (status === 429) return ' [hint: provider rate limit / daily quota reached]';
  return '';
}

export function providersFromEnv(env0: Env = process.env, log: Log = s => console.log(s), f: typeof fetch = globalThis.fetch): Provider[] {
  const env = normEnv(env0);
  const from = env.MAIL_FROM; if (!from) return [];
  const sender = parseFrom(from), ms = Math.max(1000, Number(env.MAIL_TIMEOUT_MS) || 10000), out: Provider[] = [];
  const secrets = [env.BREVO_API_KEY, env.RESEND_API_KEY, env.SMTP_PASS];
  const fail = async (id: string, r: Response) => { let body = ''; try { body = scrub(await r.text(), secrets); } catch { /* yok */ } log('mail: ' + id + ' status ' + r.status + (body ? ' ' + body : '') + hint(id, r.status)); return false; };
  const caught = (id: string, e: unknown) => { const n = (e as { name?: string })?.name; log('mail: ' + id + (n === 'AbortError' ? ' timeout after ' + ms + 'ms' : ' request failed (' + scrub(String((e as Error)?.message ?? e), secrets) + ')')); return false; };
  if (env.BREVO_API_KEY) out.push({ id: 'brevo', send: async ({ to, subject, text }) => {
    try {
      const r = await timedFetch(f, 'https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text }) }, ms);
      return r.ok ? true : await fail('brevo', r);
    } catch (e) { return caught('brevo', e); }
  } });
  if (env.RESEND_API_KEY) out.push({ id: 'resend', send: async ({ to, subject, text }) => {
    try {
      const r = await timedFetch(f, 'https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ from: sender.name + ' <' + sender.email + '>', to: [to], subject, text }) }, ms);
      return r.ok ? true : await fail('resend', r);
    } catch (e) { return caught('resend', e); }
  } });
  if (env.SMTP_HOST) {
    let tx: { sendMail(o: object): Promise<unknown> } | null = null;
    out.push({ id: 'smtp', send: async ({ to, subject, text }) => {
      try {
        if (!tx) { const nm = await import('nodemailer'); const port = Number(env.SMTP_PORT || 587), secure = env.SMTP_SECURE ? env.SMTP_SECURE === 'true' || env.SMTP_SECURE === '1' : port === 465;
          tx = nm.createTransport({ host: env.SMTP_HOST, port, secure, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined, connectionTimeout: ms, greetingTimeout: ms, socketTimeout: ms * 2 }); }
        await tx.sendMail({ from, to, subject, text }); return true;
      } catch (e) { return caught('smtp', e); }
    } });
  }
  return out;
}

export function mailerFromEnv(env0: Env = process.env, log: Log = s => console.log(s), f: typeof fetch = globalThis.fetch): Mailer {
  const env = normEnv(env0);
  const st = mailStatus(env);
  for (const w of st.warnings) log('mail: WARNING ' + w);
  const list = providersFromEnv(env, log, f);
  if (list.length) {
    log('mail: providers ' + list.map(p => p.id).join(' -> '));
    return async m => {
      for (const p of list) { if (await p.send(m)) return true; }
      log('mail: all providers failed');
      return false;
    };
  }
  const prod = env.NODE_ENV === 'production' || !!env.RENDER;
  return async ({ to, devCode }) => {
    log('mail not configured');
    if (!prod && devCode) log('[dev] code for ' + to + ': ' + devCode);
    return false;
  };
}
