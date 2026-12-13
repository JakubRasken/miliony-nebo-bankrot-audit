/* Generátor short-form klipů z YouTube odkazu — Miliony nebo Bankrot
   - Okamžité načtení všech 23 pre-indexovaných epizod kanálu (episodes/<id>.json)
   - Automatické živé stažení libovolného nového YouTube odkazu přes Cloudflare Worker (bez API klíče)
   - Offline import .SRT / .VTT nebo copy-paste z YouTube „Zobrazit přepis“
   - Dramaturgický scoring (kalibrováno na 180denním auditu 266 příspěvků) + volitelné vylepšení přes Gemini AI */

(function (global) {
  'use strict';

  const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
  const fmtTime = (sec) => {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(r)}` : `${m}:${pad2(r)}`;
  };

  const fmtSrtTime = (sec) => {
    const ms = Math.max(0, Math.round(sec * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const r = ms % 1000;
    return `${pad2(h)}:${pad2(m)}:${pad2(s)},${String(r).padStart(3, '0')}`;
  };

  const extractVideoId = (input) => {
    if (!input) return null;
    const s = input.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const patterns = [
      /[?&]v=([A-Za-z0-9_-]{11})/,
      /youtu\.be\/([A-Za-z0-9_-]{11})/,
      /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
      /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
      /youtube\.com\/live\/([A-Za-z0-9_-]{11})/,
    ];
    for (const rx of patterns) {
      const m = s.match(rx);
      if (m) return m[1];
    }
    return null;
  };

  const cleanSegText = (raw) =>
    String(raw || '')
      .replace(/>>\s*/g, ' — ')
      .replace(/\[(?:Hudba|Smích|Potlesk|Music|Applause)\]/gi, '')
      .replace(/\b(\w{2,})\s+\1\b/gi, '$1')
      .replace(/\s+/g, ' ')
      .trim();

  /* Parse SRT, VTT, or native YouTube "Zobrazit přepis" copy-paste */
  const parseTranscriptText = (raw) => {
    const text = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!text) return [];
    const segs = [];

    if (/-->/.test(text)) {
      const blocks = text.replace(/^WEBVTT[^\n]*\n*/i, '').split(/\n{2,}/);
      const parseTs = (ts) => {
        const parts = ts.trim().replace(',', '.').split(':').map(Number);
        if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
        if (parts.length === 2) return parts[0] * 60 + parts[1];
        return 0;
      };
      for (const b of blocks) {
        const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
        const tsIdx = lines.findIndex((l) => l.includes('-->'));
        if (tsIdx === -1) continue;
        const [a, bTs] = lines[tsIdx].split('-->');
        const body = cleanSegText(lines.slice(tsIdx + 1).join(' ').replace(/<[^>]+>/g, ''));
        if (!body) continue;
        const s = parseTs(a);
        const e = parseTs((bTs || '').split(' ')[0]);
        segs.push([Number(s.toFixed(1)), Number(Math.max(e, s + 1).toFixed(1)), body]);
      }
      return segs;
    }

    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const tsOnly = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;
    const tsInline = /^[\[(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\])]?\s+(.+)$/;
    const toSec = (ts) => {
      const p = ts.split(':').map(Number);
      return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    };

    for (let i = 0; i < lines.length; i++) {
      if (tsOnly.test(lines[i])) {
        const s = toSec(lines[i]);
        const bodyLines = [];
        while (i + 1 < lines.length && !tsOnly.test(lines[i + 1]) && !tsInline.test(lines[i + 1])) {
          bodyLines.push(lines[++i]);
        }
        const body = cleanSegText(bodyLines.join(' '));
        if (body) segs.push([s, s + 4, body]);
      } else {
        const m = lines[i].match(tsInline);
        if (m) {
          const s = toSec(m[1]);
          const body = cleanSegText(m[2]);
          if (body) segs.push([s, s + 4, body]);
        }
      }
    }

    for (let i = 0; i < segs.length - 1; i++) {
      segs[i][1] = Math.max(segs[i][0] + 1, Math.min(segs[i + 1][0], segs[i][0] + 8));
    }
    if (segs.length) return segs;

    const words = text.split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i += 12) {
      const s = Number(((i / 12) * 3.5).toFixed(1));
      segs.push([s, Number((s + 3.5).toFixed(1)), words.slice(i, i + 12).join(' ')]);
    }
    return segs;
  };

  const normSeg = (seg) =>
    Array.isArray(seg)
      ? [Number(seg[0]) || 0, Number(seg[1]) || 0, String(seg[2] || '')]
      : [Number(seg?.s) || 0, Number(seg?.e) || 0, String(seg?.t || '')];

  /* Build sentence-aligned units from timed segments */
  const buildSentences = (rawSegs) => {
    const out = [];
    let cur = null;
    for (const rawSeg of rawSegs) {
      const [s, e, rawText] = normSeg(rawSeg);
      const hasTurn = />>/.test(rawText);
      const t = cleanSegText(rawText);
      if (!t) continue;
      const parts = t.split(/(?<=[.?!])\s+/).filter(Boolean);
      const totalChars = Math.max(1, parts.reduce((acc, p) => acc + p.length, 0));
      let cursor = s;
      parts.forEach((part, pi) => {
        const dur = Math.max(0.4, ((part.length / totalChars) * Math.max(0.5, e - s)));
        const ps = Number(cursor.toFixed(1));
        const pe = Number(Math.min(e, cursor + dur).toFixed(1));
        cursor += dur;
        const cleanPart = part.replace(/^—\s*/, '').trim();
        if (!cleanPart) return;
        const startsNew = !cur || /[.?!]$/.test(cur.t) || (ps - cur.e > 1.3) || (cur.t.split(/\s+/).length >= 22);
        if (startsNew) {
          if (cur) out.push(cur);
          cur = { s: ps, e: pe, t: cleanPart, turns: (pi === 0 && hasTurn) ? 1 : 0 };
        } else {
          cur.t += ' ' + cleanPart;
          cur.e = pe;
          if (pi === 0 && hasTurn) cur.turns += 1;
        }
      });
    }
    if (cur) out.push(cur);
    return out;
  };

  /* REGEX RULES CALIBRATED ON 180-DAY, 266-POST AUDIT */
  const RX_WEAK_START = /^(?:ale|proto|protože|mimochodem|ostatně|a pak|takže|no|jo|jako|známe|znáš|vlastně|eh+|ehm|hele|nicméně|každopádně|a teď|totiž|to je|on |ona |oni |my jsme|pak |třeba )/i;
  const RX_SKIP_META = /\b(odebírej|odběr|zvoneček|herohero|hero hero|sponzor\w*|partner\w* dílu|vítejte u dalšího|dneska se podíváme|v dnešním díle|na konci epizody|pište nám do koment|děkujeme za sledování|posloucháte podcast)\b/i;
  const RX_MONEY_NUM = /\b\d[\d\s,.]*\s*(?:%|procent\w*|kč|korun\w*|tis\.?|tisíc\w*|mil\.?|milion\w*|miliard\w*|bilion\w*|euro|eur|dolar\w*|tun\w*)\b/gi;
  const RX_UNIT_NUM = /\b\d[\d\s,.]*\s*(?:let\w*|rok\w*|měsíc\w*|lidí|obyvatel|dětí|bytů|firem|zemí)\b/gi;
  const RX_WORD_MONEY = /\b(půl milion\w*|miliard\w*|milion\w* korun|desítky milion\w*|stovky tisíc|polovin\w* populace|většina lidí|devadesát procent|osmdesát procent|sedmdesát procent)\b/gi;
  const RX_CZ_ANCHOR = /\b(česk\w*|češ\w*|čech\w*|čr|prah\w*|praž\w*|morav\w*|brn\w*|polsk\w*|polác\w*|německ\w*|evrop\w*|dánsk\w*|švédsk\w*|slovensk\w*|plzeň\w*|pivo|plat\w*|mzd\w*|hypoték\w*|nájem\w*|byt\w*|panelák\w*|důchod\w*|dan[ěí]\w*|dávk\w*|stát\w*|vlád\w*|babiš\w*|fial\w*|eet|lidl\w*|kofol\w*|škod\w*|strnad\w*|kellner\w*|clash\w*|škol\w*|ekonomik\w*|inflac\w*)\b/gi;
  const RX_SECOND_PERSON = /\b(máš|bys|představ si|představte si|tvůj|tvoj\w*|vyděláváš|koupíš|šel bys|dal bys|chceš|ty bys|platíš|musíš|nemáš|nedosáhneš|zkus si|otevřeš)\b/gi;
  const RX_CONTRAST = /\b(jenže|přesto|místo toho|oproti|zatímco|naopak|paradox\w*|ve skutečnosti|nikdo nečekal|největší chyba|problém je|realita je|zákaz\w*|prohibic\w*|krach\w*|zkrachuj\w*|proděl\w*|ztrat\w*|vyděl\w*|deport\w*|nelegáln\w*|dvojnásob\w*|násobně|nejdražší|největší|nikdy nevydělá|tržb\w*|zisk\w*|marž\w*|náklad\w*|restaurac\w*|zaměňov\w*)\b/gi;
  const RX_FB_MAGNET = /\b(ozempic\w*|zhubn\w*|hubnut\w*|diet\w*|zdrav\w*|cukr\w*|generac\w*|dědictv\w*|majetek\w*|vlast\w*|válk\w*|babiš\w*|eet|důchod\w*|šedesát\w*|evrop\w*|migrant\w*|uprchlí\w*|muslim\w*|stát\w*|dan[ěí]|dávk\w*|polsk\w*|deport\w*)\b/i;
  const RX_LUXURY = /\b(herm[eè]s|kabelk\w*|gucci|rolex\w*|hodink\w*|luxusn\w*|miliardář\w*)\b/i;
  const RX_WEAK_BANTER = /\b(hahaha|hehe|káv[auy]|kafe|podcast\w*|dynastie|ping pong)\b/i;
  const RX_FILLERS = /\b(eh+|ehm|jako|prostě|vlastně|že jo|totiž|jakoby|nevím|takový|taková|takové|nějaký|nějaká|nějaké|tady tohle|no jo)\b/gi;

  const CENSOR_CHECKS = [
    { rx: /\bkokain\w*/gi, key: 'KOKAIN', platforms: 'TikTok', safeBanner: (s) => s.replace(/kokain\w*/gi, 'BÍLÝ PRÁŠEK ❄️'), note: 'Pro TikTok nahradit v banneru/titulcích za „bílý prášek ❄️“ + utlumit 0,15 s (FB/IG nechávají ekonomický kontext).' },
    { rx: /\bkratom\w*/gi, key: 'KRATOM', platforms: 'Facebook + TikTok', safeBanner: (s) => s.replace(/kratom\w*/gi, 'ZELENÝ PRÁŠEK 🍵'), note: 'KRITICKÉ: Facebook i TikTok blokují slovo KRATOM (113× pád FB, 53× TT)! Pro FB i TT použít „zelený prášek 🍵“.' },
    { rx: /\b(konop\w*|tráv[auy]|marihuan\w*)\b/gi, key: 'KONOPÍ', platforms: 'Facebook', safeBanner: (s) => s.replace(/konop\w*/gi, 'SPECIÁLNÍ'), note: 'Facebook omezuje konopná témata (#53 jen 4,2 tis. vs. 62 tis. IG) — pro FB přepiš banner neutrálněji.' },
    { rx: /\b(erotick\w*|prostitut\w*|sex\w*|prcat\w*|oráln\w*)\b/gi, key: 'SEX / EROTIKA', platforms: 'TikTok + YT Shorts', safeBanner: (s) => s.replace(/\b(sex\w*|erotick\w*)/gi, '18+'), note: 'Na YT Shorts a TikToku hrozí omezení dosahu (#62 spadl na 520 YT views) — zjemnit text v banneru.' },
    { rx: /\b(čurá\w*|čůrá\w*|kurv\w*|prdel\w*|debil\w*|srat|serou|hovn\w*|vole)\b/gi, key: 'VULGARITA', platforms: 'YouTube Shorts + TikTok', safeBanner: (s) => s.replace(/\b(vole|kurv\w*|čurá\w*|prdel\w*)\b/gi, '').replace(/\s+/g, ' ').trim(), note: 'Na YT Shorts a TikToku jemně vypípat (0,15 s) silné vulgarity.' },
  ];

  const uniq = (arr) => [...new Set(arr.map((x) => x.trim()).filter(Boolean))];

  const cleanBannerSentence = (raw) => {
    let s = String(raw || '')
      .replace(/—/g, ' ')
      .replace(/^(?:eh+|ehm|no|jo|hele|totiž|vlastně|jako|prostě|ale|proto|protože|takže|samozřejmě|a|že|když|nicméně)[,\s]+/gi, '')
      .replace(/^(?:eh+|ehm|no|jo|hele|totiž|vlastně|jako|prostě|ale|takže|a)[,\s]+/gi, '')
      .replace(/\b(eh+|ehm|že jo|jakože|prostě|vlastně|vole)\b[,\s]*/gi, '')
      .replace(/\s+([,?.!])/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  };

  /* Generate crisp Czech 2-line white banner + 4 platform copy variants */
  const generateCopy = (win, epTitle) => {
    const nums = win.nums;
    const anchors = win.anchors;

    const rankedSents = win.sents.map((se) => {
      const cleaned = cleanBannerSentence(se.t);
      const wc = cleaned.split(/\s+/).filter(Boolean).length;
      const fillers = (se.t.match(RX_FILLERS) || []).length;
      let q = 0;
      if (RX_MONEY_NUM.test(cleaned)) q += 8;
      RX_MONEY_NUM.lastIndex = 0;
      if (RX_UNIT_NUM.test(cleaned) || RX_WORD_MONEY.test(cleaned)) q += 5;
      RX_UNIT_NUM.lastIndex = 0; RX_WORD_MONEY.lastIndex = 0;
      if (RX_CZ_ANCHOR.test(cleaned)) q += 4;
      RX_CZ_ANCHOR.lastIndex = 0;
      if (/\?/.test(cleaned)) q += 4;
      if (RX_CONTRAST.test(cleaned)) q += 3;
      RX_CONTRAST.lastIndex = 0;
      if (RX_SECOND_PERSON.test(cleaned)) q += 3;
      RX_SECOND_PERSON.lastIndex = 0;
      if (wc >= 5 && wc <= 15) q += 4;
      if (wc < 4) q -= 6;
      q -= fillers * 2.5;
      return { cleaned, q };
    }).sort((a, b) => b.q - a.q);

    const bestSent = rankedSents[0]?.cleaned || cleanBannerSentence(win.sents[0].t);

    let bannerRaw = bestSent;
    if (bannerRaw.length > 58) {
      const words = bannerRaw.split(/\s+/);
      let acc = '';
      for (const w of words) {
        if ((acc + ' ' + w).trim().length > 52) break;
        acc = (acc + ' ' + w).trim();
      }
      bannerRaw = acc.replace(/[,;:\-]+$/, '') + (/\?$/.test(bestSent) ? '?' : '…');
    }
    const emoji = /\?/.test(bannerRaw) ? '😳' : nums.length ? '🤯' : '🔥';
    const bannerStd = `${bannerRaw.toUpperCase()} ${emoji}`;

    let bannerSafe = bannerStd;
    win.censors.forEach((c) => {
      bannerSafe = c.safeBanner(bannerSafe);
    });

    const epCore = (epTitle || '').replace(/\s*\([^)]*\)/g, '').replace(/[?!]+$/g, '').trim();
    const hookSentence = bestSent ? bestSent.charAt(0).toUpperCase() + bestSent.slice(1) : epCore;
    const shortHook = hookSentence.length > 72 ? hookSentence.slice(0, 68).replace(/\s+\S*$/, '') + '…' : hookSentence;

    const hasQ = /\?/.test(shortHook);
    const debateQ = hasQ
      ? 'Jak to vidíte vy? Napište svůj názor do komentářů.'
      : nums.length
        ? 'Čekali jste taková čísla, nebo vás to překvapilo? Napište do komentářů.'
        : 'Souhlasíte s tímhle pohledem, nebo to vidíte jinak? Napište do komentářů.';

    let ttHook = shortHook;
    win.censors.forEach((c) => {
      ttHook = c.safeBanner(ttHook);
    });

    const entityHint = anchors[0]
      ? anchors[0].charAt(0).toUpperCase() + anchors[0].slice(1)
      : epCore.split(/\s+/).slice(0, 3).join(' ');

    return {
      bannerStd,
      bannerSafe: bannerSafe !== bannerStd ? bannerSafe : null,
      fb: {
        title: shortHook,
        caption: `${shortHook} ${emoji}\n\n${debateQ}\n\nCelý díl „${epCore}“ najdeš na YouTube: Miliony nebo Bankrot`,
        tip: 'Facebook řídí komentáře (+0,54) a sdílení (+0,54). Nech na konci ostrý střih a do 5 minut reaguj na první komentář.',
      },
      ig: {
        title: shortHook,
        caption: `${shortHook} ${emoji}\n\nCelý díl na YouTube: Miliony nebo Bankrot`,
        pinned: debateQ,
        tip: 'Klidné 2–4 střihy, velký čitelný 2řádkový banner, bez rozmazaného YouTube end-cardu. Připni komentář s otázkou do 5 minut.',
      },
      tt: {
        title: ttHook,
        caption: `${ttHook} ${emoji} ${hasQ ? 'Co na to říkáš?' : 'Souhlasíš, nebo blbost?'}`,
        tip: win.censors.length
          ? `BEZ YouTube end-cardu a BEZ zmínky „YouTube“! Použij bezpečný banner (${win.censors.map((c) => c.key).join(', ')}).`
          : 'BEZ YouTube end-cardu a BEZ zmínky „YouTube“ v obraze — video se musí čistě zacyklit pro rewatch a sdílení.',
      },
      yt: {
        title: shortHook.toLowerCase().includes(entityHint.toLowerCase())
          ? `${shortHook} ${emoji}`
          : `${entityHint}: ${shortHook} ${emoji}`,
        caption: `${shortHook}\n\nCelá epizoda: ${epCore} (klikni na Související video pod titulkem).`,
        tip: 'V YouTube Studiu připoj přes „Související video“ přímo na dlouhou epizodu — nepoužívej rozmazanou end-card kartu.',
      },
    };
  };

  /* CORE ENGINE: Find top N non-overlapping viral clip windows across the episode */
  const findBestClips = (episode, maxClips = 6) => {
    const rawSegs = episode.segs || [];
    const sents = buildSentences(rawSegs);
    if (!sents.length) return [];

    const totalDur = episode.dur || sents[sents.length - 1].e || 0;
    const minStart = totalDur > 600 ? 45 : 0;
    const maxEnd = totalDur > 600 ? totalDur - 55 : totalDur;

    const collectCandidates = (relaxed) => {
      const list = [];
      for (let i = 0; i < sents.length; i++) {
        if (sents[i].s < minStart) continue;
        // Require clean capitalized start in strict mode (avoid mid-sentence fragment)
        if (!relaxed && !/^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ0-9„"]/.test(sents[i].t)) continue;
        if (sents[i].t.split(/\s+/).length < (relaxed ? 2 : 4)) continue;

        for (const targetDur of [22, 29]) {
          let j = i;
          while (j + 1 < sents.length && sents[j + 1].e - sents[i].s <= targetDur + 4 && sents[j + 1].e <= maxEnd) {
            j++;
          }
          const dur = Number((sents[j].e - sents[i].s).toFixed(1));
          if (dur < (relaxed ? 12 : 17) || dur > 36) continue;

          const winSents = sents.slice(i, j + 1);
          const text = winSents.map((x) => x.t).join(' ').replace(/\s+/g, ' ').trim();
          const words = text.split(/\s+/).filter(Boolean);
          if (words.length < (relaxed ? 18 : 40)) continue;
          if (RX_SKIP_META.test(text)) continue;

          const first4sText = winSents.filter((x) => x.s <= sents[i].s + 4.5).map((x) => x.t).join(' ');
          const lastSent = winSents[winSents.length - 1].t;

          const moneyNums = uniq(text.match(RX_MONEY_NUM) || []);
          const unitNums = uniq(text.match(RX_UNIT_NUM) || []);
          const wordNums = uniq(text.match(RX_WORD_MONEY) || []);
          const nums = uniq([...moneyNums, ...unitNums, ...wordNums]).slice(0, 6);
          const numInFirst4s =
            RX_MONEY_NUM.test(first4sText) || RX_UNIT_NUM.test(first4sText) || RX_WORD_MONEY.test(first4sText);
          RX_MONEY_NUM.lastIndex = 0; RX_UNIT_NUM.lastIndex = 0; RX_WORD_MONEY.lastIndex = 0;

          const anchors = uniq(text.match(RX_CZ_ANCHOR) || []).slice(0, 6);
          const secondP = uniq(text.match(RX_SECOND_PERSON) || []);
          const contrasts = uniq(text.match(RX_CONTRAST) || []);
          const questions = (text.match(/\?/g) || []).length;
          const turns = winSents.reduce((a, b) => a + b.turns, 0);
          const fillersCount = (text.match(RX_FILLERS) || []).length;
          const fillerRatio = fillersCount / Math.max(1, words.length);
          const weakStart = RX_WEAK_START.test(winSents[0].t);
          const weakEnd = /(\.\.\.|…|a\s*$|že\s*$|protože\s*$|když\s*$|takže\s*$|jako\s*$|prostě\s*$)/i.test(lastSent);
          const fbMagnet = RX_FB_MAGNET.test(text);
          const luxury = RX_LUXURY.test(text);
          const weakBanter = RX_WEAK_BANTER.test(text);

          // Uncapped raw score -> calibrated discrimination!
          let rawScore = 10;
          rawScore += Math.min(moneyNums.length, 3) * 14;
          rawScore += Math.min(unitNums.length + wordNums.length, 2) * 8;
          if (numInFirst4s) rawScore += 14;
          rawScore += Math.min(anchors.length, 3) * 7;
          rawScore += Math.min(secondP.length, 2) * 8;
          rawScore += Math.min(contrasts.length, 3) * 7;
          rawScore += Math.min(questions, 2) * 6;
          if (turns >= 1 && turns <= 4) rawScore += 6;
          if (!weakStart) rawScore += 10;
          else rawScore -= 10;
          if (!weakEnd && /[.?!]$/.test(lastSent)) rawScore += 7;
          else if (weakEnd) rawScore -= 10;
          if (dur >= 21 && dur <= 31) rawScore += 6;
          rawScore -= Math.round(fillerRatio * 140);
          if (weakBanter) rawScore -= 24;
          if (fbMagnet) rawScore += 5;
          const wpm = (words.length / dur) * 60;
          if (wpm >= 160 && wpm <= 255) rawScore += 4;

          const f1 = !weakStart;
          const f2 = nums.length > 0 || anchors.length >= 2;
          const f3 = (secondP.length > 0 || contrasts.length > 0 || questions > 0) && !weakBanter;
          const f4 = !weakEnd && dur >= 17 && dur <= 35;
          const formula = [f1, f2, f3, f4].filter(Boolean).length;

          const censors = [];
          CENSOR_CHECKS.forEach((rule) => {
            if (rule.rx.test(text)) censors.push(rule);
            rule.rx.lastIndex = 0;
          });

          const tags = [];
          if (moneyNums.length >= 1 && anchors.length >= 1) tags.push({ lbl: 'IG + YT ekonomika', cls: 'lime' });
          if (fbMagnet) tags.push({ lbl: 'FB 40+ magnet', cls: 'fb' });
          if (luxury) tags.push({ lbl: 'IG/TT (slabší na FB)', cls: 'muted' });
          if (turns >= 1) tags.push({ lbl: 'Ping-pong dialog', cls: 'muted' });
          if (censors.length) tags.push({ lbl: `Pozor: ${censors[0].key}`, cls: 'red' });

          let editNote = `Cílit na 2–4 klidné střihy (${Math.round(dur)} s). `;
          if (weakStart) editNote += 'Střihni cold-openem o 1–2 s později rovnou na jádro věty. ';
          if (moneyNums.length >= 2) editNote += `Obsahuje srovnání (${moneyNums.slice(0, 2).join(' vs. ')}) — ideální na 3s PiP kartu jako u #33! `;
          if (censors.length) editNote += censors[0].note;
          else editNote += 'Utnout 0,2 s po pointě bez rozmazaného YouTube end-cardu.';

          list.push({
            start: sents[i].s,
            end: sents[j].e,
            dur,
            rawScore,
            formula,
            text,
            hook3s: first4sText,
            sents: winSents,
            nums,
            anchors,
            secondP,
            contrasts,
            censors,
            tags,
            editNote,
            weakStart,
          });
        }
      }
      return list;
    };

    let candidates = collectCandidates(false);
    if (candidates.length < 3) {
      candidates = collectCandidates(true);
    }

    candidates.sort((a, b) => b.rawScore - a.rawScore);
    const minSpacing = totalDur < 300 ? 25 : 85;
    const chosen = [];
    for (const cand of candidates) {
      if (chosen.length >= maxClips) break;
      const overlaps = chosen.some(
        (c) => Math.abs(c.start - cand.start) < minSpacing || (cand.start < c.end + 15 && cand.end > c.start - 15)
      );
      if (!overlaps) {
        // Normalize display score cleanly to 62–98 range relative to top score
        cand.score = Math.max(55, Math.min(98, Math.round(cand.rawScore * 0.85)));
        cand.copy = generateCopy(cand, episode.title);
        chosen.push(cand);
      }
    }

    return chosen;
  };

  const toSrt = (segs) =>
    segs
      .map((rawSeg, i) => {
        const [s, e, t] = normSeg(rawSeg);
        return `${i + 1}\n${fmtSrtTime(s)} --> ${fmtSrtTime(e)}\n${cleanSegText(t)}\n`;
      })
      .join('\n');

  const toTxt = (segs, title) =>
    `${title || 'Přepis epizody'}\n${'='.repeat(40)}\n\n` +
    segs
      .map((rawSeg) => {
        const [s, , t] = normSeg(rawSeg);
        return `[${fmtTime(s)}] ${cleanSegText(t)}`;
      })
      .join('\n');

  const toEditorBrief = (episode, chosen) => {
    const lines = [
      `ZADÁNÍ PRO STŘIHAČE — ${episode.title || 'YouTube epizoda'}`,
      episode.id ? `Zdroj: https://www.youtube.com/watch?v=${episode.id}` : '',
      `Vybráno ${chosen.length} nejsilnějších pasáží podle 4složkové formule Miliony nebo Bankrot`,
      '====================================================================',
      '',
    ];
    chosen.forEach((c, idx) => {
      lines.push(`KLIP #${idx + 1} | ČAS: ${fmtTime(c.start)} – ${fmtTime(c.end)} (${Math.round(c.dur)} s) | FORMULE: ${c.formula}/4 | SKÓRE: ${c.score}/100`);
      if (episode.id) lines.push(`Přímý odkaz na start: https://www.youtube.com/watch?v=${episode.id}&t=${Math.floor(c.start)}s`);
      lines.push(`Bílý banner (0–3 s): ${c.copy.bannerStd}`);
      if (c.copy.bannerSafe) lines.push(`Bezpečný banner (TikTok/FB): ${c.copy.bannerSafe}`);
      lines.push('---');
      lines.push(`Facebook popisek:\n${c.copy.fb.caption}`);
      lines.push(`Instagram popisek:\n${c.copy.ig.caption}\n(Připnutý komentář: ${c.copy.ig.pinned})`);
      lines.push(`TikTok popisek (BEZ YT end-cardu!):\n${c.copy.tt.caption}`);
      lines.push(`YouTube Shorts titulek:\n${c.copy.yt.title}`);
      lines.push('---');
      lines.push(`Střihová poznámka: ${c.editNote}`);
      lines.push(`Doslovný přepis:\n„${c.text}“`);
      lines.push('\n====================================================================\n');
    });
    return lines.join('\n');
  };

  const upgradeWithGemini = async (apiKey, episode, chosen) => {
    const prompt = `Jsi šéfdramaturg a copywriter českého podcastu „Miliony nebo Bankrot“ (Čeněk Stýblo a Martin Kuchař).
Na základě 180denního auditu 266 příspěvků víme:
- Bílý banner v obraze (0–3 s) musí být krátký, ostrý, velkými písmeny, ideálně s tvrdým číslem v Kč/%/letech nebo binárním dilematem (max 55 znaků + 1 emoji).
- Na TikToku a Facebooku jsou zakázaná slova v obraze: KRATOM (FB 113× pád, TT 53× pád), KOKAIN (TT 77× pád), KONOPÍ (FB pád), SEX/EROTICKÉ (TT/YT pád). Pokud pasáž obsahuje tato slova, vytvoř bezpečnou verzi banneru („BÍLÝ PRÁŠEK ❄️“, „ZELENÝ PRÁŠEK 🍵“ apod.).
- Žádný anglický Title Case v českých titulcích! Přirozená čeština.
- Facebook pohání komentářová debata a sdílení (vždy přidej provokativní otázku). TikTok NEmá zmiňovat YouTube. YouTube Shorts titulek musí obsahovat hlavní vyhledávací entitu (jméno/téma).

Epizoda: "${episode.title}"
Přepiš pro těchto ${chosen.length} vybraných pasáží bílý banner, případný bezpečný banner, popisky pro FB/IG/TT/YT a 1větnou střihovou radu (např. od kterého slova udělat cold-open).

Vrať POUZE platný JSON pole o délce ${chosen.length} ve formátu:
[{"bannerStd":"...","bannerSafe":null,"fbCaption":"...","igCaption":"...","igPinned":"...","ttCaption":"...","ytTitle":"...","editNote":"..."}]

Pasáže:
${chosen.map((c, i) => `${i + 1}. [${fmtTime(c.start)}-${fmtTime(c.end)}] ${c.text}`).join('\n\n')}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.6 },
      }),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`Gemini API chyba (${resp.status}): ${errTxt.slice(0, 140)}`);
    }
    const data = await resp.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error('Gemini API nevrátilo text.');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) throw new Error('Neplatný JSON formát z Gemini.');
    return parsed;
  };

  const api = {
    extractVideoId,
    fmtTime,
    parseTranscriptText,
    findBestClips,
    toSrt,
    toTxt,
    toEditorBrief,
    upgradeWithGemini,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ClipFinder = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
