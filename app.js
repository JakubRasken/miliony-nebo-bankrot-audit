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
    if (n >= 1000000) return (n / 1000000).toFixed(2).replace('.', ',') + '\u00A0mil.';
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

  /* 3. FORMULA CHART (ALL 4 PLATFORMS) */
  const FORMULA_DATA = {
    fb: {
      max: 55000,
      note: 'Čistý Facebook (54 klipů bez 4 cenzurovaných kratom/konopí klipů): 4/4 klipy mají 22,2× vyšší medián (51,2 tis.) a průměr 276 tis. zhlédnutí (50 % hit rate)! Jediné 2 hity v 0/4 byly klipy o Ozempicu (#21, #22).',
      rows: [
        { score: '0 / 4', val: 2301, sub: '22 % (jen Ozempic)', cls: '' },
        { score: '1 / 4', val: 5250, sub: '8 % hitů · 12 klipů', cls: '' },
        { score: '2 / 4', val: 43600, sub: '27 % hitů · 11 klipů', cls: 'mid' },
        { score: '3 / 4', val: 41800, sub: '33 % hitů · 12 klipů', cls: 'high' },
        { score: '4 / 4', val: 51150, sub: '50 % hitů · průměr 276k', cls: 'best', best: true },
      ],
    },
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

  renderFormula('fb');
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

  /* 4. AUDIOVISUAL DO vs DON'T EXAMPLES (4 PLATFORMS) */
  const VERSUS = [
    {
      doId: 40,
      doWhy: '19,6 s, okamžitý cenový paradox (2 500 Kč za 24 let), česká kotva (Plzeň 20 → 70 Kč) a vtipné přerušení → 1,6 mil. jen na Facebooku (+ 869 sdílení, 811 komentářů!).',
      doCues: [{ t: 0, l: '0:00 Paradox' }, { t: 9, l: '0:09 Plzeň 20→70' }, { t: 15, l: '0:15 Twist' }],
      dontId: 4,
      dontWhy: '40 s abstraktní teorie s jediným střihem a bez jediné částky v Kč nebo %. Divák potřebuje konkrétní výpočet na reálném bytě.',
      dontCues: [{ t: 0, l: '0:00 Obecný start' }, { t: 18, l: '0:18 Bez čísel' }],
    },
    {
      doId: 26,
      doWhy: 'Druhá osoba („Máš 70 let a 100 milionů…“) vtáhne každého za 2 vteřiny + Martinovo syrové osobní přiznání → 564 tis. FB, 161 tis. IG, 101 tis. TT (celkem 879 tis.!).',
      doCues: [{ t: 0, l: '0:00 2. osoba' }, { t: 7, l: '0:07 „Všechno.“' }, { t: 16, l: '0:16 Martinův závěr' }],
      dontId: 36,
      dontWhy: 'Ohrané klišé („škola tě podnikat nenaučí“), oba jen přikyvují bez konfliktu a video se usekne uprostřed věty (5,4 tis. FB, 5,5 tis. IG, 0 sdílení).',
      dontCues: [{ t: 0, l: '0:00 Klišé' }, { t: 8, l: '0:08 „No právě“' }, { t: 12, l: '0:12 Useknutí' }],
    },
    {
      doId: 33,
      doWhy: 'Vytištěné fotky v rukou + PiP karty na obrazovce (auto 1926 vs. 2026, škola pořád stejná) + ironická tečka Čeňka = 122 tis. IG a 78 tis. FB.',
      doCues: [{ t: 0, l: '0:00 Fotky' }, { t: 7, l: '0:07 PiP srovnání' }, { t: 14, l: '0:14 Ironický twist' }],
      dontId: 34,
      dontWhy: 'Kázání přímo do kamery („Nemyslete si… Pochopte to!“) ze stejné epizody. Divák chce odposlouchávat autentický stůl, ne dostávat přednášku (5,1 tis. FB, 2,9 tis. IG).',
      dontCues: [{ t: 0, l: '0:00 Do kamery' }, { t: 14, l: '0:14 „Pochopte to“' }],
    },
    {
      doId: 53,
      doWhy: '35 s a jen 3 klidné střihy — nulová vata, jasný hrdina (81letá babička), eskalace a vtipná tečka → 62 tis. IG a 522 sdílení na TT (na FB brzdilo slovo „konopné“).',
      doCues: [{ t: 0, l: '0:00 Babička' }, { t: 16, l: '0:16 Záchranář' }, { t: 28, l: '0:28 Pointa' }],
      dontId: 56,
      dontWhy: '16 zběsilých střihů za 25 s nezachrání nízké sázky. Hádka o chuti kávy nemá pro cizího diváka žádnou hodnotu (1,4 tis. FB, 3,7 tis. IG, 2,9 tis. TT).',
      dontCues: [{ t: 0, l: '0:00 Nízké sázky' }, { t: 10, l: '0:10 16 střihů' }],
    },
    {
      doId: 58,
      doWhy: '15,5 s, ostré binární dilema (bránit Česko vs. zdrhnout) a nečekaná sebeironická hláška → 381 tis. na FB (780 komentářů, 291 sdílení!) a 508 tis. napříč 4 sítěmi.',
      doCues: [{ t: 0, l: '0:00 Dilema' }, { t: 9, l: '0:09 „Švýcarsko“' }],
      dontId: 66,
      dontWhy: 'Z geopolitické epizody o Tchaj-wanu vybraný 15s dad-joke („dynastie Ping a Pong“). Totální dno na všech 4 platformách (893 FB, 2,6 tis. IG, 1,4 tis. TT).',
      dontCues: [{ t: 0, l: '0:00 Slabý start' }, { t: 6, l: '0:06 Ping Pong' }],
    },
  ];

  const makeLinks = (c) => {
    const out = [];
    if (c.fbUrl) out.push(`<a href="${c.fbUrl}" target="_blank" rel="noopener">FB</a>`);
    if (c.igUrl) out.push(`<a href="${c.igUrl}" target="_blank" rel="noopener">IG</a>`);
    if (c.ttUrl) out.push(`<a href="${c.ttUrl}" target="_blank" rel="noopener">TT</a>`);
    if (c.ytUrl) out.push(`<a href="${c.ytUrl}" target="_blank" rel="noopener">YT</a>`);
    return out.join('');
  };

  const renderVideoSide = (clip, isDo, why, cues) => {
    const num = String(clip.id).padStart(2, '0');
    const cls = isDo ? 'v-do' : 'v-dont';
    const mark = isDo ? `✓ DĚLAT · Klip #${num}` : `✕ NEDĚLAT · Klip #${num}`;
    const fbPart = clip.fb !== null ? `FB ${fmtK(clip.fb)} · ` : '';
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
            <span>${fbPart}IG ${fmtK(clip.ig)} · TT ${fmtK(clip.tt)} · YT ${fmtK(clip.yt)}</span>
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

  /* 5. MONTHLY CHART (FB / IG SWITCH) */
  const MONTHLY_SETS = {
    fb: {
      max: 90000,
      legend: 'Medián Facebook Reels (srpen 87 tis. → listopad 2,3 tis. · prosinec cenzura kratomu)',
      rows: [
        { lbl: 'Čvc', val: 19000, weak: 60 },
        { lbl: 'Srp', val: 87100, weak: 12 },
        { lbl: 'Zář', val: 26750, weak: 36 },
        { lbl: 'Říj', val: 4200, weak: 42 },
        { lbl: 'Lis', val: 2346, weak: 69, nov: true },
        { lbl: 'Pro*', val: 770, weak: 40 },
      ],
    },
    ig: {
      max: 32000,
      legend: 'Medián Instagram Reels (srpen 30,1 tis. → listopad 6,8 tis.)',
      rows: [
        { lbl: 'Čvc', val: 5177, weak: 60 },
        { lbl: 'Srp', val: 30100, weak: 12 },
        { lbl: 'Zář', val: 25050, weak: 36 },
        { lbl: 'Říj', val: 24000, weak: 42 },
        { lbl: 'Lis', val: 6823, weak: 69, nov: true },
        { lbl: 'Pro*', val: 3795, weak: 40 },
      ],
    },
  };

  const monthChartEl = document.getElementById('monthChart');
  const monthKeyEl = document.getElementById('monthKey');

  const renderMonth = (plat, animateNow = false) => {
    const s = MONTHLY_SETS[plat];
    monthChartEl.innerHTML = `
      <div class="month-cols">
        ${s.rows.map((m) => {
          const gH = Math.max(10, Math.round((m.val / s.max) * 130));
          const rH = Math.max(12, Math.round((m.weak / 75) * 130));
          const valLbl = m.val >= 1000 ? (m.val / 1000).toFixed(m.val >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(m.val);
          return `
            <div class="m-col ${m.nov ? 'is-nov' : ''}">
              <div class="m-bars">
                <div class="m-bar-wrap">
                  <div class="m-bar-num">${valLbl}</div>
                  <div class="m-bar lime" data-h="${gH}px" style="height:${animateNow ? gH + 'px' : '0px'}"></div>
                </div>
                <div class="m-bar-wrap">
                  <div class="m-bar-num">${m.weak}%</div>
                  <div class="m-bar red" data-h="${rH}px" style="height:${animateNow ? rH + 'px' : '0px'}"></div>
                </div>
              </div>
              <div class="m-label">${m.lbl}</div>
            </div>`;
        }).join('')}
      </div>`;
    monthKeyEl.innerHTML = `
      <span><i class="dot dot-lime"></i>${s.legend}</span>
      <span><i class="dot dot-red"></i>Podíl slabých klipů (banter / obecná fakta)</span>`;
    if (animateNow) {
      requestAnimationFrame(() => {
        monthChartEl.querySelectorAll('.m-bar[data-h]').forEach((b) => { b.style.height = b.dataset.h; });
      });
    }
  };

  renderMonth('fb', false);
  document.querySelector('[data-group="month"]').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const seg = btn.parentElement;
    seg.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', b === btn);
    });
    positionThumb(seg);
    renderMonth(btn.dataset.platform, true);
  });

  /* 6. CLIP ORDER WITHIN EPISODE */
  const ORDERS = [
    { lbl: '1. klip z epizody (Hero)', sub: 'IG 45 % hitů · FB průměr 155 tis. (19 klipů)', val: 42050, pct: 100, cls: 'fill-lime' },
    { lbl: '2. klip z epizody', sub: 'IG 18 % hitů · FB medián 5,3 tis.', val: 7241, pct: 17.2, cls: 'fill-neutral' },
    { lbl: '3. klip z epizody', sub: 'IG 20 % hitů · FB medián 5,9 tis.', val: 8765, pct: 20.8, cls: 'fill-neutral' },
    { lbl: '4. klip z epizody (výplň)', sub: 'IG 0 % hitů (7 klipů)', val: 7246, pct: 17.2, cls: 'fill-red' },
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

  /* 7. 6 ARCHETYPES CHART (ALL 4 PLATFORMS) */
  const ARCH_DATA = [
    { name: 'Ekonomický paradox & čísla', n: 10, fb: 69450, fbHit: '50 % hitů · průměr 333k', ig: 92300, igHit: '60 % hitů', tt: 45250, ttHit: 'ER 2,24 %', yt: 28324, ytHit: '80 % hitů', tone: 'fill-lime' },
    { name: 'Zdraví, vztahy & psychologie', n: 9, fb: 76850, fbHit: '67 % hitů · Ozempic magnet', ig: 10700, igHit: '11 % hitů', tt: 31250, ttHit: 'silné na TT', yt: 4340, ytHit: '11 % hitů', tone: 'fill-olive' },
    { name: 'České společenské dilema', n: 13, fb: 19500, fbHit: '31 % hitů · max 381k', ig: 62800, igHit: '54 % hitů', tt: 22600, ttHit: '0,12 % sdílení', yt: 14245, ytHit: '55 % hitů', tone: 'fill-olive' },
    { name: 'Autentický příběh / rekvizita', n: 10, fb: 3273, fbHit: '17 % hitů', ig: 10187, igHit: '30 % hitů', tt: 21900, ttHit: 'silné sdílení', yt: 7430, ytHit: '0 % hitů', tone: 'fill-neutral' },
    { name: 'Byznys fakta & obecné kázání', n: 16, fb: 5400, fbHit: '0 % hitů', ig: 5538, igHit: '0 % hitů', tt: 8243, ttHit: 'slabý dosah', yt: 4788, ytHit: '7 % hitů', tone: 'fill-red' },
    { name: 'Inside-joke banter & dad-jokes', n: 13, fb: 3550, fbHit: '8 % hitů', ig: 3772, igHit: '8 % hitů', tt: 2797, ttHit: '0,00 % sdílení', yt: 6452, ytHit: '18 % hitů', tone: 'fill-red' },
  ];

  const archEl = document.getElementById('archBars');
  const renderArch = (plat) => {
    const maxVal = Math.max(...ARCH_DATA.map((a) => a[plat]));
    const sorted = [...ARCH_DATA].sort((a, b) => b[plat] - a[plat]);
    archEl.innerHTML = sorted
      .map((a) => `
        <div class="h-row">
          <div class="h-row-top">
            <span><strong>${a.name}</strong> <span class="h-row-sub">(${a[plat + 'Hit']})</span></span>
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

  renderArch('fb');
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

  /* 8. MODERATION DROP LIST (TT + FB KRATOM) */
  const MOD_DROPS = [
    { label: '#40 Kokain 24 let (TT cenzura)', refLbl: 'FB', refV: 1600000, badLbl: 'TT', badV: 6781, ratio: '236× pád' },
    { label: '#41 Kokain za 55 Kč (TT cenzura)', refLbl: 'IG', refV: 134000, badLbl: 'TT', badV: 1899, ratio: '71× pád' },
    { label: '#69 Zákaz kratomu (FB + TT blok)', refLbl: 'IG', refV: 65300, badLbl: 'FB', badV: 580, ratio: '113× pád FB' },
    { label: '#49 Cukr vs. kokain (TT cenzura)', refLbl: 'IG', refV: 71700, badLbl: 'TT', badV: 2615, ratio: '27× pád' },
  ];

  document.getElementById('ttDropList').innerHTML = MOD_DROPS.map((d) => {
    const pct = Math.max(2, (d.badV / d.refV) * 100);
    return `
      <div class="drop-item">
        <div class="drop-head">
          <strong>${d.label}</strong>
          <span class="drop-mult">${d.ratio}</span>
        </div>
        <div class="dual-track">
          <div class="dual-line">
            <span class="lbl">${d.refLbl}</span>
            <div class="bar-track"><div class="bar-fill fill-lime" data-width="100%"></div></div>
            <span class="val">${fmtK(d.refV)}</span>
          </div>
          <div class="dual-line">
            <span class="lbl">${d.badLbl}</span>
            <div class="bar-track"><div class="bar-fill fill-red" data-width="${pct.toFixed(1)}%"></div></div>
            <span class="val">${fmtK(d.badV)}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  /* 9. LIVE CLIP ANALYZER (4 BODY + FB / TT / YT CENZURA + FB 40+ MAGNET) */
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
    hit69: {
      banner: 'ZAKÁŽEME KRATOM. BUDE TO JEŠTĚ HORŠÍ?! 🤯🍵',
      text: 'V okamžiku, kdy zakážeš kratom a umožníš nelegální trh, tak se bude dělat derivovaný kratom, který je násobně účinnější. Víme, k čemu vedla prohibice v alkoholu — spousta mrtvých s metanolem a tvrdý alkohol. Nemyslím si, že tohle je cesta.',
      prop: false,
      endcard: true,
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
    ['Česko / ČR', /\b(česk\w*|češ\w*|čech\w*|čr|republi\w*|vlast\w*)\b/gi],
    ['Plzeň / pivo', /\b(plzeň\w*|pivo|piva|metanol\w*)\b/gi],
    ['Kč / peníze', /\b(kč|korun\w*|plat\w*|mzd\w*|hypoték\w*|nájem\w*|byt\w*|panelák\w*|důchod\w*)\b/gi],
    ['CZ značky/jména', /\b(lidl\w*|babiš\w*|eet|kofol\w*|škod\w*|strnad\w*|kellner\w*|mareš\w*|clash\w*|bauhaus\w*|polsk\w*|německ\w*)\b/gi],
  ];

  const TENSION_PATTERNS = [
    /\b(máš|bys|představ si|tvůj|tvoj\w*|vyděláváš|koupíš|šel bys|dal bys|chceš|ty bys|zakážeš|zakážeme)\b/i,
    /\b(jenže|přesto|místo toho|oproti|zatímco|naopak|paradox\w*|vs\.?|nebo|ale pak|ale dnes|ale tady|ale ten)\b/i,
    /\?/,
    /\b(ztratil|prodělal|chyba|prohibic\w*|zákaz\w*|neprodaj\w*|nedosáhn\w*|přežij\w*|krach\w*)\b/i,
  ];

  const WEAK_CLICHES = [
    { rx: /\b(hahaha|hehe|vtip|dynastie|ping pong)\b/i, msg: 'Vypadá to na dad-joke nebo interní banter (historicky 3,6 tis. FB a 3,8 tis. IG medián).' },
    { rx: /\b(pochopte to|nemyslete si|přistupujte tak)\b/i, msg: 'Pozor na kázání směrem k divákovi — připomíná propadák #34.' },
    { rx: /\b(káv[auy]|kafe|podcast\w*)\b/i, msg: 'Téma o kávě či samotných podcastech mělo nízký strop na všech 4 sítích (#55, #56).' },
  ];

  const CENSOR_RULES = [
    { rx: /\bkokain\w*/gi, word: 'KOKAIN (TikTok)', fix: 'Na FB (#40 = 1,6 mil.) i IG ekonomický kontext projde, ale pro TikTok nahraď v banneru i titulcích za „bílý prášek ❄️“ + jemné utlumení.' },
    { rx: /\bkratom\w*/gi, word: 'KRATOM (FB + TikTok!)', fix: 'KRITICKÉ: Na Facebooku spadl kratom 113× (580 views vs. 65 tis. IG) a na TikToku 53×! Pro FB i TT nahraď v banneru i popisku („zelený prášek 🍵“).' },
    { rx: /\b(konop\w*|tráv[auy]|marihuan\w*)\b/gi, word: 'KONOPÍ (Facebook)', fix: 'Na Facebooku konopné koláčky (#53) dostaly jen 4,2 tis. vs. 62 tis. na IG — pro FB přepiš banner neutrálněji.' },
    { rx: /\b(erotick\w*|prostitut\w*|sex\w*|prcat\w*|oráln\w*)\b/gi, word: 'SEX / EROTIKA', fix: 'Na FB/IG může generační humor projít (#62 = 107 tis. FB), ale na YouTube a TikToku hrozí tvrdé omezení (#62 = 520 YT).' },
    { rx: /\b(čurá\w*|čůrá\w*|kurv\w*|prdel\w*|debil\w*)\b/gi, word: 'VULGARITA (YT)', fix: 'Na YouTube Shorts a TikToku vypípat/ztlumit 0,15 s (#63 bez pípnutí spadl na 1 010 YT, přestože měl 68 tis. FB).' },
    { rx: /\b(youtube|celý díl na youtube)\b/gi, word: 'YOUTUBE (TikTok)', fix: 'Z TikTok verze úplně smazat zmínku o YouTube v obraze i v 1. řádku popisku.' },
  ];

  const FB_MAGNET_RX = /\b(ozempic\w*|zhubn\w*|hubnut\w*|diet\w*|zdrav\w*|generac\w*|dědictv\w*|majetek\w*|vlast\w*|válk\w*|babiš\w*|eet|důchod\w*|šedesát\w*|70 let|30 let)\b/i;
  const FB_LUXURY_RX = /\b(herm[eè]s|kabelk\w*|gucci|rolex\w*|hodink\w*|svetr za|luxusn\w*)\b/i;

  const analyzeClip = () => {
    const banner = anBanner.value.trim();
    const text = anText.value.trim();
    const combined = `${banner} ${text}`.trim();

    if (!combined) {
      anVerdictBox.className = 'an-verdict';
      anScorePill.textContent = '0 / 4';
      anVerdictTitle.textContent = 'Vlož text klipu ke kontrole';
      anVerdictSub.textContent = 'Zobrazí se skóre 0/4 až 4/4, odhad délky a varování pro FB / TikTok / YT.';
      anChecks.innerHTML = '';
      anAlerts.innerHTML = '';
      return;
    }

    const words = text ? text.split(/\s+/).filter(Boolean) : [];
    const estSec = Math.round(words.length / 3.55);

    const weakStartMatch = text ? WEAK_OPENERS.find((rx) => rx.test(text)) : null;
    const hasBanner = banner.length >= 8;
    const passStart = !weakStartMatch && (words.length >= 5 || hasBanner);
    const startMsg = weakStartMatch
      ? `Text začíná navazovacím slovem („${text.split(/\s+/).slice(0, 3).join(' ')}…“). Střihni to cold-openem rovnou na jádro.`
      : hasBanner
        ? 'Čistý rozběh bez vaty + přítomný bílý banner pro prvních 0–3 s.'
        : 'Čistý mluvený start — nezapomeň přidat čitelný 2řádkový bílý banner.';

    const numMatches = combined.match(/\b\d[\d\s,.]*\s*(%|kč|tis\.?|tisíc\w*|mil\.?|milion\w*|miliard\w*|let\w*|kg|g|tun\w*)?\b/gi) || [];
    const wordNums = combined.match(/\b(milion\w*|miliard\w*|půl milion\w*|tisíc\w*|polovin\w*|stovk\w*|dvě stě|sto)\b/gi) || [];
    const foundAnchors = [];
    CZ_ANCHORS.forEach(([, rx]) => {
      const m = combined.match(rx);
      if (m && m.length) foundAnchors.push(m[0]);
    });
    const allNums = [...new Set([...numMatches.map((s) => s.trim()), ...wordNums])].filter((s) => s.length >= 1).slice(0, 4);
    const passAnchor = allNums.length > 0 || foundAnchors.length > 0;
    const anchorMsg = passAnchor
      ? `Nalezeno: ${[...allNums, ...foundAnchors].slice(0, 5).join(', ')}. (Číslo v 0–3 s zvedá FB 6,5× a IG 7,3×.)`
      : 'Chybí tvrdé číslo (Kč / % / roky) i česká kotva (Praha, Plzeň, plat…). Přidej „Český převod“!';

    const tensionHits = TENSION_PATTERNS.filter((rx) => rx.test(combined)).length;
    const clicheHit = WEAK_CLICHES.find((c) => c.rx.test(combined));
    const passTension = (tensionHits >= 1 || anProp.checked) && !clicheHit;
    const tensionMsg = clicheHit
      ? clicheHit.msg
      : passTension
        ? (anProp.checked ? 'Silný tahák: obsahuje fyzickou rekvizitu/PiP + kontrast či otázku.' : 'Obsahuje 2. osobu, kontrast nebo otázku, která buduje napětí.')
        : 'Působí ploše — chybí 2. osoba („Máš / Představ si“), spor „vs.“ nebo polarizační otázka.';

    const trailingBad = /(\.\.\.|…|a\s*$|takže\s*$|atd\.?\s*$|jako\s*$|prostě\s*$)/i.test(text);
    const tooShort = words.length > 0 && estSec < 15;
    const tooLong = estSec > 38;
    const passEnd = words.length >= 12 && !trailingBad && !tooShort && !tooLong;
    let endMsg = `Odhad stopáže: ~${estSec} s (${words.length} slov).`;
    if (trailingBad) endMsg += ' Konec působí useknutě nebo vyšumí („… / takže / atd.“) — utni na silné pointě!';
    else if (tooLong) endMsg += ' Příliš dlouhé na krátký formát — zkrať na 20–32 s.';
    else if (tooShort) endMsg += ' Pod 15 s je moc krátké pro FB/IG/TT (funguje jen na YT Shorts smyčku).';
    else endMsg += ' Ideální délka (FB špička 24–31 s, IG/TT 20–35 s) a čisté uzavření.';

    const score = [passStart, passAnchor, passTension, passEnd].filter(Boolean).length;

    anScorePill.textContent = `${score} / 4`;
    anVerdictBox.className = 'an-verdict ' + (score === 4 ? 'is-good' : score >= 2 ? 'is-mid' : 'is-bad');
    if (score === 4) {
      anVerdictTitle.textContent = 'PUBLIKOVAT NA VŠECH 4 SÍTÍCH';
      anVerdictSub.textContent = 'Splňuje všechny 4 složky (historicky FB průměr 276 tis., IG medián 67,5 tis., TT 50,8 tis.).';
    } else if (score === 3) {
      anVerdictTitle.textContent = 'BLÍZKO HITU — DOLADIT 1 CHYBĚJÍCÍ BOD';
      anVerdictSub.textContent = 'Stačí opravit červený bod níže (nejčastěji cold-open start nebo číslo v banneru).';
    } else if (score === 2) {
      anVerdictTitle.textContent = 'PRŮMĚRNÝ POTENCIÁL — PŘESTŘIHNOUT';
      anVerdictSub.textContent = 'Zkus ostřejší 0–3s hook a konkrétní českou částku, jinak klip zapadne v průměru.';
    } else {
      anVerdictTitle.textContent = 'STOP — NEPUBLIKOVAT';
      anVerdictSub.textContent = 'Klipy 0/4 a 1/4 měly 0 % hitů na IG a jen 2–5 tis. medián na FB. Vyber silnější pasáž.';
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

    const alerts = [];
    if (FB_MAGNET_RX.test(combined)) {
      alerts.push({
        type: 'fb-good',
        text: '<strong>Facebook 40+ magnet:</strong> Témata zdraví/hubnutí, generace, obrana státu a EET měla na Facebooku 6×–12× vyšší dosah než na IG. Nezapomeň na provokativní otázku do FB popisku!',
      });
    }
    if (FB_LUXURY_RX.test(combined)) {
      alerts.push({
        type: 'info',
        text: '<strong>Poznámka pro Facebook:</strong> Luxusní móda a hodinky (#46–#48) na FB nefungují (829–1,2 tis.) — tento klip tlač hlavně na IG Reels a TikTok.',
      });
    }
    CENSOR_RULES.forEach((rule) => {
      if (rule.rx.test(combined)) {
        alerts.push({ type: 'danger', text: `<strong>Pozor (${rule.word}):</strong> ${rule.fix}` });
      }
      rule.rx.lastIndex = 0;
    });
    if (anEndcard.checked) {
      alerts.push({
        type: 'danger',
        text: '<strong>YouTube end-card:</strong> Z TikTok exportu kartu smaž — na čistém TikToku sráží medián 2,1× (26,5 tis. → 12,6 tis.).',
      });
    }
    if (!hasBanner && words.length > 0) {
      alerts.push({
        type: 'info',
        text: '<strong>Chybí bílý banner:</strong> Všech 5 klipů bez banneru mělo 0 % hitů na IG i YT. Přidej čitelný 2řádkový box se šokujícím číslem.',
      });
    }
    anAlerts.innerHTML = alerts
      .map((a) => `<div class="an-alert ${a.type === 'info' ? 'info' : a.type === 'fb-good' ? 'fb-good' : ''}">${a.text}</div>`)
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

  anBanner.value = PRESETS.hit40.banner;
  anText.value = PRESETS.hit40.text;
  anProp.checked = PRESETS.hit40.prop;
  anEndcard.checked = PRESETS.hit40.endcard;
  analyzeClip();

  /* 10. PERSISTENT FUNCTIONAL CHECKLIST */
  const CHECKLIST = [
    'Klip prošel Kontrolorem na min. 3/4 (ideálně 4/4) — není to 4. výplňový klip epizody.',
    'V 0–3 s je přímý start (žádné „Ale… / Proto… / Mimochodem…“ — případně přestřiženo cold-openem).',
    'V obraze je čitelný 2řádkový bílý banner s konkrétním číslem nebo konfliktem.',
    'Stopáž sedí (FB špička 24–31 s, IG/TT 20–35 s, YT Shorts klidně svižnějších 12–28 s).',
    'Klidný střih (2–5 střihů) bez ADHD blikání; titulky nekolidují s potiskem trička.',
    'Ostrý konec hned po pointě (0,2 s) — žádné useknutí uprostřed věty ani vyšumění.',
    'TikTok export: BEZ rozmazaného YouTube end-cardu a BEZ zmínky „YouTube“ v obraze.',
    'TikTok & Facebook export: slova kratom / konopí (FB+TT) a kokain / sex (TT) nahrazena v banneru i titulcích.',
    'YouTube Shorts: vulgarity vypípané (0,15 s), v titulku hlavní jméno, nastaveno Související video.',
    'Přirozená čeština bez Title Case + otázka do debaty v FB popisku a připnutý komentář na IG/TT.',
  ];

  const STORAGE_KEY = 'mnb_checklist_v2';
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

  /* 11. SEARCHABLE ALL-71 TABLE (4 PLATFORMS) */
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
    else if (activeFilter === 'fb_top') list = list.filter((c) => c.fb !== null).sort((a, b) => b.fb - a.fb);
    else if (activeFilter === 'flop') list.sort((a, b) => a.sc - b.sc);
    else if (activeFilter === 'tt_mod') list = list.filter((c) => c.trig === 'kokain_kratom_sex' || c.id === 53).sort((a, b) => b.ig - a.ig);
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
        <td class="num"><strong>${fmt(c.fb)}</strong>${c.fbC >= 50 ? `<br><span class="h-row-sub">${fmt(c.fbC)} kom.</span>` : ''}</td>
        <td class="num">${fmt(c.ig)}</td>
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

  /* 12. YOUTUBE TRANSCRIPT DOWNLOADER & CLIP GENERATOR */
  const CF = window.ClipFinder;
  if (CF) {
    const ytInput = document.getElementById('ytUrlInput');
    const ytBtn = document.getElementById('ytAnalyzeBtn');
    const epSelect = document.getElementById('epSelect');
    const genExtra = document.getElementById('genExtra');
    const genStatus = document.getElementById('genStatus');
    const genToolbar = document.getElementById('genToolbar');
    const genEpTitle = document.getElementById('genEpTitle');
    const genEpMeta = document.getElementById('genEpMeta');
    const genResults = document.getElementById('genResults');
    const srtFileInput = document.getElementById('srtFileInput');
    const rawTranscriptInput = document.getElementById('rawTranscriptInput');
    const parseRawBtn = document.getElementById('parseRawBtn');
    const supadataInput = document.getElementById('supadataKey');
    const geminiInput = document.getElementById('geminiKey');
    const saveApiBtn = document.getElementById('saveApiKeysBtn');
    const apiSaveNote = document.getElementById('apiSaveNote');
    const copyBriefBtn = document.getElementById('copyBriefBtn');
    const dlSrtBtn = document.getElementById('dlSrtBtn');
    const dlTxtBtn = document.getElementById('dlTxtBtn');
    const geminiUpgradeBtn = document.getElementById('geminiUpgradeBtn');

    let currentEpisode = null;
    let currentClips = [];
    const activeTabs = {};

    // Restore optional API keys from localStorage
    try {
      supadataInput.value = localStorage.getItem('mnb_supadata_key') || '';
      geminiInput.value = localStorage.getItem('mnb_gemini_key') || '';
    } catch (_) {}

    saveApiBtn.addEventListener('click', () => {
      try {
        localStorage.setItem('mnb_supadata_key', supadataInput.value.trim());
        localStorage.setItem('mnb_gemini_key', geminiInput.value.trim());
        apiSaveNote.textContent = '✓ Uloženo v prohlížeči.';
        setTimeout(() => { apiSaveNote.textContent = 'Klíče se nikam neodesílají, zůstávají jen v localStorage.'; }, 2600);
      } catch (_) {}
    });

    // Populate 23-episode dropdown
    fetch('episodes/index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        list.forEach((ep) => {
          const opt = document.createElement('option');
          opt.value = ep.id;
          const dt = ep.date ? `${parseInt(ep.date.slice(6, 8), 10)}. ${parseInt(ep.date.slice(4, 6), 10)}.` : '';
          opt.textContent = `${dt ? dt + ' · ' : ''}${ep.title.slice(0, 48)}${ep.title.length > 48 ? '…' : ''}`;
          epSelect.appendChild(opt);
        });
      })
      .catch(() => {});

    const setStatus = (html, isErr = false) => {
      genStatus.innerHTML = html;
      genStatus.className = 'gen-status' + (isErr ? ' is-err' : '');
    };

    const copyToClipboard = async (txt, btn) => {
      try {
        await navigator.clipboard.writeText(txt);
        const orig = btn.textContent;
        btn.textContent = '✓ Zkopírováno';
        setTimeout(() => { btn.textContent = orig; }, 1800);
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    };

    const downloadFile = (filename, content, mime = 'text/plain;charset=utf-8') => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const escHtml = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const renderPlatBody = (clip, plat) => {
      const p = clip.copy[plat];
      if (!p) return '';
      if (plat === 'yt') {
        return `
          <div class="cr-copy-content"><strong>Titulek Shorts:</strong>\n${escHtml(p.title)}\n\n<strong>Popis:</strong>\n${escHtml(p.caption)}</div>
          <div class="cr-copy-meta">${escHtml(p.tip)}</div>`;
      }
      if (plat === 'ig') {
        return `
          <div class="cr-copy-content"><strong>Popisek:</strong>\n${escHtml(p.caption)}\n\n<strong>Připnutý komentář (do 5 min):</strong>\n${escHtml(p.pinned)}</div>
          <div class="cr-copy-meta">${escHtml(p.tip)}</div>`;
      }
      return `
        <div class="cr-copy-content"><strong>Popisek:</strong>\n${escHtml(p.caption)}</div>
        <div class="cr-copy-meta">${escHtml(p.tip)}</div>`;
    };

    const renderGeneratedClips = (episode, chosen, sourceLabel) => {
      currentEpisode = episode;
      currentClips = chosen;

      const mins = Math.round((episode.dur || 0) / 60);
      genEpTitle.textContent = episode.title || 'Analyzovaný přepis';
      genEpMeta.textContent = `${sourceLabel} · ${mins ? mins + ' min · ' : ''}${episode.segs.length} časovaných řádků · vybráno ${chosen.length} nejsilnějších pasáží`;
      genToolbar.style.display = 'flex';
      setStatus('');

      if (!chosen.length) {
        genResults.innerHTML = '<div class="gen-status is-err">V tomto přepisu se nenašla žádná dostatečně dlouhá pasáž (min. 17 s). Zkus delší přepis.</div>';
        return;
      }

      genResults.innerHTML = chosen
        .map((c, idx) => {
          const plat = activeTabs[idx] || 'fb';
          const ytDirect = episode.id
            ? `<a class="preset-btn" href="https://www.youtube.com/watch?v=${episode.id}&t=${Math.floor(c.start)}s" target="_blank" rel="noopener">YouTube ${CF.fmtTime(c.start)} ↗</a>`
            : '';
          const playBtn = episode.id
            ? `<button type="button" class="preset-btn cr-play-btn" data-idx="${idx}">▶ Přehrát pasáž</button>`
            : '';
          const safeBannerHtml = c.copy.bannerSafe
            ? `<div class="banner-mock"><small>Bezpečný banner (TikTok / FB-safe)</small><div class="banner-pill safe">${escHtml(c.copy.bannerSafe)}</div></div>`
            : '';
          return `
            <article class="clip-rec" data-idx="${idx}">
              <div class="cr-head">
                <div class="cr-left">
                  <span class="cr-num">KLIP #${idx + 1}</span>
                  <span class="cr-time">${CF.fmtTime(c.start)} – ${CF.fmtTime(c.end)} (${Math.round(c.dur)}\u00A0s)</span>
                  <span class="t-badge b-${c.formula}">${c.formula}/4</span>
                  <div class="cr-tags">
                    ${c.tags.map((t) => `<span class="cr-tag ${t.cls}">${escHtml(t.lbl)}</span>`).join('')}
                  </div>
                </div>
                <div class="cr-right">${playBtn}${ytDirect}</div>
              </div>

              <div class="cr-embed" id="crEmbed_${idx}" style="display:none"></div>

              <div class="cr-banners">
                <div class="banner-mock">
                  <small>Bílý banner do obrazu (0–3 s · IG / YT / FB)</small>
                  <div class="banner-pill">${escHtml(c.copy.bannerStd)}</div>
                </div>
                ${safeBannerHtml}
              </div>

              <div class="cr-copy-box">
                <div class="cr-plat-tabs">
                  <div class="cr-tabs-left">
                    ${['fb', 'ig', 'tt', 'yt']
                      .map((p) => {
                        const names = { fb: 'Facebook', ig: 'Instagram', tt: 'TikTok', yt: 'YouTube Shorts' };
                        return `<button type="button" class="cr-tab ${plat === p ? 'active' : ''}" data-idx="${idx}" data-plat="${p}">${names[p]}</button>`;
                      })
                      .join('')}
                  </div>
                  <button type="button" class="preset-btn cr-copy-plat" data-idx="${idx}">Kopírovat text</button>
                </div>
                <div class="cr-plat-body" id="crPlatBody_${idx}">${renderPlatBody(c, plat)}</div>
              </div>

              <div class="cr-quote">„${escHtml(c.text)}“</div>
              <div class="cr-edit-note"><strong>Střih &amp; packaging:</strong> ${escHtml(c.editNote)}</div>
            </article>`;
        })
        .join('');
    };

    genResults.addEventListener('click', (e) => {
      const tab = e.target.closest('.cr-tab');
      if (tab) {
        const idx = parseInt(tab.dataset.idx, 10);
        const plat = tab.dataset.plat;
        activeTabs[idx] = plat;
        const card = tab.closest('.clip-rec');
        card.querySelectorAll('.cr-tab').forEach((b) => b.classList.toggle('active', b === tab));
        card.querySelector(`#crPlatBody_${idx}`).innerHTML = renderPlatBody(currentClips[idx], plat);
        return;
      }

      const copyBtn = e.target.closest('.cr-copy-plat');
      if (copyBtn) {
        const idx = parseInt(copyBtn.dataset.idx, 10);
        const plat = activeTabs[idx] || 'fb';
        const c = currentClips[idx];
        const p = c.copy[plat];
        const txt =
          plat === 'yt'
            ? `${p.title}\n\n${p.caption}`
            : plat === 'ig'
              ? `${p.caption}\n\nPřipnutý komentář: ${p.pinned}`
              : p.caption;
        copyToClipboard(txt, copyBtn);
        return;
      }

      const playBtn = e.target.closest('.cr-play-btn');
      if (playBtn && currentEpisode?.id) {
        const idx = parseInt(playBtn.dataset.idx, 10);
        const box = document.getElementById(`crEmbed_${idx}`);
        const isOpen = box.style.display === 'block';
        genResults.querySelectorAll('.cr-embed').forEach((el) => {
          el.style.display = 'none';
          el.innerHTML = '';
        });
        genResults.querySelectorAll('.cr-play-btn').forEach((b) => { b.textContent = '▶ Přehrát pasáž'; });
        if (!isOpen) {
          const c = currentClips[idx];
          const s = Math.floor(c.start);
          const en = Math.ceil(c.end);
          box.innerHTML = `<iframe src="https://www.youtube.com/embed/${currentEpisode.id}?start=${s}&end=${en}&autoplay=1&rel=0" allow="autoplay; encrypted-media" allowfullscreen title="Náhled pasáže"></iframe>`;
          box.style.display = 'block';
          playBtn.textContent = '■ Zavřít náhled';
        }
      }
    });

    const TRANSCRIPT_WORKER_URL = 'https://mnb-transcript.jakubrasken.workers.dev';

    const loadEpisodeByUrl = async (rawInput) => {
      const vid = CF.extractVideoId(rawInput);
      if (!vid) {
        setStatus('Vlož platný odkaz na YouTube video (např. https://www.youtube.com/watch?v=J0jAnR4UP_A).', true);
        return;
      }
      ytBtn.disabled = true;
      setStatus('Stahuji časovaný přepis z YouTube…');

      try {
        // 1. Instant hit for pre-indexed channel archive (0 latency)
        const localResp = await fetch(`episodes/${vid}.json`);
        if (localResp.ok) {
          const ep = await localResp.json();
          const chosen = CF.findBestClips(ep, 6);
          renderGeneratedClips(ep, chosen, 'Archiv epizod Miliony nebo Bankrot');
          ytBtn.disabled = false;
          return;
        }

        // 2. Dynamic live fetch via our Cloudflare Worker (auto-retries fast on transient YT edge 503, 0 API keys!)
        let workerErr = '';
        let workerTitle = '';
        const MAX_WORKER_TRIES = 8;
        for (let attempt = 1; attempt <= MAX_WORKER_TRIES; attempt++) {
          try {
            if (attempt > 1) {
              setStatus(`Stahuji časovaný přepis z YouTube… (pokus ${attempt}/${MAX_WORKER_TRIES})`);
            }
            const qs = attempt === 1 ? `v=${encodeURIComponent(vid)}` : `v=${encodeURIComponent(vid)}&r=${attempt}`;
            const wResp = await fetch(`${TRANSCRIPT_WORKER_URL}/?${qs}`);
            const wData = await wResp.json();
            if (wData && wData.title) workerTitle = wData.title;
            if (wResp.ok && Array.isArray(wData.segs) && wData.segs.length) {
              const segs = wData.segs.map((seg) => (Array.isArray(seg) ? seg : [seg.s, seg.e, seg.t]));
              const dur = wData.dur || (segs.length ? Math.round(segs[segs.length - 1][1]) : 0);
              const ep = {
                id: vid,
                title: wData.title || `YouTube video (${vid})`,
                dur,
                segs,
              };
              const chosen = CF.findBestClips(ep, 6);
              const langLbl = wData.lang ? `${wData.lang.toUpperCase()}${wData.kind === 'asr' ? ' auto' : ''}` : 'auto';
              renderGeneratedClips(ep, chosen, `Živě staženo z YouTube (${langLbl})`);
              ytBtn.disabled = false;
              return;
            }
            workerErr = wData?.error || `HTTP ${wResp.status}`;
            if (!(wResp.status === 503 || wData?.retryable)) {
              break; // Definitive 404 (no captions exist on YouTube) -> don't retry
            }
          } catch (err) {
            workerErr = err?.message || 'Chyba spojení s Cloudflare Workerem';
          }
        }

        // 3. Optional backup: user-provided Supadata API key
        let title = workerTitle || `YouTube video (${vid})`;
        if (!workerTitle) {
          try {
            const oe = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`);
            if (oe.ok) {
              const oed = await oe.json();
              if (oed.title) title = oed.title;
            }
          } catch (_) {}
        }

        const sdKey = supadataInput.value.trim();
        if (sdKey) {
          setStatus(`Zkouším záložní Supadata API pro „${escHtml(title)}“…`);
          const sdUrl = `https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}&lang=cs`;
          let sdResp = await fetch(sdUrl, { headers: { 'x-api-key': sdKey } });
          if (!sdResp.ok) {
            sdResp = await fetch(`https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`, {
              headers: { 'x-api-key': sdKey },
            });
          }
          if (sdResp.ok) {
            const sdData = await sdResp.json();
            const chunks = Array.isArray(sdData.content) ? sdData.content : [];
            if (chunks.length) {
              const segs = chunks.map((ch) => {
                const s = (ch.offset || 0) / 1000;
                const d = (ch.duration || 3500) / 1000;
                return [Number(s.toFixed(1)), Number((s + d).toFixed(1)), ch.text || ''];
              });
              const dur = segs.length ? Math.round(segs[segs.length - 1][1]) : 0;
              const ep = { id: vid, title, dur, segs };
              const chosen = CF.findBestClips(ep, 6);
              renderGeneratedClips(ep, chosen, 'Živě staženo (záložní Supadata API)');
              ytBtn.disabled = false;
              return;
            }
          }
        }

        // 4. Clean guided fallback (e.g. brand-new upload where YT hasn't generated captions yet, or captions disabled)
        genExtra.open = true;
        setStatus(
          `U videa <strong>„${escHtml(title)}“</strong> se nepodařilo automaticky načíst titulky (${escHtml(workerErr)}). Pokud je video čerstvě nahrané nebo má vypnuté titulky, nahraj níže soubor <strong>.SRT / .VTT</strong> nebo vlož text z <a href="https://www.youtube.com/watch?v=${vid}" target="_blank" rel="noopener">YouTube ↗</a>.`,
          true
        );
      } catch (err) {
        setStatus(`Nepodařilo se stáhnout přepis: ${escHtml(err.message)}`, true);
      } finally {
        ytBtn.disabled = false;
      }
    };

    ytBtn.addEventListener('click', () => loadEpisodeByUrl(ytInput.value));
    ytInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') loadEpisodeByUrl(ytInput.value);
    });

    document.querySelector('.gen-quick-row').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ep]');
      if (!btn) return;
      const id = btn.dataset.ep;
      ytInput.value = `https://www.youtube.com/watch?v=${id}`;
      epSelect.value = id;
      loadEpisodeByUrl(id);
    });

    epSelect.addEventListener('change', () => {
      if (!epSelect.value) return;
      ytInput.value = `https://www.youtube.com/watch?v=${epSelect.value}`;
      loadEpisodeByUrl(epSelect.value);
    });

    const analyzeManualText = (raw, label) => {
      const segs = CF.parseTranscriptText(raw);
      if (!segs.length) {
        setStatus('Vložený text neobsahuje rozpoznatelný přepis.', true);
        return;
      }
      const vid = CF.extractVideoId(ytInput.value);
      const dur = segs[segs.length - 1][1] || 0;
      const ep = { id: vid || '', title: label || (vid ? `YouTube video (${vid})` : 'Vlastní vložený přepis'), dur, segs };
      const chosen = CF.findBestClips(ep, 6);
      renderGeneratedClips(ep, chosen, label ? `Nahráno ze souboru (${label})` : 'Z vloženého přepisu');
    };

    parseRawBtn.addEventListener('click', () => analyzeManualText(rawTranscriptInput.value, ''));

    srtFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        rawTranscriptInput.value = String(reader.result || '').slice(0, 60000);
        analyzeManualText(String(reader.result || ''), file.name);
      };
      reader.readAsText(file, 'utf-8');
    });

    copyBriefBtn.addEventListener('click', () => {
      if (!currentEpisode || !currentClips.length) return;
      copyToClipboard(CF.toEditorBrief(currentEpisode, currentClips), copyBriefBtn);
    });

    dlSrtBtn.addEventListener('click', () => {
      if (!currentEpisode) return;
      downloadFile(`${currentEpisode.id || 'prepis'}.srt`, CF.toSrt(currentEpisode.segs), 'application/x-subrip;charset=utf-8');
    });

    dlTxtBtn.addEventListener('click', () => {
      if (!currentEpisode) return;
      downloadFile(`${currentEpisode.id || 'prepis'}_prepis.txt`, CF.toTxt(currentEpisode.segs, currentEpisode.title));
    });

    geminiUpgradeBtn.addEventListener('click', async () => {
      if (!currentEpisode || !currentClips.length) return;
      const gKey = geminiInput.value.trim();
      if (!gKey) {
        genExtra.open = true;
        geminiInput.focus();
        setStatus('Pro AI přepis bannerů a popisků vlož níže svůj Gemini API klíč (zdarma na aistudio.google.com) a klikni znovu.', true);
        return;
      }
      const origTxt = geminiUpgradeBtn.textContent;
      geminiUpgradeBtn.disabled = true;
      geminiUpgradeBtn.textContent = 'Píšu texty přes Gemini…';
      try {
        const aiItems = await CF.upgradeWithGemini(gKey, currentEpisode, currentClips);
        aiItems.forEach((item, i) => {
          if (!currentClips[i]) return;
          if (item.bannerStd) currentClips[i].copy.bannerStd = item.bannerStd;
          currentClips[i].copy.bannerSafe = item.bannerSafe || currentClips[i].copy.bannerSafe;
          if (item.fbCaption) currentClips[i].copy.fb.caption = item.fbCaption;
          if (item.igCaption) currentClips[i].copy.ig.caption = item.igCaption;
          if (item.igPinned) currentClips[i].copy.ig.pinned = item.igPinned;
          if (item.ttCaption) currentClips[i].copy.tt.caption = item.ttCaption;
          if (item.ytTitle) currentClips[i].copy.yt.title = item.ytTitle;
          if (item.editNote) currentClips[i].editNote = item.editNote;
        });
        renderGeneratedClips(currentEpisode, currentClips, '✓ Texty vylepšeny přes Gemini 2.5 Flash');
      } catch (err) {
        setStatus(`Gemini AI chyba: ${escHtml(err.message)}`, true);
      } finally {
        geminiUpgradeBtn.disabled = false;
        geminiUpgradeBtn.textContent = origTxt;
      }
    });

    // Auto-load the brand-new Dec 12 episode immediately so Martin & the editor see live clip recommendations right away!
    ytInput.value = 'https://www.youtube.com/watch?v=J0jAnR4UP_A';
    loadEpisodeByUrl('J0jAnR4UP_A');
  }
})();
