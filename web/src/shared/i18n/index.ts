// Dil secimi: t('anahtar', { param }). Istemci setLang ile secer (localStorage); varsayilan Turkce.
import { TR } from './tr.js';
import { EN } from './en.js';
import { TASKS } from '../taskdefs.js';
// gorev adlari ve ipuclari tek kaynaktan (taskdefs.ts)
for (const d of TASKS) { TR[`task.${d.id}`] = d.title.tr; EN[`task.${d.id}`] = d.title.en; TR[`taskHint.${d.id}`] = d.hint.tr; EN[`taskHint.${d.id}`] = d.hint.en; }
export const LANGS = { tr: TR, en: EN } as const;
export type Lang = keyof typeof LANGS;
let cur: Lang = 'tr';
export const setLang = (l: Lang) => { cur = l; };
export const getLang = () => cur;
export function t(key: string, p: Record<string, string | number> = {}): string {
  const s = LANGS[cur][key] ?? LANGS.tr[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? ''));
}
