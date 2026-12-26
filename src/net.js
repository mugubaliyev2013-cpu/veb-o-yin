import { getSupabase } from './supabase.js';

/*
 * Xona = Supabase Realtime kanali "brick-soldiers:KOD".
 * Jadval (database) shart emas: ro'yxat Presence orqali, o'yin xabarlari Broadcast orqali ketadi.
 */

export const MAX_PLAYERS = 4;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O, 1/I kabi chalkash belgilarsiz

export const makeCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
export const normalizeCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

const uid = () =>
  (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 8);

const fail = (code, message) => Object.assign(new Error(message), { code });

export class Room {
  constructor(code, name, isHost) {
    this.code = code;
    this.id = uid();
    this.name = name;
    this.isHost = isHost;
    this.players = [];
    this.ch = null;
    this.synced = false;
    this.ready = false;
    this._pl = new Set();
    this._msg = new Set();
    this._closed = new Set();
  }

  static async create(name) {
    for (let i = 0; i < 6; i++) {
      const room = new Room(makeCode(), name, true);
      try {
        await room.connect();
        return room;
      } catch (e) {
        if (e.code === 'taken') continue; // kod band bo'lsa yangisini sinaymiz
        throw e;
      }
    }
    throw fail('taken', "Xona kodi yaratib bo'lmadi, qayta urining.");
  }

  static async join(code, name) {
    const room = new Room(normalizeCode(code), name, false);
    await room.connect();
    return room;
  }

  async connect() {
    const supabase = getSupabase();
    if (!supabase) throw fail('nosupabase', "Onlayn rejim sozlanmagan. Menyudagi 'Onlayn sozlash' dan Supabase kalitlarini kiriting.");
    this.sb = supabase;
    const ch = supabase.channel(`brick-soldiers:${this.code}`, {
      config: { broadcast: { self: false }, presence: { key: this.id } },
    });
    this.ch = ch;

    ch.on('presence', { event: 'sync' }, () => this._sync());
    ch.on('broadcast', { event: 'm' }, ({ payload }) => this._msg.forEach(f => f(payload)));

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(fail('timeout', "Serverga ulanib bo'lmadi (vaqt tugadi). Supabase manzili brauzerda ochilishini tekshiring.")), 12000);
      ch.subscribe((status, err) => {
        console.log('[Supabase Realtime]', status, err || '');
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer);
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          clearTimeout(timer);
          if (this.ready) this._closed.forEach(f => f(status));
          else {
            const detail = err && err.message ? ` (${err.message})` : '';
            reject(fail('conn', `Ulanishda xato: ${status}${detail}. Supabase URL/kalitni, internetni va Realtime sozlamasini tekshiring.`));
          }
        }
      });
    });

    // Xonadagi mavjud o'yinchilarni (presence) bilib olish
    await new Promise(res => {
      if (this.synced) return res();
      const t = setTimeout(res, 1800);
      const off = this.onPlayers(() => { clearTimeout(t); off(); res(); });
    });

    const list = this.players;
    if (this.isHost && list.some(p => p.host)) {
      await this.leave();
      throw fail('taken', 'Bu kod band.');
    }
    if (!this.isHost) {
      if (!list.some(p => p.host)) {
        await this.leave();
        throw fail('notfound', 'Bunday xona topilmadi. Kodni tekshiring.');
      }
      if (list.length >= MAX_PLAYERS) {
        await this.leave();
        throw fail('full', `Xona to'lgan (${MAX_PLAYERS} tagacha o'yinchi).`);
      }
    }

    await ch.track({ id: this.id, name: this.name, host: this.isHost, t: Date.now() });
    this.ready = true;
    this._sync();
  }

  _sync() {
    const state = this.ch.presenceState();
    this.players = Object.values(state)
      .map(a => a[0])
      .filter(Boolean)
      .sort((a, b) => a.t - b.t || String(a.id).localeCompare(String(b.id)));
    this.synced = true;
    this._pl.forEach(f => f(this.players));
  }

  hasHost() { return this.players.some(p => p.host); }

  onPlayers(fn) { this._pl.add(fn); return () => this._pl.delete(fn); }
  onMsg(fn) { this._msg.add(fn); return () => this._msg.delete(fn); }
  onClosed(fn) { this._closed.add(fn); return () => this._closed.delete(fn); }

  send(payload) {
    if (!this.ch || !this.ready) return;
    this.ch.send({ type: 'broadcast', event: 'm', payload }).catch?.(() => {});
  }

  async leave() {
    this.ready = false;
    this._pl.clear(); this._msg.clear(); this._closed.clear();
    const ch = this.ch;
    this.ch = null;
    if (!ch) return;
    try { await ch.untrack(); } catch (e) { /* e'tiborsiz */ }
    try { await this.sb.removeChannel(ch); } catch (e) { /* e'tiborsiz */ }
  }
}
