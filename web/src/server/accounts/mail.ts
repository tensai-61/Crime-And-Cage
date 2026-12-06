// v0.0.5 e-posta: birincil Brevo HTTPS API (BREVO_API_KEY + MAIL_FROM; Render ucretsizde SMTP portlari kapali),
// istege bagli SMTP (nodemailer: SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS + MAIL_FROM). Ikisi de yoksa "mail not configured"
// loglanir; kod SADECE uretim disinda (NODE_ENV !== 'production' ve RENDER yok) konsola yazilir. Anahtar/sifre degerleri asla loglanmaz.
export interface Mail { to: string; subject: string; text: string; devCode?: string }
export type Mailer = (m: Mail) => Promise<boolean>;

export function mailerFromEnv(env: NodeJS.ProcessEnv = process.env, log: (s: string) => void = s => console.log(s)): Mailer {
  const from = env.MAIL_FROM;
  if (env.BREVO_API_KEY && from) {
    const m = /^(.*)<(.+)>\s*$/.exec(from), sender = m ? { name: m[1].trim() || 'Crime and Cage', email: m[2].trim() } : { name: 'Crime and Cage', email: from.trim() };
    return async ({ to, subject, text }) => {
      try {
        const r = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST', headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text }),
        });
        if (!r.ok) log(`mail: brevo status ${r.status}`);
        return r.ok;
      } catch { log('mail: brevo request failed'); return false; }
    };
  }
  if (env.SMTP_HOST && from) {
    let tx: { sendMail(o: object): Promise<unknown> } | null = null;
    return async ({ to, subject, text }) => {
      try {
        if (!tx) { const nm = await import('nodemailer'); const port = Number(env.SMTP_PORT || 587);
          tx = nm.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined }); }
        await tx.sendMail({ from, to, subject, text }); return true;
      } catch { log('mail: smtp send failed'); return false; }
    };
  }
  const prod = env.NODE_ENV === 'production' || !!env.RENDER;
  return async ({ to, devCode }) => {
    log('mail not configured');
    if (!prod && devCode) log(`[dev] code for ${to}: ${devCode}`);
    return false;
  };
}
