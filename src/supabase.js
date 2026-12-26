import { createClient } from '@supabase/supabase-js';

/*
 * Supabase sozlamasi ikki joydan o'qiladi (birinchisi ustun):
 *   1) o'yin ichidagi "Onlayn sozlash" oynasi (brauzerda saqlanadi)
 *   2) .env fayl: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 */
const LS_URL = 'bsSupabaseUrl';
const LS_KEY = 'bsSupabaseKey';
const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let client = null;
let clientSig = '';

export function getConfig() {
  let url = '', key = '';
  try { url = localStorage.getItem(LS_URL) || ''; key = localStorage.getItem(LS_KEY) || ''; } catch (e) { /* ixtiyoriy */ }
  url = (url || envUrl || '').trim().replace(/\/+$/, '');
  key = (key || envKey || '').trim();
  return { url, key };
}

export function hasSupabase() {
  const { url, key } = getConfig();
  return Boolean(url && key && !url.includes('XXXX'));
}

export function saveConfig(url, key) {
  try {
    localStorage.setItem(LS_URL, url.trim().replace(/\/+$/, ''));
    localStorage.setItem(LS_KEY, key.trim());
  } catch (e) { /* ixtiyoriy */ }
  client = null;
}

export function getSupabase() {
  if (!hasSupabase()) return null;
  const { url, key } = getConfig();
  const sig = `${url}|${key}`;
  if (!client || sig !== clientSig) {
    client = createClient(url, key, { realtime: { params: { eventsPerSecond: 30 } } });
    clientSig = sig;
  }
  return client;
}

/** Kiritilgan qiymatlarni oldindan tekshirish. Xato bo'lsa matn qaytaradi, bo'lmasa ''. */
export function checkConfigFormat(url, key) {
  const u = (url || '').trim().replace(/\/+$/, '');
  const k = (key || '').trim();
  if (!u || !k) return 'URL va kalitni ikkalasini ham kiriting.';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(u)) {
    return "URL noto'g'ri. Namuna: https://abcdxyz.supabase.co (oxirida / va /rest/v1 bo'lmasin).";
  }
  if (k.includes(' ') || k.length < 20) return "Kalit noto'g'ri ko'rinadi. Dashboard → Project Settings → API dagi 'anon public' kalitni to'liq nusxalang.";
  try {
    const part = k.split('.')[1];
    if (part) {
      const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
      if (json.role === 'service_role') return "Bu 'service_role' kaliti — uni brauzerga qo'ymang! 'anon public' kalitni oling.";
    }
  } catch (e) { /* JWT bo'lmasa (sb_publishable_...) — normal */ }
  return '';
}

/** Haqiqiy ulanishni tekshiradi: server ochiladimi, kalit to'g'rimi, Realtime ishlaydimi. */
export async function testConnection(url, key) {
  const u = url.trim().replace(/\/+$/, '');
  const k = key.trim();

  // 1) Server va kalit
  try {
    const res = await fetch(`${u}/auth/v1/settings`, { headers: { apikey: k } });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, text: "Kalit qabul qilinmadi (401/403). 'anon public' kalitni qayta nusxalang." };
    }
    if (res.status === 404) return { ok: false, text: "Bunday loyiha topilmadi. URL ni tekshiring." };
    if (!res.ok) return { ok: false, text: `Server javobi: ${res.status}. Loyiha "paused" (to'xtatilgan) bo'lishi mumkin — dashboard'da Restore qiling.` };
  } catch (e) {
    return { ok: false, text: "Supabase manziliga yetib bo'lmadi. Internet, VPN yoki URL ni tekshiring (ba'zi provayderlar supabase.co ni bloklaydi)." };
  }

  // 2) Realtime
  const sb = createClient(u, k);
  const name = `bs-test-${Math.random().toString(36).slice(2, 8)}`;
  try {
    const status = await new Promise(resolve => {
      const ch = sb.channel(name);
      const timer = setTimeout(() => resolve('TIMEOUT'), 9000);
      ch.subscribe(st => {
        if (st === 'SUBSCRIBED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
          clearTimeout(timer);
          resolve(st);
        }
      });
    });
    await sb.removeAllChannels();
    if (status === 'SUBSCRIBED') return { ok: true, text: "Ulanish ishlayapti ✓ Endi xona yaratishingiz mumkin." };
    return {
      ok: false,
      text: `Realtime ulanmadi (${status}). Dashboard → Realtime → Settings da ochiq (public) kanallarga ruxsat yoqilganini tekshiring. WebSocket bloklangan tarmoqda ham shunday bo'ladi.`,
    };
  } catch (e) {
    return { ok: false, text: `Realtime xatosi: ${e.message || e}` };
  }
}
