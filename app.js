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
    if (n >= 100000) return Math.round(n / 1000) + '\u00A0tis.';
    if (n >= 10000) return (n / 1000).toFixed(1).replace('.', ',') + '\u00A0tis.';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.', ',') + '\u00A0tis.';
    return String(n);
  };

  /* 1. SCROLL REVEAL + COUNT-UP */
  const animateCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const dur = 1100;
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
    { threshold: 0.12 }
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

  /* 3. FORMULA CHART (0/4 -> 4/4) */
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
        const pct = Math.max(8, Math.round((r.val / d.max) * 100));
        bar.style.height = pct + '%';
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

  /* 4. DO VS DON'T EXAMPLES */
  const VERSUS = [
    {
      doId: 40,
      doQuote: '„Kokain stál v roce 2002 2 500 Kč, dnes pořád 2 500 Kč. Ale Plzeň? Z 20 Kč na 70 Kč. A ten kokain se ještě zlepšil.“',
      doWhy: '19,6 s, okamžitý cenový paradox, každodenní česká kotva (Plzeň) a pointa s přerušením druhého moderátora.',
      dontId: 4,
      dontQuote: '„Spousta lidí si neumí spočítat výnos bytů… musíš to počítat k aktuální tržní ceně.“',
      dontWhy: '40 s abstraktní teorie s jediným střihem a bez jediné částky v Kč nebo %. Učebnicový tón bez emocí.',
    },
    {
      doId: 26,
      doQuote: '„Máš 70 let a 100 milionů korun. Kolik z nich bys dal za to, aby ti bylo zase 30 a byl jsi zdravý?“ — „Všechno.“',
      doWhy: 'Druhá osoba vtáhne každého diváka za 2 vteřiny + Martinovo syrové osobní přiznání (351 uložení na TT — rekord!).',
      dontId: 36,
      dontQuote: '„Podnikání se nemůžeš naučit na škole.“ — „No právě, právě.“ — „Učíš se pokus, omyl a…“',
      dontWhy: 'Ohrané klišé, oba jen souhlasí bez konfliktu a střih usekne video uprostřed věty bez pointy (0 % sdílení).',
    },
    {
      doId: 33,
      doQuote: '„Takhle vypadalo auto před 100 lety a dneska… A takhle škola před 100 lety a dneska.“ — „Není to tím, že dosáhla vrcholu evoluce?“',
      doWhy: 'Fyzické fotky v rukou + PiP karty na obrazovce + ironický twist Čeňka na konci = 122 tis. IG a 2 852 lajků.',
      dontId: 34,
      dontQuote: '„Nemyslete si, že sociální sítě existují pro krásnější život… Pochopte to a přistupujte tak k obsahu.“',
      dontWhy: 'Kázání přímo do kamery ze stejné epizody. Divák chce odposlouchávat autentický stůl, ne dostávat přednášku.',
    },
    {
      doId: 53,
      doQuote: '„81letá babička přijela na návštěvu, snědla synovy konopné koláčky a svalila se na gauč…“',
      doWhy: '35 s, jen 3 klidné střihy, nulová vata, jasná eskalace a vtipná tečka → 121 tis. celkem a 522 sdílení na TikToku.',
      dontId: 56,
      dontQuote: '„Kyselá káva, to nesnáším.“ — „Já ji miluju.“ — „To jsou ti hipsteři…“',
      dontWhy: '16 zběsilých střihů za 25 s nezachrání nízké sázky. Hádka o chuti kávy nemá pro cizího diváka žádnou hodnotu.',
    },
    {
      doId: 58,
      doQuote: '„Kdo by šel bojovat za republiku? Ty bys šel?“ — „Já už bych dávno byl ve Švýcarsku.“',
      doWhy: '15,5 s, ostré binární dilema (Česko + válka) a nečekaná sebeironická konfrontace → 126 tis. celkem a 293 komentářů.',
      dontId: 66,
      dontQuote: '„Vyhnala je dynastie Ming nebo Qing…“ — „Nebyla to dynastie Ping a Pong? Hahaha.“',
      dontWhy: 'Z geopolitické epizody o Tchaj-wanu vybraný 15s dad-joke. Nejhorší celkové skóre ze všech 71 klipů (6,3 tis. celkem).',
    },
  ];

  const makeLinks = (c) => {
    const out = [];
    if (c.igUrl) out.push(`<a href="${c.igUrl}" target="_blank" rel="noopener">IG</a>`);
    if (c.ttUrl) out.push(`<a href="${c.ttUrl}" target="_blank" rel="noopener">TT</a>`);
    if (c.ytUrl) out.push(`<a href="${c.ytUrl}" target="_blank" rel="noopener">YT</a>`);
    return out.join('');
  };

  document.getElementById('versusList').innerHTML = VERSUS.map((p) => {
    const d = byId[p.doId];
    const x = byId[p.dontId];
    return `
      <div class="v-pair">
        <div class="v-grid">
          <div class="v-side v-do">
            <div>
              <div class="v-top">
                <span class="v-mark">✓ Dělat · Klip #${String(d.id).padStart(2, '0')}</span>
                <span class="v-views">${fmtK(d.tot)} celkem</span>
              </div>
              <div class="v-title">${d.title}</div>
            </div>
            <div class="v-quote">${p.doQuote}</div>
            <div class="v-why">${p.doWhy}</div>
            <div class="v-bottom">
              <span>IG ${fmtK(d.ig)} · TT ${fmtK(d.tt)} · YT ${fmtK(d.yt)} · ${fmtDurCz(d.dur)}\u00A0s · ${d.cuts}\u00A0stř.</span>
              <div class="v-links">${makeLinks(d)}</div>
            </div>
          </div>
          <div class="v-side v-dont">
            <div>
              <div class="v-top">
                <span class="v-mark">✕ Nedělat · Klip #${String(x.id).padStart(2, '0')}</span>
                <span class="v-views">${fmtK(x.tot)} celkem</span>
              </div>
              <div class="v-title">${x.title}</div>
            </div>
            <div class="v-quote">${p.dontQuote}</div>
            <div class="v-why">${p.dontWhy}</div>
            <div class="v-bottom">
              <span>IG ${fmtK(x.ig)} · TT ${fmtK(x.tt)} · YT ${fmtK(x.yt)} · ${fmtDurCz(x.dur)}\u00A0s · ${x.cuts}\u00A0stř.</span>
              <div class="v-links">${makeLinks(x)}</div>
            </div>
          </div>
        </div>
      </div>`;
  }).join('');

  /* 5. MONTHLY CHART (JULY -> DEC) */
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
                <div class="m-bar green" data-h="${gH}px"></div>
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
    { lbl: '1. klip z epizody (Hero)', sub: '22 klipů · 45 % hitů na IG', val: 42050, pct: 100, cls: 'fill-green' },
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
    { name: 'Ekonomický paradox & čísla', n: 10, ig: 92300, igHit: '60 % hitů', tt: 45250, ttHit: 'ER 2,24 %', yt: 28324, ytHit: '80 % hitů', tone: 'fill-green' },
    { name: 'České společenské dilema', n: 13, ig: 62800, igHit: '54 % hitů', tt: 22600, ttHit: '0,12 % sdílení', yt: 14245, ytHit: '55 % hitů', tone: 'fill-green-mid' },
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
      .map((a) => {
        const val = a[plat];
        const pct = Math.max(4, Math.round((val / maxVal) * 100));
        const meta = a[plat + 'Hit'];
        return `
          <div class="h-row">
            <div class="h-row-top">
              <span><strong>${a.name}</strong> <span class="h-row-sub">(${a.n} klipů · ${meta})</span></span>
              <strong>${fmt(val)}</strong>
            </div>
            <div class="bar-track"><div class="bar-fill ${a.tone}" style="width:0%"></div></div>
          </div>`;
      })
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
    { id: 40, label: '#40 Kokain za 24 let nezdražil', ig: 520000, tt: 6781, ratio: '77× pád' },
    { id: 41, label: '#41 Kokain za 55 Kč vs. 3 000 Kč', ig: 134000, tt: 1899, ratio: '71× pád' },
    { id: 69, label: '#69 Zakážeme kratom – bude hůř?', ig: 65300, tt: 1232, ratio: '53× pád' },
    { id: 49, label: '#49 Cukr je horší než kokain', ig: 71700, tt: 2615, ratio: '27× pád' },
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
            <div class="bar-track"><div class="bar-fill fill-green" data-width="100%"></div></div>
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

  /* 9. INTERACTIVE 10-POINT SCORECARD */
  const CRITERIA = [
    { key: 'stakes', label: 'Týká se peněz, života v ČR nebo silné lidské emoce?', val: 2 },
    { key: 'num', label: 'Má tvrdé číslo v Kč / % / letech nebo kontrast A vs. B v 0–3 s?', val: 2 },
    { key: 'start', label: 'Začíná čistě bez „Ale… / Proto… / Mimochodem…“?', val: 2 },
    { key: 'dyn', label: 'Obsahuje oponování, osobní ztrátu, příběh nebo rekvizitu?', val: 1 },
    { key: 'end', label: 'Končí ostrou pointou nebo polarizační otázkou (ne useknutím)?', val: 1 },
  ];

  const scInputs = document.getElementById('scoreInputs');
  const ringFg = document.getElementById('ringFg');
  const scoreNum = document.getElementById('scoreNum');
  const scoreVerdict = document.getElementById('scoreVerdict');
  const scoreHint = document.getElementById('scoreHint');
  const scoreResult = document.getElementById('scoreResult');
  const CIRC = 2 * Math.PI * 34;

  const updateScore = () => {
    const total = CRITERIA.reduce((s, c) => s + c.val, 0);
    scoreNum.textContent = `${total}/10`;
    ringFg.style.strokeDashoffset = (CIRC * (1 - total / 10)).toFixed(1);
    scoreResult.classList.remove('is-mid', 'is-bad');
    if (total >= 8) {
      scoreVerdict.textContent = 'Publikovat na všech 3 sítích';
      scoreHint.textContent = 'Splňuje 4/4 formuli — historicky 71 % šance na hit (IG medián 67,5 tis., TT 50,8 tis.).';
    } else if (total >= 6) {
      scoreResult.classList.add('is-mid');
      scoreVerdict.textContent = 'Jen po cold-open přestřihu (nebo na 1 síť)';
      scoreHint.textContent = 'Dotáhnout start 0–3 s a přidat konkrétní číslo do banneru, jinak z klipu bude průměr.';
    } else {
      scoreResult.classList.add('is-bad');
      scoreVerdict.textContent = 'STOP — nepublikovat';
      scoreHint.textContent = 'Klipy pod 6 bodů měly na Instagramu 0 % hitů (medián 3,8–5,7 tis.) a jen ředí profil.';
    }
  };

  scInputs.innerHTML = CRITERIA.map(
    (c, idx) => `
    <div class="sc-row" data-idx="${idx}">
      <span class="sc-label">${c.label}</span>
      <div class="sc-opts">
        <button class="sc-btn ${c.val === 0 ? 'active' : ''}" data-v="0" title="Ne (0 bodů)">0</button>
        <button class="sc-btn ${c.val === 1 ? 'active' : ''}" data-v="1" title="Částečně (1 bod)">1</button>
        <button class="sc-btn ${c.val === 2 ? 'active' : ''}" data-v="2" title="Ano (2 body)">2</button>
      </div>
    </div>`
  ).join('');

  scInputs.addEventListener('click', (e) => {
    const btn = e.target.closest('.sc-btn');
    if (!btn) return;
    const row = btn.closest('.sc-row');
    const idx = parseInt(row.dataset.idx, 10);
    CRITERIA[idx].val = parseInt(btn.dataset.v, 10);
    row.querySelectorAll('.sc-btn').forEach((b) => b.classList.toggle('active', b === btn));
    updateScore();
  });
  updateScore();

  /* 10. SEARCHABLE ALL-71 TABLE */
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

    if (activeFilter === 'top') {
      list.sort((a, b) => b.tot - a.tot);
    } else if (activeFilter === 'flop') {
      list.sort((a, b) => a.sc - b.sc);
    } else if (activeFilter === 'tt_mod') {
      list = list.filter((c) => c.trig === 'kokain_kratom_sex').sort((a, b) => b.ig - a.ig);
    } else {
      list.sort((a, b) => b.id - a.id);
    }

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
