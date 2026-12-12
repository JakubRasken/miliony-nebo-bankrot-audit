(function () {
  const clips = window.AUDIT_CLIPS || [];
  const byId = Object.fromEntries(clips.map((c) => [c.id, c]));

  const fmt = (n) => {
    if (n === null || n === undefined) return '—';
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  };

  const fmtDateCz = (iso) => {
    const [, m, d] = iso.split('-');
    return `${parseInt(d, 10)}.\u00A0${parseInt(m, 10)}.`;
  };

  const fmtDurCz = (d) => String(d).replace('.', ',');

  const fmtK = (n) => {
    if (n === null || n === undefined) return '—';
    if (n >= 100000) return Math.round(n / 1000) + '\u00A0tis.';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.', ',') + '\u00A0tis.';
    return String(n);
  };

  /* 1. SCROLL REVEAL + COUNT-UP */
  const animateCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const dur = 1050;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3.5);
      const val = target * eased;
      el.textContent = (dec ? val.toFixed(dec).replace('.', ',') : Math.round(val)) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const revealObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const sec = entry.target;
        sec.classList.add('in-view');
        sec.querySelectorAll('[data-count]').forEach((el) => {
          if (!el.dataset.done) {
            el.dataset.done = '1';
            animateCount(el);
          }
        });
        sec.querySelectorAll('.bar-fill[data-width]').forEach((bar) => {
          bar.style.width = bar.dataset.width;
        });
        sec.querySelectorAll('.m-bar[data-h]').forEach((bar) => {
          bar.style.height = bar.dataset.h;
        });
        revealObs.unobserve(sec);
      });
    },
    { threshold: 0.1 }
  );

  document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el));

  /* 2. SEGMENTED CONTROL SLIDING THUMB */
  const positionThumb = (seg) => {
    const active = seg.querySelector('.seg-btn.active');
    const thumb = seg.querySelector('.seg-thumb');
    if (!active || !thumb) return;
    thumb.style.width = active.offsetWidth + 'px';
    thumb.style.transform = `translateX(${active.offsetLeft - 3}px)`;
  };

  document.querySelectorAll('.segmented').forEach((seg) => {
    positionThumb(seg);
    window.addEventListener('resize', () => positionThumb(seg));
  });

  /* 3. FORMULA CHART */
  const FORMULA_DATA = {
    ig: {
      max: 67500,
      note: 'Z 26 klipů se skóre 0/4 nebo 1/4 se na Instagramu nestal hitem ani jediný (0 % hit rate). Klipy 4/4 mají 17,9× vyšší medián.',
      rows: [
        { score: '0 / 4', val: 3772, sub: '0 % hitů · 11 klipů', cls: '' },
        { score: '1 / 4', val: 5662, sub: '0 % hitů · 15 klipů', cls: '' },
        { score: '2 / 4', val: 14300, sub: '20 % hitů · 15 klipů', cls: 'mid' },
        { score: '3 / 4', val: 32650, sub: '31 % hitů · 16 klipů', cls: 'high' },
        { score: '4 / 4', val: 67500, sub: '71 % hitů · 14 klipů', cls: 'best', best: true },
      ],
    },
    tt: {
      max: 52000,
      note: 'Čisté TikToky bez OCR cenzury (58 klipů): 4/4 formule zvedá medián 11,7× — z 4 345 na 50 800 zhlédnutí.',
      rows: [
        { score: '0 / 4', val: 4345, sub: '10 klipů', cls: '' },
        { score: '1 / 4', val: 6065, sub: '13 klipů', cls: '' },
        { score: '2 / 4', val: 19800, sub: '12 klipů', cls: 'mid' },
        { score: '3 / 4', val: 24900, sub: '13 klipů', cls: 'high' },
        { score: '4 / 4', val: 50800, sub: '10 klipů', cls: 'best', best: true },
      ],
    },
    yt: {
      max: 17000,
      note: 'Na YouTube Shorts má 4/4 formule 57 % hit rate (vs. 0 % u 0/4). Výjimkou mimo formuli jsou jen 11–22s vtipy/kvízy (#60, #57).',
      rows: [
        { score: '0 / 4', val: 3506, sub: '0 % hitů · 11 klipů', cls: '' },
        { score: '1 / 4', val: 4497, sub: '7 % hitů · 15 klipů', cls: '' },
        { score: '2 / 4', val: 9847, sub: '27 % hitů · 15 klipů', cls: 'mid' },
        { score: '3 / 4', val: 7430, sub: '33 % hitů · 15 klipů', cls: 'high' },
        { score: '4 / 4', val: 15691, sub: '57 % hitů · 14 klipů', cls: 'best', best: true },
      ],
    },
  };

  const formulaEl = document.getElementById('formulaBars');
  const formulaNoteEl = document.getElementById('formulaFootnote');

  const renderFormula = (plat) => {
    const d = FORMULA_DATA[plat];
    if (!formulaEl.children.length) {
      formulaEl.innerHTML = d.rows
        .map(
          (r) => `
          <div class="f-col ${r.best ? 'is-best' : ''}">
            <div class="f-val">${fmtK(r.val)}</div>
            <div class="f-bar-area"><div class="f-bar ${r.cls}" style="height:8px"></div></div>
            <div class="f-meta">
              <div class="f-score">${r.score}</div>
              <div class="f-hit">${r.sub}</div>
            </div>
          </div>`
        )
        .join('');
    }
    const cols = [...formulaEl.children];
    requestAnimationFrame(() => {
      d.rows.forEach((r, i) => {
        const col = cols[i];
        col.className = 'f-col' + (r.best ? ' is-best' : '');
        col.querySelector('.f-val').textContent = fmtK(r.val);
        col.querySelector('.f-hit').textContent = r.sub;
        const bar = col.querySelector('.f-bar');
        bar.className = 'f-bar ' + r.cls;
        bar.style.height = Math.max(8, Math.round((r.val / d.max) * 100)) + '%';
      });
    });
    formulaNoteEl.textContent = d.note;
  };

  renderFormula('ig');
  document.querySelector('[data-group="formula"]').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const seg = btn.parentElement;
    seg.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', b === btn);
    });
    positionThumb(seg);
    renderFormula(btn.dataset.platform);
  });

  /* 4. AUDIOVISUAL DO vs DON'T EXAMPLES */
  const VERSUS = [
    {
      doId: 40,
      doWhy: '19,6 s, okamžitý cenový paradox (2 500 Kč za 24 let), každodenní česká kotva (Plzeň 20 → 70 Kč) a vtipné přerušení druhého moderátora na konci.',
      doCues: [{ t: 0, l: '0:00 Paradox' }, { t: 9, l: '0:09 Plzeň 20→70' }, { t: 15, l: '0:15 Twist' }],
      dontId: 4,
      dontWhy: '40 s abstraktní teorie s jediným střihem a bez jediné částky v Kč nebo %. Divák potřebuje konkrétní výpočet na reálném bytě.',
      dontCues: [{ t: 0, l: '0:00 Obecný start' }, { t: 18, l: '0:18 Bez čísel' }],
    },
    {
      doId: 26,
      doWhy: 'Druhá osoba („Máš 70 let a 100 milionů…“) vtáhne každého za 2 vteřiny + Martinovo syrové osobní přiznání (351 uložení na TT — rekord účtu!).',
      doCues: [{ t: 0, l: '0:00 2. osoba' }, { t: 7, l: '0:07 „Všechno.“' }, { t: 16, l: '0:16 Martinův závěr' }],
      dontId: 36,
      dontWhy: 'Ohrané klišé („škola tě podnikat nenaučí“), oba jen přikyvují bez konfliktu a video se usekne uprostřed věty (0 % sdílení).',
      dontCues: [{ t: 0, l: '0:00 Klišé' }, { t: 8, l: '0:08 „No právě“' }, { t: 12, l: '0:12 Useknutí' }],
    },
    {
      doId: 33,
      doWhy: 'Vytištěné fotky v rukou + PiP karty na obrazovce (auto 1926 vs. 2026, škola pořád stejná) + ironická tečka Čeňka = 122 tis. IG a 2 852 lajků.',
      doCues: [{ t: 0, l: '0:00 Fotky' }, { t: 7, l: '0:07 PiP srovnání' }, { t: 14, l: '0:14 Ironický twist' }],
      dontId: 34,
      dontWhy: 'Kázání přímo do kamery („Nemyslete si… Pochopte to!“) ze stejné epizody. Divák chce odposlouchávat autentický stůl, ne dostávat přednášku.',
      dontCues: [{ t: 0, l: '0:00 Do kamery' }, { t: 14, l: '0:14 „Pochopte to“' }],
    },
    {
      doId: 53,
      doWhy: '35 s a jen 3 klidné střihy — ale nulová vata, jasný hrdina (81letá babička), eskalace a vtipná tečka → 121 tis. celkem a 522 sdílení na TT.',
      doCues: [{ t: 0, l: '0:00 Babička' }, { t: 16, l: '0:16 Záchranář' }, { t: 28, l: '0:28 Pointa' }],
      dontId: 56,
      dontWhy: '16 zběsilých střihů za 25 s nezachrání nízké sázky. Hádka o chuti kyselé vs. italské kávy nemá pro cizího diváka žádnou hodnotu.',
      dontCues: [{ t: 0, l: '0:00 Nízké sázky' }, { t: 10, l: '0:10 16 střihů' }],
    },
    {
      doId: 58,
      doWhy: '15,5 s, ostré binární dilema (bránit Česko vs. zdrhnout) a nečekaná sebeironická hláška Čeňka → 126 tis. celkem a 293 komentářů napříč sítěmi.',
      doCues: [{ t: 0, l: '0:00 Dilema' }, { t: 9, l: '0:09 „Švýcarsko“' }],
      dontId: 66,
      dontWhy: 'Z geopolitické epizody o Tchaj-wanu vybraný 15s dad-joke („dynastie Ping a Pong“). Nejhorší celkové skóre ze všech 71 klipů (6,3 tis. celkem).',
      dontCues: [{ t: 0, l: '0:00 Slabý start' }, { t: 6, l: '0:06 Ping Pong' }],
    },
  ];

  const makeLinks = (c) => {
    const out = [];
    if (c.igUrl) out.push(`<a href="${c.igUrl}" target="_blank" rel="noopener">IG</a>`);
    if (c.ttUrl) out.push(`<a href="${c.ttUrl}" target="_blank" rel="noopener">TT</a>`);
    if (c.ytUrl) out.push(`<a href="${c.ytUrl}" target="_blank" rel="noopener">YT</a>`);
    return out.join('');
  };

  const renderVideoSide = (clip, isDo, why, cues) => {
    const num = String(clip.id).padStart(2, '0');
    const cls = isDo ? 'v-do' : 'v-dont';
    const mark = isDo ? `✓ DĚLAT · Klip #${num}` : `✕ NEDĚLAT · Klip #${num}`;
    return `
      <div class="v-side ${cls}">
        <div class="v-video-box" data-clip="${num}">
          <video preload="none" playsinline controls poster="media/clip_${num}.jpg" src="media/clip_${num}.mp4"></video>
          <div class="v-play-overlay"><div class="play-circle">▶</div></div>
          <span class="v-dur-tag">${fmtDurCz(clip.dur)}\u00A0s</span>
        </div>
        <div class="v-body">
          <div class="v-top">
            <span class="v-mark">${mark}</span>
            <span class="v-views">${fmtK(clip.tot)} celkem</span>
          </div>
          <div class="v-title">${clip.title}</div>
          <div class="v-why">${why}</div>
          <div class="v-cues">
            ${cues.map((q) => `<button type="button" class="cue-btn" data-seek="${q.t}">${q.l}</button>`).join('')}
          </div>
          <div class="v-bottom">
            <span>IG ${fmtK(clip.ig)} · TT ${fmtK(clip.tt)} · YT ${fmtK(clip.yt)} · ${clip.cuts}\u00A0stř.</span>
            <div class="v-links">${makeLinks(clip)}</div>
          </div>
        </div>
      </div>`;
  };

  const versusEl = document.getElementById('versusList');
  versusEl.innerHTML = VERSUS.map((p) => {
    const d = byId[p.doId];
    const x = byId[p.dontId];
    return `<div class="v-pair"><div class="v-grid">
      ${renderVideoSide(d, true, p.doWhy, p.doCues)}
      ${renderVideoSide(x, false, p.dontWhy, p.dontCues)}
    </div></div>`;
  }).join('');

  // Exclusive video playback + timestamp cue jumping
  const allVideos = [...versusEl.querySelectorAll('video')];
  allVideos.forEach((vid) => {
    const box = vid.closest('.v-video-box');
    box.addEventListener('click', (e) => {
      if (e.target === vid) return;
      if (vid.paused) vid.play();
      else vid.pause();
    });
    vid.addEventListener('play', () => {
      box.classList.add('is-playing');
      allVideos.forEach((other) => {
        if (other !== vid && !other.paused) other.pause();
      });
    });
    vid.addEventListener('pause', () => {
      if (vid.currentTime < 0.2 || vid.ended) box.classList.remove('is-playing');
    });
    vid.addEventListener('ended', () => box.classList.remove('is-playing'));
  });

  versusEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.cue-btn');
    if (!btn) return;
    const side = btn.closest('.v-side');
    const vid = side.querySelector('video');
    const sec = parseFloat(btn.dataset.seek || '0');
    const playAt = () => {
      vid.currentTime = sec;
      vid.play();
    };
    if (vid.readyState >= 1) playAt();
    else {
      vid.addEventListener('loadedmetadata', playAt, { once: true });
      vid.load();
    }
  });

  /* 5. MONTHLY CHART */
  const MONTHS = [
    { lbl: 'Čvc', ig: 5177, weak: 60 },
    { lbl: 'Srp', ig: 30100, weak: 12 },
    { lbl: 'Zář', ig: 25050, weak: 36 },
    { lbl: 'Říj', ig: 24000, weak: 42 },
    { lbl: 'Lis', ig: 6823, weak: 69, nov: true },
    { lbl: 'Pro*', ig: 3795, weak: 40 },
  ];

  document.getElementById('monthChart').innerHTML = `
    <div class="month-cols">
      ${MONTHS.map((m) => {
        const gH = Math.max(12, Math.round((m.ig / 32000) * 130));
        const rH = Math.max(12, Math.round((m.weak / 75) * 130));
        return `
          <div class="m-col ${m.nov ? 'is-nov' : ''}">
            <div class="m-bars">
              <div class="m-bar-wrap">
                <div class="m-bar-num">${(m.ig / 1000).toFixed(1).replace('.', ',')}k</div>
                <div class="m-bar lime" data-h="${gH}px"></div>
              </div>
              <div class="m-bar-wrap">
                <div class="m-bar-num">${m.weak}%</div>
                <div class="m-bar red" data-h="${rH}px"></div>
              </div>
            </div>
            <div class="m-label">${m.lbl}</div>
          </div>`;
      }).join('')}
    </div>`;

  /* 6. CLIP ORDER WITHIN EPISODE */
  const ORDERS = [
    { lbl: '1. klip z epizody (Hero)', sub: '22 klipů · 45 % hitů na IG', val: 42050, pct: 100, cls: 'fill-lime' },
    { lbl: '2. klip z epizody', sub: '22 klipů · 18 % hitů na IG', val: 7241, pct: 17.2, cls: 'fill-neutral' },
    { lbl: '3. klip z epizody', sub: '20 klipů · 20 % hitů na IG', val: 8765, pct: 20.8, cls: 'fill-neutral' },
    { lbl: '4. klip z epizody (výplň)', sub: '7 klipů · 0 % hitů na IG', val: 7246, pct: 17.2, cls: 'fill-red' },
  ];

  document.getElementById('orderBars').innerHTML = ORDERS.map(
    (o) => `
    <div class="h-row">
      <div class="h-row-top">
        <span>${o.lbl}</span>
        <strong>${fmt(o.val)} IG</strong>
      </div>
      <div class="bar-track"><div class="bar-fill ${o.cls}" data-width="${o.pct}%"></div></div>
      <div class="h-row-sub">${o.sub}</div>
    </div>`
  ).join('');

  /* 7. 6 ARCHETYPES CHART */
  const ARCH_DATA = [
    { name: 'Ekonomický paradox & čísla', n: 10, ig: 92300, igHit: '60 % hitů', tt: 45250, ttHit: 'ER 2,24 %', yt: 28324, ytHit: '80 % hitů', tone: 'fill-lime' },
    { name: 'České společenské dilema', n: 13, ig: 62800, igHit: '54 % hitů', tt: 22600, ttHit: '0,12 % sdílení', yt: 14245, ytHit: '55 % hitů', tone: 'fill-olive' },
    { name: 'Zdraví, vztahy & psychologie', n: 9, ig: 10700, igHit: '11 % hitů', tt: 31250, ttHit: 'silné na TT', yt: 4340, ytHit: '11 % hitů', tone: 'fill-neutral' },
    { name: 'Autentický příběh / rekvizita', n: 10, ig: 10187, igHit: '30 % hitů', tt: 21900, ttHit: 'silné sdílení', yt: 7430, ytHit: '0 % hitů', tone: 'fill-neutral' },
    { name: 'Byznys fakta & obecné kázání', n: 16, ig: 5538, igHit: '0 % hitů', tt: 8243, ttHit: 'slabý dosah', yt: 4788, ytHit: '7 % hitů', tone: 'fill-red' },
    { name: 'Inside-joke banter & dad-jokes', n: 13, ig: 3772, igHit: '8 % hitů', tt: 2797, ttHit: '0,00 % sdílení', yt: 6452, ytHit: '18 % hitů', tone: 'fill-red' },
  ];

  const archEl = document.getElementById('archBars');
  const renderArch = (plat) => {
    const maxVal = Math.max(...ARCH_DATA.map((a) => a[plat]));
    const sorted = [...ARCH_DATA].sort((a, b) => b[plat] - a[plat]);
    archEl.innerHTML = sorted
      .map((a) => `
        <div class="h-row">
          <div class="h-row-top">
            <span><strong>${a.name}</strong> <span class="h-row-sub">(${a.n} klipů · ${a[plat + 'Hit']})</span></span>
            <strong>${fmt(a[plat])}</strong>
          </div>
          <div class="bar-track"><div class="bar-fill ${a.tone}" style="width:0%"></div></div>
        </div>`)
      .join('');
    requestAnimationFrame(() => {
      sorted.forEach((a, idx) => {
        const pct = Math.max(4, Math.round((a[plat] / maxVal) * 100));
        archEl.children[idx].querySelector('.bar-fill').style.width = pct + '%';
      });
    });
  };

  renderArch('ig');
  document.querySelector('[data-group="arch"]').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const seg = btn.parentElement;
    seg.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', b === btn);
    });
    positionThumb(seg);
    renderArch(btn.dataset.platform);
  });

  /* 8. TIKTOK MODERATION DROP LIST */
  const TT_DROPS = [
    { label: '#40 Kokain za 24 let nezdražil', ig: 520000, tt: 6781, ratio: '77× pád' },
    { label: '#41 Kokain za 55 Kč vs. 3 000 Kč', ig: 134000, tt: 1899, ratio: '71× pád' },
    { label: '#69 Zakážeme kratom – bude hůř?', ig: 65300, tt: 1232, ratio: '53× pád' },
    { label: '#49 Cukr je horší než kokain', ig: 71700, tt: 2615, ratio: '27× pád' },
  ];

  document.getElementById('ttDropList').innerHTML = TT_DROPS.map((d) => {
    const ttPct = Math.max(2, (d.tt / d.ig) * 100);
    return `
      <div class="drop-item">
        <div class="drop-head">
          <strong>${d.label}</strong>
          <span class="drop-mult">${d.ratio}</span>
        </div>
        <div class="dual-track">
          <div class="dual-line">
            <span class="lbl">IG</span>
            <div class="bar-track"><div class="bar-fill fill-lime" data-width="100%"></div></div>
            <span class="val">${fmtK(d.ig)}</span>
          </div>
          <div class="dual-line">
            <span class="lbl">TT</span>
            <div class="bar-track"><div class="bar-fill fill-red" data-width="${ttPct.toFixed(1)}%"></div></div>
            <span class="val">${fmtK(d.tt)}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  /* 9. LIVE CLIP ANALYZER (KONTROLOR KLIPU — 4 BODY + TIKTOK/YT CENZURA) */
  const PRESETS = {
    hit40: {
      banner: 'JAK JE MOŽNÉ, ŽE KOKAIN ZA 24 LET NEZDRAŽIL?! 😳',
      text: 'U kokainu vůbec není žádná inflace. Cena byla 2 500 Kč v roce 2002 a dneska je stále za jeden gram 2 500 Kč. Ale třeba pivo, Plzeň stála v roce 2002 20 Kč, dneska kolem 70 Kč. A to pozor, ta Plzeň je pořád stejně dobrá, ale ten kokain se ještě zlepšil, je kvalitnější.',
      prop: false,
      endcard: true,
    },
    hit26: {
      banner: 'MÁŠ 100 MILIONŮ. ALE JE TI 70. 🤯',
      text: 'Máš 70 let, máš 100 milionů korun. Kolik peněz z těch 100 milionů bys dal za to, aby ti bylo zase 30 a neměl jsi žádné nemoci? Všechno. Takže lidi, co mají 30 let a jsou zdraví, mají aktivum v hodnotě 100 milionů korun. Všechny nemovitosti bych dal za to, kdyby mi bylo znovu 30, protože čas je jediná věc, kterou si nemůžeš koupit.',
      prop: false,
      endcard: false,
    },
    bad42: {
      banner: '40 KG KOKAINU MEZI BANÁNY V LIDLU?! 😳🍌',
      text: 'Protože všechno se to musí distribuovat z Jižní Ameriky, ty peníze se ztrácí na hraničních přechodech jako úplatky, někteří za to sedí, pak se ti někde v Lidlu u Prahy objeví bedna s banánama a v ní je 40 kilo kokainu, takže tohle je ta cesta a tak dále...',
      prop: false,
      endcard: true,
    },
    bad66: {
      banner: 'TENHLE VTIP SI MOHL ODPUSTIT! 😂🇨🇳',
      text: 'Ale historicky tam bylo, oni vyhnali dynastie Ming nebo Qing, jedna z nich vyhnala Nizozemce. Nebyla to dynastie Ping a dynastie Pong? Ping Pong? Ne, to není ono. Kvalitní pokus, diváci to ocení.',
      prop: false,
      endcard: true,
    },
    clear: { banner: '', text: '', prop: false, endcard: false },
  };

  const anBanner = document.getElementById('anBanner');
  const anText = document.getElementById('anText');
  const anProp = document.getElementById('anProp');
  const anEndcard = document.getElementById('anEndcard');
  const anVerdictBox = document.getElementById('anVerdictBox');
  const anScorePill = document.getElementById('anScorePill');
  const anVerdictTitle = document.getElementById('anVerdictTitle');
  const anVerdictSub = document.getElementById('anVerdictSub');
  const anChecks = document.getElementById('anChecks');
  const anAlerts = document.getElementById('anAlerts');

  const WEAK_OPENERS = [
    /^ale\b/i, /^proto\b/i, /^protože\b/i, /^mimochodem\b/i, /^ostatně\b/i,
    /^a pak\b/i, /^takže\b/i, /^no a\b/i, /^jako\b/i, /^známe\b/i, /^znáš\b/i,
    /^vlastně\b/i, /^když se tak\b/i,
  ];

  const CZ_ANCHORS = [
    ['Praha/Morava', /\b(prah\w*|praž\w*|morav\w*|brn\w*|valmez\w*)\b/gi],
    ['Česko / ČR', /\b(česk\w*|češ\w*|čech\w*|čr|republi\w*)\b/gi],
    ['Plzeň / pivo', /\b(plzeň\w*|pivo|piva)\b/gi],
    ['Kč / peníze', /\b(kč|korun\w*|plat\w*|mzd\w*|hypoték\w*|nájem\w*|byt\w*|panelák\w*|důchod\w*)\b/gi],
    ['CZ značky/jména', /\b(lidl\w*|babiš\w*|eet|kofol\w*|škod\w*|strnad\w*|kellner\w*|mareš\w*|clash\w*|bauhaus\w*|polsk\w*|německ\w*)\b/gi],
  ];

  const TENSION_PATTERNS = [
    /\b(máš|bys|představ si|tvůj|tvoj\w*|vyděláváš|koupíš|šel bys|dal bys|chceš|ty bys)\b/i,
    /\b(jenže|přesto|místo toho|oproti|zatímco|naopak|paradox\w*|vs\.?|nebo|ale pak|ale dnes|ale tady|ale ten)\b/i,
    /\?/,
    /\b(ztratil|prodělal|chyba|prohibic\w*|zákaz\w*|neprodaj\w*|nedosáhn\w*|přežij\w*|krach\w*)\b/i,
  ];

  const WEAK_CLICHES = [
    { rx: /\b(hahaha|hehe|vtip|dynastie|ping pong)\b/i, msg: 'Vypadá to na dad-joke nebo interní banter (historicky 3,8 tis. IG medián).' },
    { rx: /\b(pochopte to|nemyslete si|přistupujte tak)\b/i, msg: 'Pozor na kázání směrem k divákovi — připomíná propadák #34 (2,9 tis. IG).' },
    { rx: /\b(káv[auy]|kafe|podcast\w*)\b/i, msg: 'Téma o kávě či samotných podcastech mělo historicky nízký strop (#55, #56).' },
  ];

  const CENSOR_RULES = [
    { rx: /\bkokain\w*/gi, word: 'KOKAIN', fix: 'Pro TikTok nahradit v banneru i titulcích za „bílý prášek ❄️“ + jemné utlumení 0,15 s.' },
    { rx: /\bkratom\w*/gi, word: 'KRATOM', fix: 'Pro TikTok nahradit v banneru i titulcích za „zelený prášek 🍵 / bahno“ (jinak 53× pád jako u #69).' },
    { rx: /\b(erotick\w*|prostitut\w*|sex\w*|prcat\w*|oráln\w*)\b/gi, word: 'SEX / EROTIKA', fix: 'Riziko omezení na TikToku i YouTube Shorts (#62 spadl na 520 YT views) — zjemnit text v banneru.' },
    { rx: /\b(čurá\w*|čůrá\w*|kurv\w*|prdel\w*|debil\w*)\b/gi, word: 'VULGARITA', fix: 'Na YouTube Shorts a TikToku vypípat/ztlumit 0,15 s (#63 bez pípnutí spadl na 1 010 YT views).' },
    { rx: /\b(youtube|celý díl na youtube)\b/gi, word: 'YOUTUBE', fix: 'Z TikTok verze úplně smazat zmínku o YouTube v obraze i v 1. řádku popisku.' },
  ];

  const analyzeClip = () => {
    const banner = anBanner.value.trim();
    const text = anText.value.trim();
    const combined = `${banner} ${text}`.trim();

    if (!combined) {
      anVerdictBox.className = 'an-verdict';
      anScorePill.textContent = '0 / 4';
      anVerdictTitle.textContent = 'Vlož text klipu ke kontrole';
      anVerdictSub.textContent = 'Zobrazí se skóre 0/4 až 4/4, odhad délky a varování pro TikTok/YT.';
      anChecks.innerHTML = '';
      anAlerts.innerHTML = '';
      return;
    }

    const words = text ? text.split(/\s+/).filter(Boolean) : [];
    const estSec = Math.round(words.length / 3.55);

    // 1. Přímý start 0-3 s
    const weakStartMatch = text ? WEAK_OPENERS.find((rx) => rx.test(text)) : null;
    const hasBanner = banner.length >= 8;
    const passStart = !weakStartMatch && (words.length >= 5 || hasBanner);
    const startMsg = weakStartMatch
      ? `Text začíná navazovacím slovem („${text.split(/\s+/).slice(0, 3).join(' ')}…“). Střihni to cold-openem rovnou na jádro.`
      : hasBanner
        ? 'Čistý rozběh bez vaty + přítomný bílý banner pro prvních 0–3 s.'
        : 'Čistý mluvený start — nezapomeň přidat čitelný 2řádkový bílý banner.';

    // 2. Číslo nebo česká kotva
    const numMatches = combined.match(/\b\d[\d\s,.]*\s*(%|kč|tis\.?|tisíc\w*|mil\.?|milion\w*|miliard\w*|let\w*|kg|g|tun\w*)?\b/gi) || [];
    const wordNums = combined.match(/\b(milion\w*|miliard\w*|půl milion\w*|tisíc\w*|polovin\w*|stovk\w*|dvě stě|sto)\b/gi) || [];
    const foundAnchors = [];
    CZ_ANCHORS.forEach(([label, rx]) => {
      const m = combined.match(rx);
      if (m && m.length) foundAnchors.push(m[0]);
    });
    const allNums = [...new Set([...numMatches.map((s) => s.trim()), ...wordNums])].filter((s) => s.length >= 1).slice(0, 4);
    const passAnchor = allNums.length > 0 || foundAnchors.length > 0;
    const anchorMsg = passAnchor
      ? `Nalezeno: ${[...allNums, ...foundAnchors].slice(0, 5).join(', ')}. (Číslo v 0–3 s zvedá IG 7,3×.)`
      : 'Chybí tvrdé číslo (Kč / % / roky) i česká kotva (Praha, Plzeň, plat…). Přidej „Český převod“!';

    // 3. Napětí / silný archetyp / kontrast
    const tensionHits = TENSION_PATTERNS.filter((rx) => rx.test(combined)).length;
    const clicheHit = WEAK_CLICHES.find((c) => c.rx.test(combined));
    const passTension = (tensionHits >= 1 || anProp.checked) && !clicheHit;
    const tensionMsg = clicheHit
      ? clicheHit.msg
      : passTension
        ? (anProp.checked ? 'Silný tahák: obsahuje fyzickou rekvizitu/PiP + kontrast či otázku.' : 'Obsahuje 2. osobu, kontrast nebo otázku, která buduje napětí.')
        : 'Působí ploše — chybí 2. osoba („Máš / Představ si“), spor „vs.“ nebo polarizační otázka.';

    // 4. Zakončení & stopáž
    const trailingBad = /(\.\.\.|…|a\s*$|takže\s*$|atd\.?\s*$|jako\s*$|prostě\s*$)/i.test(text);
    const tooShort = words.length > 0 && estSec < 15;
    const tooLong = estSec > 38;
    const passEnd = words.length >= 12 && !trailingBad && !tooShort && !tooLong;
    let endMsg = `Odhad stopáže: ~${estSec} s (${words.length} slov).`;
    if (trailingBad) endMsg += ' Konec působí useknutě nebo vyšumí („… / takže / atd.“) — utni na silné pointě!';
    else if (tooLong) endMsg += ' Příliš dlouhé na krátký formát — zkrať na 20–32 s.';
    else if (tooShort) endMsg += ' Pod 16 s funguje hlavně na YT Shorts smyčku; pro IG/TT zvaž plnější pointu.';
    else endMsg += ' Ideální délka (20–35 s) a čisté uzavření bez useknutí.';

    const score = [passStart, passAnchor, passTension, passEnd].filter(Boolean).length;

    anScorePill.textContent = `${score} / 4`;
    anVerdictBox.className = 'an-verdict ' + (score === 4 ? 'is-good' : score >= 2 ? 'is-mid' : 'is-bad');
    if (score === 4) {
      anVerdictTitle.textContent = 'PUBLIKOVAT NA VŠECH 3 SÍTÍCH';
      anVerdictSub.textContent = 'Splňuje všechny 4 složky vítězné formule (historicky 71 % hit rate na IG, medián 67,5 tis.).';
    } else if (score === 3) {
      anVerdictTitle.textContent = 'BLÍZKO HITU — DOLADIT 1 CHYBĚJÍCÍ BOD';
      anVerdictSub.textContent = 'Stačí opravit červený bod níže (nejčastěji cold-open start nebo číslo v banneru).';
    } else if (score === 2) {
      anVerdictTitle.textContent = 'PRŮMĚRNÝ POTENCIÁL — PŘESTŘIHNOUT';
      anVerdictSub.textContent = 'V téhle podobě čekej spíš 10–15 tis. Zkus ostřejší 0–3s hook nebo vyber silnější pasáž.';
    } else {
      anVerdictTitle.textContent = 'STOP — NEPUBLIKOVAT';
      anVerdictSub.textContent = 'Klipy 0/4 a 1/4 měly 0 % hitů na IG (medián 3,8–5,7 tis.). Raději sáhni po jiné pasáži.';
    }

    const rows = [
      { ok: passStart, title: '1. Přímý start 0–3 s', desc: startMsg },
      { ok: passAnchor, title: '2. Číslo nebo česká kotva', desc: anchorMsg },
      { ok: passTension, title: '3. Napětí, kontrast nebo rekvizita', desc: tensionMsg },
      { ok: passEnd, title: '4. Stopáž & čistý konec', desc: endMsg },
    ];

    anChecks.innerHTML = rows
      .map(
        (r) => `
      <div class="an-check-row ${r.ok ? 'pass' : 'fail'}">
        <span class="an-icon">${r.ok ? '✓' : '✕'}</span>
        <div><strong>${r.title}</strong><span>${r.desc}</span></div>
      </div>`
      )
      .join('');

    // Censorship & Endcard Alerts
    const alerts = [];
    CENSOR_RULES.forEach((rule) => {
      if (rule.rx.test(combined)) {
        alerts.push({ type: 'danger', text: `<strong>Pozor (${rule.word}):</strong> ${rule.fix}` });
      }
      rule.rx.lastIndex = 0;
    });
    if (anEndcard.checked) {
      alerts.push({
        type: 'danger',
        text: '<strong>YouTube end-card:</strong> Z TikTok (a ideálně i IG) exportu kartu smaž — na čistém TikToku sráží medián 2,1× (26,5 tis. → 12,6 tis.).',
      });
    }
    if (!hasBanner && words.length > 0) {
      alerts.push({
        type: 'info',
        text: '<strong>Chybí bílý banner:</strong> Všech 5 klipů bez banneru mělo 0 % hitů na IG i YT. Přidej krátký 2řádkový box se šokujícím číslem.',
      });
    }
    anAlerts.innerHTML = alerts
      .map((a) => `<div class="an-alert ${a.type === 'info' ? 'info' : ''}">${a.text}</div>`)
      .join('');
  };

  [anBanner, anText].forEach((el) => el.addEventListener('input', analyzeClip));
  [anProp, anEndcard].forEach((el) => el.addEventListener('change', analyzeClip));

  document.querySelector('.preset-bar').addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    anBanner.value = p.banner;
    anText.value = p.text;
    anProp.checked = p.prop;
    anEndcard.checked = p.endcard;
    analyzeClip();
  });

  // Load #40 preset initially so Martin immediately sees the live tool working!
  anBanner.value = PRESETS.hit40.banner;
  anText.value = PRESETS.hit40.text;
  anProp.checked = PRESETS.hit40.prop;
  anEndcard.checked = PRESETS.hit40.endcard;
  analyzeClip();

  /* 10. PERSISTENT FUNCTIONAL CHECKLIST */
  const CHECKLIST = [
    'Klip prošel Kontrolorem na min. 3/4 (ideálně 4/4) — není to 4. výplňový klip epizody.',
    'V 0–3 s je přímý start (žádné „Ale… / Proto… / Mimochodem…“ — případně přestřiženo cold-openem).',
    'V obraze je čitelný 2řádkový bílý banner (ne stísněný proužek) s konkrétním číslem nebo konfliktem.',
    'Stopáž sedí pro platformu (20–35 s pro IG/TT; pro YT Shorts klidně svižnějších 12–28 s).',
    'Klidný střih (2–5 střihů) bez zbytečného ADHD blikání; titulky nekolidují s potiskem trička.',
    'Ostrý konec hned po pointě (0,2 s) — žádné useknutí uprostřed věty ani vyšumění.',
    'TikTok export: BEZ rozmazaného YouTube end-cardu a BEZ zmínky „YouTube“ v obraze.',
    'TikTok export: slova kokain / kratom / sex / erotické nahrazena v banneru i titulcích + jemné utlumení.',
    'YouTube Shorts: vulgarity vypípané (0,15 s), v titulku hlavní jméno (ne vágní „Tohle nikdo nečekal“), nastaveno Související video.',
    'Přirozená čeština v popisku (bez Title Case) + připnutý komentář s polarizační otázkou do 5 minut od vydání.',
  ];

  const STORAGE_KEY = 'mnb_checklist_v1';
  let checkedState = [];
  try {
    checkedState = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch (_) {
    checkedState = [];
  }
  if (!Array.isArray(checkedState) || checkedState.length !== CHECKLIST.length) {
    checkedState = CHECKLIST.map(() => false);
  }

  const clItemsEl = document.getElementById('checklistItems');
  const clCounterEl = document.getElementById('clCounter');
  const clProgressEl = document.getElementById('clProgress');

  const renderChecklist = () => {
    const done = checkedState.filter(Boolean).length;
    clCounterEl.textContent = done === CHECKLIST.length ? `${done} / ${CHECKLIST.length} ✓ Hotovo` : `${done} / ${CHECKLIST.length}`;
    clProgressEl.style.width = `${(done / CHECKLIST.length) * 100}%`;
    clItemsEl.innerHTML = CHECKLIST.map(
      (txt, i) => `
      <label class="cl-item ${checkedState[i] ? 'is-done' : ''}">
        <input type="checkbox" data-i="${i}" ${checkedState[i] ? 'checked' : ''} />
        <span>${txt}</span>
      </label>`
    ).join('');
  };

  clItemsEl.addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    const i = parseInt(e.target.dataset.i, 10);
    checkedState[i] = e.target.checked;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedState)); } catch (_) {}
    renderChecklist();
  });

  document.getElementById('clReset').addEventListener('click', () => {
    checkedState = CHECKLIST.map(() => false);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedState)); } catch (_) {}
    renderChecklist();
  });

  renderChecklist();

  /* 11. SEARCHABLE ALL-71 TABLE */
  let activeFilter = 'top';
  let showAll = false;
  const tbody = document.getElementById('clipTableBody');
  const searchInput = document.getElementById('clipSearch');
  const countLabel = document.getElementById('clipCount');
  const toggleBtn = document.getElementById('toggleAllBtn');
  const tableFooter = document.getElementById('tableFooter');

  const renderTable = () => {
    const q = searchInput.value.trim().toLowerCase();
    let list = [...clips];

    if (activeFilter === 'top') list.sort((a, b) => b.tot - a.tot);
    else if (activeFilter === 'flop') list.sort((a, b) => a.sc - b.sc);
    else if (activeFilter === 'tt_mod') list = list.filter((c) => c.trig === 'kokain_kratom_sex').sort((a, b) => b.ig - a.ig);
    else list.sort((a, b) => b.id - a.id);

    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.diag.toLowerCase().includes(q) ||
          c.epTitle.toLowerCase().includes(q) ||
          ('#' + String(c.id).padStart(2, '0')).includes(q)
      );
    }

    const limit = showAll || q || activeFilter === 'tt_mod' ? list.length : 8;
    const visible = list.slice(0, limit);
    countLabel.textContent = `Zobrazeno ${visible.length} z ${list.length}`;

    tbody.innerHTML = visible
      .map(
        (c) => `
      <tr>
        <td><strong>#${String(c.id).padStart(2, '0')}</strong><br><span class="h-row-sub">${fmtDateCz(c.date)}</span></td>
        <td>
          <div class="t-title">${c.title}</div>
          <div class="t-diag">${c.diag}</div>
        </td>
        <td class="num"><span class="t-badge b-${c.f}">${c.f}/4</span></td>
        <td class="num">${fmtDurCz(c.dur)}\u00A0s<br><span class="h-row-sub">${c.cuts}\u00A0stř.</span></td>
        <td class="num"><strong>${fmt(c.ig)}</strong></td>
        <td class="num">${fmt(c.tt)}${c.ttSh >= 100 ? `<br><span class="h-row-sub">${fmt(c.ttSh)} sdíl.</span>` : ''}</td>
        <td class="num">${fmt(c.yt)}</td>
        <td><div class="t-links">${makeLinks(c)}</div></td>
      </tr>`
      )
      .join('');

    if (list.length > 8 && !q && activeFilter !== 'tt_mod') {
      tableFooter.style.display = 'block';
      toggleBtn.textContent = showAll ? 'Zobrazit jen 8 řádků' : `Zobrazit všech ${list.length} klipů`;
    } else {
      tableFooter.style.display = 'none';
    }
  };

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      showAll = activeFilter === 'all';
      document.querySelectorAll('.pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderTable();
    });
  });

  searchInput.addEventListener('input', renderTable);
  toggleBtn.addEventListener('click', () => {
    showAll = !showAll;
    renderTable();
  });

  renderTable();
})();
