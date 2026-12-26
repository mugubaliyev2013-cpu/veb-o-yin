# Brick Soldiers — Zombi hujumi (onlayn, Supabase)

React + Vite + Three.js. Modellar `Soldiers_STL.zip` dan (`public/models/`).
Onlayn rejim **Supabase Realtime** orqali ishlaydi — jadval (database) yaratish shart emas.

## 1) Supabase'ni sozlash (bir marta)
1. https://supabase.com/dashboard da yangi **Project** yarating (yoki mavjudini oching). Jadval yaratish shart emas.
2. **Project Settings → API** dan ikkita narsani oling: **Project URL** va **anon public** kalit.
3. O'yinni oching → **Xona yaratish** ni bosing (sozlanmagan bo'lsa sozlash oynasi o'zi ochiladi; yoki menyudagi kulrang versiya yozuvini 5 marta bosing) → ikkalasini qo'ying → **Saqlash va tekshirish**.
   Tekshiruv "Ulanish ishlayapti ✓" desa, tayyor. Aks holda xato sababini aniq yozadi (kalit noto'g'ri, URL xato,
   loyiha to'xtatilgan, Realtime ruxsati yo'q, tarmoq bloklangan...).
   (Xohlasangiz `.env.example` ni `.env` qilib ham to'ldirsangiz bo'ladi — o'yin ichidagi sozlama ustun turadi.)
4. Realtime xatosi chiqsa: dashboard → **Realtime → Settings** da ochiq (public) kanallarga ruxsat yoqilgan bo'lsin.

> `anon` kalit ochiq kalit — brauzerda bo'lishi normal. `service_role` kalitni **hech qachon** qo'ymang (o'yin buni rad etadi).

## 2) Ishga tushirish (VS Code terminali, Node.js 18+)

    npm install
    npm run dev

## 3) Boshqa telefon qo'shilishi uchun
Ikkinchi qurilma o'yin sahifasini ochishi kerak. Ikki yo'l:
- **Bir Wi-Fi'da:** `npm run dev -- --host` — terminalda chiqqan `Network: http://192.168.x.x:5173` manzilini ikkala telefonda oching.
- **Istalgan tarmoqda (tavsiya):** `npm run build` qiling va `dist/` papkasini bepul hostingga qo'ying
  (masalan https://app.netlify.com/drop — papkani sudrab tashlash kifoya). Chiqqan `https://...` manzilni hamma ochadi.
  Har bir qurilmada **Onlayn sozlash** ni bir marta to'ldirish kerak (yoki build'dan oldin `.env` ni to'ldiring — shunda hamma uchun tayyor bo'ladi).

Sinash: 1-telefonda **Xona yaratish** → 6 talik kod chiqadi. 2-telefonda **Xonaga qo'shilish** → kodni teradi → lobbida ikkalasi ko'rinadi.

## Menyu
- **Ism** — o'yinchi nomi (12 belgigacha), boshlarida ko'rinib turadi.
- **Yolg'iz o'ynash** — internet shart emas.
- **Xona yaratish** — 6 talik kod beradi (masalan `K7P2QX`). Host o'yinni lobbida boshlaydi.
- **Xonaga qo'shilish** — kodni terib kiriladi. Xona topilmasa yoki to'lgan bo'lsa (4 kishi) xabar chiqadi.

## Onlayn o'yin qanday ishlaydi
- **Host** zombilar, to'lqinlar, zarar va sog'liq paketlarini hisoblaydi va holatni ~10 marta/soniya yuboradi.
- Har bir o'yinchi **o'z harakatini** o'zi boshqaradi va o'z holatini yuboradi (nishon, otish).
- Hamma o'yinchi o'lsa o'yin tugaydi. To'lqin tugaganda o'lganlar 60 jon bilan tiriladi.
- Host chiqib ketsa xona yopiladi.

## Cheklovlar
- Xonada 4 tagacha o'yinchi (`src/net.js` → `MAX_PLAYERS`; ko'paytirsangiz xabarlar soni ham oshadi).
- Supabase'ning bepul rejasida Realtime xabarlar soni cheklangan (soniyasiga ~100 ta xabar, barcha xonalar uchun umumiy).
  Bu bir nechta 4 kishilik xonaga yetadi, lekin ko'p xona bir vaqtda o'ynasa pullik rejaga o'tish kerak bo'ladi.
  Xabar chastotasi `src/game.js` boshida: `INPUT_HZ`, `SNAP_HZ`.
- Bu "ishonchli" (anti-cheat) tizim emas: o'yinchilar bir-birining holatiga ishonadi — do'stlar bilan o'ynash uchun mos.

## Tuzilma
- `src/App.jsx` — menyu, lobbi, HUD (React)
- `src/game.js` — o'yin dvigateli (Three.js): yolg'iz / host / guest rejimlari
- `src/net.js` — Supabase xona logikasi (kod yaratish, qo'shilish, presence, xabarlar)
- `src/supabase.js` — Supabase klienti
- `public/models/` — 14 ta STL (Glock uchun `Pistol_Whole` ham)

## Boshqaruv
**Kompyuter:** WASD — harakat · Sichqoncha — nishon · Chap tugma/Space — otish · R — o'q to'ldirish ·
1–6 yoki g'ildirak/Q — qurol almashtirish · B — do'kon (to'lqinlar orasida) · P — pauza (faqat yolg'iz rejimda)

**Telefon/planshet** (avtomatik aniqlanadi, telefonni yotiq ushlang):
- chap pastda **joystik** — harakat
- ekranni **barmoq bilan bosib/surib** — nishon olish
- o'ngda katta **OT** tugmasi — o'q uzish (ekranga tegmasangiz, eng yaqin zombiga avto-nishon oladi)
- **R** — qayta o'q to'ldirish, **⇄** — keyingi qurol, pastdagi qurol tugmalari — tanlash
- to'lqinlar orasida tepada **Do'kon** tugmasi chiqadi

## Ikki xil yolg'iz o'yin
- **Bepul qurollar:** hamma oddiy qurol boshidan ochiq, **1–8** tugmalari bilan almashtirasiz. Do'kon yo'q.
- **Do'kon rejimi:** faqat Glock bilan boshlaysiz, tanga yig'ib qurol sotib olasiz. Onlayn xonalar ham shu rejimda.

## Qurollar va do'kon
Boshida faqat **Glock 17** (bepul). Zombilarni o'ldirib **tanga** yig'asiz, to'lqin tugagach do'kon 15 soniya ochiladi
(`B` yoki "Do'kon" tugmasi):

| Qurol | Narx | Xususiyati |
|---|---|---|
| Glock 17 | bepul | bitta-bitta otadi, aniq |
| Mikro avtomat | 400 | tez, 32 o'q |
| AK avtomat | 900 | tez va kuchli |
| Pompa miltiq | 1400 | 8 ta o'q sochma, yaqinda kuchli |
| Snayper | 2200 | bitta o'q bir nechta zombini teshib o'tadi |
| Pulemyot | 3800 | juda tez, 120 o'q |
| Dori qutisi | 120 | to'liq davolanish |

Onlayn rejimda har kim o'z tangasi bilan sotib oladi.

## Admin qurollari (do'konda yo'q)
**RPG** (raketa) va **Super avtomat** do'konda sotilmaydi — faqat admin kodi bilan ochiladi.
Ikkalasi ham: oddiy zombi **1 o'qda**, boss **2 o'qda** o'ladi.

Kod: **`supermen`**
- menyuda **"Brick Soldiers" sarlavhasini 5 marta tez bosing** → kod oynasi ochiladi → kodni kiriting → **Tasdiqlash** (telefonda ham ishlaydi), yoki
- o'yin paytida klaviaturada `supermen` deb tering (kompyuterda).

Admin yoqilgach qurollar har o'yinda boshidan ochiq bo'ladi (**7** va **8** tugmalari / qurol paneli). O'chirish: sarlavhani 5 marta bosib, **Adminni o'chirish** ni tanlang.
Onlayn xonada ham ishlaydi, lekin faqat kodni kiritgan o'yinchida.

> Kod brauzer kodi ichida turadi, shuning uchun u to'liq maxfiy emas — do'stlar o'rtasidagi o'yin uchun yetarli.
> Kodni o'zgartirish: `src/game.js` dagi `ADMIN_CODE`.

## Zombi turlari
Zombi · Yuguruvchi (tez) · Zirhli (shlemli) · Portlovchi (yaqinlashib portlaydi, boshqa zombilarga ham zarar beradi) ·
Tupuruvchi (uzoqdan kislota otadi) · Gigant (katta va kuchli).

## Bosslar (har 5-to'lqinda)
- **TITAN** (5): sakrab yugurib uradi, yerga uradi (qizil doira — undan chiqing!), g'azablanganda yuguruvchilarni chaqiradi
- **ZAHAR MALIKASI** (10): yelpig'ich shaklida kislota otadi, zombilarni chaqiradi
- **BOMBA QIROLI** (15): katta yer urishi, portlovchilarni chaqiradi

Keyingi bosslar (20, 25, ...) kuchliroq bo'lib qaytadi. Boss tepada jon chizig'i bilan ko'rinadi.
