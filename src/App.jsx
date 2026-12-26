import { useEffect, useRef, useState } from 'react';
import { createGame, WEAPONS, MEDKIT, ADMIN_CODE } from './game.js';
import { Room, normalizeCode, MAX_PLAYERS } from './net.js';
import { hasSupabase, getConfig, saveConfig, checkConfigFormat, testConnection } from './supabase.js';

const BUILD = "v6 · bepul qurollar + do'kon + onlayn + mobil";
const persistAdmin = on => {
  try { if (on) localStorage.setItem('bsAdmin', '1'); else localStorage.removeItem('bsAdmin'); } catch (e) { /* ixtiyoriy */ }
};
const readAdmin = () => { try { return localStorage.getItem('bsAdmin') === '1'; } catch (e) { return false; } };
const cleanName = s => (s || '').trim().slice(0, 12) || 'Askar';
const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  (('ontouchstart' in window) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));

/* ---------- Sensorli joystik ---------- */
function Joystick({ onMove }) {
  const baseRef = useRef(null);
  const knobRef = useRef(null);
  const pid = useRef(null);
  const R = 46;

  const update = e => {
    const r = baseRef.current.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    const m = Math.min(1, d / R);
    if (d > 0) { dx /= d; dy /= d; }
    knobRef.current.style.transform = `translate(${dx * m * R}px, ${dy * m * R}px)`;
    onMove(dx * m, dy * m);
  };
  const reset = () => {
    pid.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
    onMove(0, 0);
  };

  return (
    <div
      className="joy" ref={baseRef}
      onPointerDown={e => { e.preventDefault(); pid.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={e => { if (e.pointerId === pid.current) update(e); }}
      onPointerUp={e => { if (e.pointerId === pid.current) reset(); }}
      onPointerCancel={e => { if (e.pointerId === pid.current) reset(); }}
    >
      <div className="joy-knob" ref={knobRef}></div>
    </div>
  );
}

/* ---------- Do'kon kartasi ---------- */
function WeaponCard({ w, owned, equipped, coins, onBuy, onEquip }) {
  const dps = (w.dmg * w.pellets / w.rate).toFixed(0);
  return (
    <div className={`card ${equipped ? 'eq' : ''}`}>
      <div className="card-name">{w.name}</div>
      <div className="card-stats">
        {w.oneShot
          ? <span><b>1 o'q = 1 zombi</b> · boss: 2 o'q</span>
          : <><span>Zarar <b>{(w.dmg * w.pellets).toFixed(1)}</b></span><span>Soniyasiga <b>{dps}</b></span></>}
        <span>Magazin <b>{w.mag}</b></span>
      </div>
      {owned
        ? <button className="alt" disabled={equipped} onClick={() => onEquip(w.id)}>{equipped ? 'Qo\'lingizda' : 'Qo\'lga olish'}</button>
        : <button disabled={coins < w.price} onClick={() => onBuy(`w${w.id}`)}>{w.price} 🪙 — sotib olish</button>}
    </div>
  );
}

export default function App() {
  const boxRef = useRef(null);
  const gameRef = useRef(null);
  const roomRef = useRef(null);
  const lobbyMsgOff = useRef(null);
  const hostLeftRef = useRef(() => {});
  const bannerTimer = useRef(null);
  const shopRef = useRef(false);
  const flagsRef = useRef({ playing: false, inBreak: false });

  const [screen, setScreen] = useState('loading'); // loading | menu | join | lobby | play
  const [progress, setProgress] = useState(0);
  const [name, setName] = useState(() => {
    try { return localStorage.getItem('brickSoldiersName') || ''; } catch (e) { return ''; }
  });
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [roomInfo, setRoomInfo] = useState(null);
  const [lobbyPlayers, setLobbyPlayers] = useState([]);
  const [copied, setCopied] = useState(false);
  const [touchUI, setTouchUI] = useState(isTouchDevice);
  const [online, setOnline] = useState(() => hasSupabase());
  const [isAdmin, setIsAdmin] = useState(readAdmin);
  const [adminInput, setAdminInput] = useState('');
  const [adminMsg, setAdminMsg] = useState(null);   // {ok, text}
  const [sbUrl, setSbUrl] = useState(() => getConfig().url);
  const [sbKey, setSbKey] = useState(() => getConfig().key);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState(null);   // {ok, text}

  const [hud, setHud] = useState({
    hp: 100, coins: 0, weapon: 0, owned: [true], ammo: 15, mag: 15, reloading: false,
    wave: 1, score: 0, best: 0, boss: null, inBreak: false, breakLeft: 0, players: [],
  });
  const [bannerText, setBannerText] = useState('');
  const [hurt, setHurt] = useState(false);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(null);
  const [shopOpen, setShopOpen] = useState(false);

  const setShop = open => {
    shopRef.current = open;
    setShopOpen(open);
    if (gameRef.current) gameRef.current.setShop(open);
  };

  // ---------- o'yin dvigatelini ishga tushirish ----------
  useEffect(() => {
    const game = createGame(boxRef.current, {
      onHud: setHud,
      onBanner: (text, ms) => {
        setBannerText(text);
        clearTimeout(bannerTimer.current);
        bannerTimer.current = setTimeout(() => setBannerText(''), ms);
      },
      onHurt: () => { setHurt(true); setTimeout(() => setHurt(false), 60); },
      onState: s => {
        if (s === 'play') { setPaused(false); setOver(null); setScreen('play'); }
        else if (s === 'paused') setPaused(true);
      },
      onOver: info => { setOver(info); shopRef.current = false; setShopOpen(false); },
      onHostLeft: () => hostLeftRef.current(),
      onAdmin: on => { persistAdmin(on); setIsAdmin(on); },
    });
    gameRef.current = game;
    if (readAdmin()) game.setAdmin(true);
    let dead = false;
    game.loadModels(p => !dead && setProgress(p))
      .then(() => { if (!dead) setScreen('menu'); })
      .catch(e => { console.error(e); if (!dead) setError("Modellar yuklanmadi. Sahifani serverdan (npm run dev) oching."); });

    const onFirstTouch = () => setTouchUI(true);
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });

    const onKey = e => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'KeyB' && flagsRef.current.playing && flagsRef.current.inBreak) setShop(!shopRef.current);
      else if (e.code === 'Escape' && shopRef.current) setShop(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      dead = true;
      clearTimeout(bannerTimer.current);
      window.removeEventListener('touchstart', onFirstTouch);
      window.removeEventListener('keydown', onKey);
      game.dispose();
      if (roomRef.current) roomRef.current.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playing = screen === 'play';
  flagsRef.current = { playing, inBreak: hud.inBreak && !hud.free };

  // Tanaffus tugagach do'kon yopiladi
  useEffect(() => {
    if (!hud.inBreak && shopRef.current) setShop(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.inBreak]);

  // ---------- yordamchilar ----------
  const saveName = () => {
    const n = cleanName(name);
    try { localStorage.setItem('brickSoldiersName', n); } catch (e) { /* ixtiyoriy */ }
    return n;
  };

  const leaveToMenu = async (msg = '') => {
    if (lobbyMsgOff.current) { lobbyMsgOff.current(); lobbyMsgOff.current = null; }
    setShop(false);
    gameRef.current.stop();
    const room = roomRef.current;
    roomRef.current = null;
    setRoomInfo(null);
    setLobbyPlayers([]);
    setOver(null);
    setPaused(false);
    setBannerText('');
    setError(msg);
    setScreen('menu');
    if (room) await room.leave();
  };
  hostLeftRef.current = () => leaveToMenu('Xona egasi (host) chiqib ketdi. Xona yopildi.');

  const attachRoom = room => {
    roomRef.current = room;
    setRoomInfo({ code: room.code, isHost: room.isHost });
    setLobbyPlayers(room.players);
    room.onPlayers(list => setLobbyPlayers(list));
    room.onClosed(() => hostLeftRef.current());
    if (!room.isHost) {
      lobbyMsgOff.current = room.onMsg(m => {
        if (m && m.t === 'start') {
          if (lobbyMsgOff.current) { lobbyMsgOff.current(); lobbyMsgOff.current = null; }
          gameRef.current.startNet(room, cleanName(name));
        }
      });
    }
    setScreen('lobby');
  };

  // ---------- menyu amallari ----------
  const startSolo = free => { setError(''); gameRef.current.startSolo(saveName(), !!free); };

  const submitAdmin = () => {
    if (adminInput.trim().toLowerCase() === ADMIN_CODE) {
      persistAdmin(true); setIsAdmin(true); gameRef.current.setAdmin(true);
      setAdminMsg({ ok: true, text: "Admin yoqildi ✓ RPG va Super avtomat ochildi." });
    } else setAdminMsg({ ok: false, text: "Kod noto'g'ri." });
    setAdminInput('');
  };
  const adminOff = () => {
    persistAdmin(false); setIsAdmin(false); gameRef.current.setAdmin(false);
    setAdminMsg({ ok: true, text: "Admin o'chirildi." });
  };

  // Menyuda ko'rinmaydi: sarlavhani 5 marta bossangiz — admin kodi, versiya yozuvini 5 marta bossangiz — onlayn sozlash
  const tapRef = useRef({ k: '', n: 0, t: 0 });
  const secretTap = kind => {
    const r = tapRef.current;
    const t = Date.now();
    if (r.k !== kind || t - r.t > 1500) r.n = 0;
    r.k = kind; r.t = t; r.n++;
    if (r.n >= 5) {
      r.n = 0;
      if (kind === 'admin') { setAdminMsg(null); setScreen('admin'); } else openSetup();
    }
  };

  const openSetup = () => { setError(''); setTestMsg(null); setScreen('setup'); };

  const saveAndTest = async () => {
    const bad = checkConfigFormat(sbUrl, sbKey);
    if (bad) { setTestMsg({ ok: false, text: bad }); return; }
    saveConfig(sbUrl, sbKey);
    setOnline(true);
    setTesting(true); setTestMsg(null);
    try { setTestMsg(await testConnection(sbUrl, sbKey)); }
    catch (e) { setTestMsg({ ok: false, text: String(e.message || e) }); }
    finally { setTesting(false); }
  };

  const createRoom = async () => {
    if (!hasSupabase()) { openSetup(); return; }
    setError(''); setBusy(true);
    try { attachRoom(await Room.create(saveName())); }
    catch (e) { setError(e.message || "Xona yaratib bo'lmadi."); }
    finally { setBusy(false); }
  };

  const joinRoom = async () => {
    if (!hasSupabase()) { openSetup(); return; }
    const code = normalizeCode(codeInput);
    if (code.length !== 6) { setError("Kod 6 ta belgidan iborat bo'lishi kerak."); return; }
    setError(''); setBusy(true);
    try { attachRoom(await Room.join(code, saveName())); }
    catch (e) { setError(e.message || "Qo'shilib bo'lmadi."); }
    finally { setBusy(false); }
  };

  const hostStart = () => {
    const room = roomRef.current;
    if (!room) return;
    gameRef.current.startNet(room, cleanName(name));
    gameRef.current.broadcastStart();
  };

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(roomInfo.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch (e) { /* ixtiyoriy */ }
  };

  const game = () => gameRef.current;

  return (
    <>
      <div id="game" ref={boxRef}></div>

      {/* ---------- HUD ---------- */}
      {playing && (
        <div id="hud" className={touchUI ? 'touch' : ''}>
          <div className="hud-top">
            <div className="stat"><span>To'lqin</span><b>{hud.wave}</b></div>
            <div className="stat"><span>Ochko</span><b>{hud.score}</b></div>
            {!hud.free && <div className="stat coin"><span>Tanga</span><b>{hud.coins}</b></div>}
            <div className="stat hide-sm"><span>Rekord</span><b>{hud.best}</b></div>
          </div>

          {hud.players.length > 1 && (
            <div className="team">
              {hud.players.map(p => (
                <div className="mate" key={p.id}>
                  <span className="dot" style={{ background: p.color }}></span>
                  <span className="mname">{p.name}{p.me ? ' (siz)' : ''}</span>
                  <div className="mbar"><div style={{ width: `${p.hp}%`, background: p.hp > 0 ? p.color : '#555' }}></div></div>
                </div>
              ))}
            </div>
          )}

          {hud.boss && (
            <div className="bossbar">
              <div className="bossname">{hud.boss.name}</div>
              <div className="bossfill"><div style={{ width: `${hud.boss.pct}%` }}></div></div>
            </div>
          )}

          {hud.inBreak && !hud.boss && (
            <div className="breakbar">
              <span>Keyingi to'lqin: <b>{hud.breakLeft}s</b></span>
              {!hud.free && <button className="mini" onClick={() => setShop(!shopOpen)}>Do'kon{touchUI ? '' : ' (B)'}</button>}
            </div>
          )}

          <div className="hud-bottom">
            <div className="hpbar"><div id="hpfill" style={{ width: `${hud.hp}%` }}></div><span id="hptxt">{Math.ceil(hud.hp)}</span></div>
            <div className="ammo"><b>{hud.reloading ? '…' : hud.ammo}</b> / {hud.mag}</div>
          </div>

          <div className="weapons">
            {WEAPONS.map(w => hud.owned[w.id] && (
              <button key={w.id} className={`slot ${hud.weapon === w.id ? 'on' : ''}`} onClick={() => game().equip(w.id)}>
                <i>{w.id + 1}</i>{w.name}
              </button>
            ))}
          </div>

          <div id="banner" className={bannerText ? 'show' : ''}>{bannerText}</div>
          <div id="hurt" className={hurt ? 'on' : ''}></div>

          {touchUI && !paused && !over && (
            <>
              <Joystick onMove={(x, z) => game().setMove(x, z)} />
              <div className="tbtns">
                <button className="tb small" onPointerDown={e => { e.preventDefault(); game().cycleWeapon(1); }}>⇄</button>
                <button className="tb small" onPointerDown={e => { e.preventDefault(); game().reload(); }}>R</button>
                <button
                  className="tb fire"
                  onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game().setFire(true); }}
                  onPointerUp={() => game().setFire(false)}
                  onPointerCancel={() => game().setFire(false)}
                >OT</button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------- Do'kon ---------- */}
      {playing && shopOpen && hud.inBreak && (
        <div className="overlay shop">
          <h2>Do'kon</h2>
          <p className="shop-top">🪙 <b>{hud.coins}</b> &nbsp;•&nbsp; Keyingi to'lqin: <b>{hud.breakLeft}s</b></p>
          <div className="cards">
            {WEAPONS.filter(w => !w.admin).map(w => (
              <WeaponCard
                key={w.id} w={w} coins={hud.coins}
                owned={!!hud.owned[w.id]} equipped={hud.weapon === w.id}
                onBuy={k => game().buy(k)} onEquip={id => game().equip(id)}
              />
            ))}
            <div className="card">
              <div className="card-name">{MEDKIT.name}</div>
              <div className="card-stats"><span>Jon: <b>{Math.ceil(hud.hp)}</b> / 100</span></div>
              <button disabled={hud.coins < MEDKIT.price || hud.hp >= 100} onClick={() => game().buy('med')}>{MEDKIT.price} 🪙 — olish</button>
            </div>
          </div>
          <button className="alt" onClick={() => setShop(false)}>Yopish</button>
        </div>
      )}

      {/* ---------- Yuklanmoqda ---------- */}
      {screen === 'loading' && (
        <div className="overlay">
          <h1>Brick Soldiers</h1>
          {error ? <p className="err">{error}</p> : <p>3D modellar yuklanmoqda…</p>}
          <div className="progress"><div style={{ width: `${progress * 100}%` }}></div></div>
        </div>
      )}

      {/* ---------- Asosiy menyu ---------- */}
      {screen === 'menu' && (
        <div className="overlay">
          <h1 onClick={() => secretTap('admin')}>Brick Soldiers</h1>
          <h2>Zombi hujumi</h2>
          <label className="field">
            <span>Ismingiz</span>
            <input value={name} maxLength={12} placeholder="Askar" onChange={e => setName(e.target.value)} />
          </label>
          <div className="menu-btns">
            <button onClick={() => startSolo(true)}>Yolg'iz · Bepul qurollar</button>
            <button onClick={() => startSolo(false)}>Yolg'iz · Do'kon rejimi</button>
            <button disabled={busy} onClick={createRoom}>{busy ? 'Ulanmoqda…' : 'Xona yaratish'}</button>
            <button className="alt" disabled={busy} onClick={() => { setError(''); if (hasSupabase()) setScreen('join'); else openSetup(); }}>Xonaga qo'shilish</button>
            <p className="small modes">Bepul: hamma oddiy qurol boshidan ochiq. Do'kon: tanga yig'ib sotib olasiz.</p>
          </div>
          {error && <p className="err">{error}</p>}
          <p className="build" onClick={() => secretTap('setup')}>{BUILD}</p>
          <p className="portrait-hint">📱 Telefonni yotiq (gorizontal) holatda ushlang — o'ynash qulayroq.</p>
          <ul className="help">
            {touchUI ? (
              <>
                <li>Chap pastda <b>joystik</b> — harakat</li>
                <li>Ekranni <b>barmoq bilan surib</b> nishon oling, <b>OT</b> tugmasi — o'q uzish</li>
              </>
            ) : (
              <>
                <li><kbd>W A S D</kbd> — harakat · <kbd>Sichqoncha</kbd> — nishon</li>
                <li><kbd>Chap tugma</kbd> / <kbd>Space</kbd> — otish · <kbd>R</kbd> — o'q to'ldirish · <kbd>1-8</kbd> / g'ildirak — qurol · <kbd>B</kbd> — do'kon</li>
              </>
            )}
          </ul>
        </div>
      )}

      {/* ---------- Xonaga qo'shilish ---------- */}
      {screen === 'join' && (
        <div className="overlay">
          <h2>Xonaga qo'shilish</h2>
          <label className="field">
            <span>Ismingiz</span>
            <input value={name} maxLength={12} placeholder="Askar" onChange={e => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Xona kodi (6 ta belgi)</span>
            <input
              className="code-input" value={codeInput} maxLength={6} placeholder="ABC123" autoFocus
              autoCapitalize="characters" autoCorrect="off" spellCheck={false}
              onChange={e => setCodeInput(normalizeCode(e.target.value))}
              onKeyDown={e => { if (e.key === 'Enter') joinRoom(); }}
            />
          </label>
          <div className="menu-btns">
            <button disabled={busy || codeInput.length !== 6} onClick={joinRoom}>{busy ? 'Ulanmoqda…' : "Qo'shilish"}</button>
            <button className="alt" disabled={busy} onClick={() => { setError(''); setScreen('menu'); }}>Orqaga</button>
          </div>
          {error && <p className="err">{error}</p>}
        </div>
      )}

      {/* ---------- Onlayn sozlash ---------- */}
      {screen === 'setup' && (
        <div className="overlay">
          <h2>Onlayn rejim sozlamasi</h2>
          <p className="small">
            Supabase dashboard → <b>Project Settings → API</b> dan <b>Project URL</b> va <b>anon public</b> kalitni nusxalab qo'ying.
            Bir marta kiritsangiz yetadi — brauzer eslab qoladi.
          </p>
          <label className="field">
            <span>Project URL</span>
            <input value={sbUrl} placeholder="https://abcdxyz.supabase.co" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              onChange={e => setSbUrl(e.target.value)} />
          </label>
          <label className="field">
            <span>anon public kalit</span>
            <input value={sbKey} placeholder="eyJ... yoki sb_publishable_..." autoCapitalize="off" autoCorrect="off" spellCheck={false}
              onChange={e => setSbKey(e.target.value)} />
          </label>
          <div className="menu-btns">
            <button disabled={testing} onClick={saveAndTest}>{testing ? 'Tekshirilmoqda…' : 'Saqlash va tekshirish'}</button>
            <button className="alt" disabled={testing} onClick={() => setScreen('menu')}>Orqaga</button>
          </div>
          {testMsg && <p className={testMsg.ok ? 'okmsg' : 'err'}>{testMsg.text}</p>}
        </div>
      )}

      {/* ---------- Admin kodi ---------- */}
      {screen === 'admin' && (
        <div className="overlay">
          <h2>Admin kodi</h2>
          <p className="small">Kodni kiriting — RPG va Super avtomat (1 o'q = 1 zombi) har o'yinda boshidan ochiq bo'ladi.
            O'yin paytida klaviaturada kodni terish ham ishlaydi.</p>
          <label className="field">
            <span>Kod</span>
            <input value={adminInput} placeholder="••••••••" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              onChange={e => setAdminInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') submitAdmin(); }} />
          </label>
          <div className="menu-btns">
            <button onClick={submitAdmin}>Tasdiqlash</button>
            {isAdmin && <button className="alt" onClick={adminOff}>Adminni o'chirish</button>}
            <button className="alt" onClick={() => setScreen('menu')}>Orqaga</button>
          </div>
          {isAdmin && !adminMsg && <p className="okmsg">Admin yoqilgan ✓</p>}
          {adminMsg && <p className={adminMsg.ok ? 'okmsg' : 'err'}>{adminMsg.text}</p>}
        </div>
      )}

      {/* ---------- Lobbi ---------- */}
      {screen === 'lobby' && roomInfo && (
        <div className="overlay">
          <h2>Xona kodi</h2>
          <div className="code-box" onClick={copyCode} title="Nusxalash">{roomInfo.code}</div>
          <p>{copied ? 'Nusxalandi ✓' : "Do'stlaringizga shu kodni yuboring (bosib nusxalang)."}</p>
          <div className="lobby-list">
            {lobbyPlayers.map(p => (
              <div className="lobby-row" key={p.id}>
                <span>{p.name}</span>
                {p.host && <em>host</em>}
              </div>
            ))}
            {lobbyPlayers.length === 0 && <div className="lobby-row"><span>…</span></div>}
          </div>
          <p className="small">{lobbyPlayers.length} / {MAX_PLAYERS} o'yinchi</p>
          <div className="menu-btns">
            {roomInfo.isHost
              ? <button onClick={hostStart}>O'yinni boshlash</button>
              : <p>Host o'yinni boshlashini kutyapmiz…</p>}
            <button className="alt" onClick={() => leaveToMenu()}>Chiqish</button>
          </div>
        </div>
      )}

      {/* ---------- Pauza ---------- */}
      {playing && paused && (
        <div className="overlay">
          <h2>Pauza</h2>
          <button onClick={() => game().togglePause()}>Davom etish</button>
          <button className="alt" onClick={() => leaveToMenu()}>Menyuga chiqish</button>
        </div>
      )}

      {/* ---------- O'yin tugadi ---------- */}
      {playing && over && (
        <div className="overlay">
          <h1>O'yin tugadi</h1>
          <p>{over.wave}-to'lqinga yetdingiz. Ochko: {over.score} • Rekord: {over.best}</p>
          <div className="menu-btns">
            {over.canRestart
              ? <button onClick={() => game().restart()}>Qayta boshlash</button>
              : <p>Host qayta boshlashini kuting…</p>}
            <button className="alt" onClick={() => leaveToMenu()}>Menyuga chiqish</button>
          </div>
        </div>
      )}
    </>
  );
}
