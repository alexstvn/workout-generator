/* Rep Quest — app UI. Vanilla JS, no build step. Data lives in localStorage. */
(function () {
  'use strict';

  const KEY = 'repquest.v1';
  const DAY = 864e5;
  const AVATARS = ['🐰', '🐻', '🐱', '🦊', '🐸', '🐼', '🐨', '🐯', '🦄', '🐥', '🐙', '🦖', '🐧', '🦦'];
  const POS_ICON = { standing: '🧍', seated: '🪑', hanging: '🙆', tabletop: '🐾', side: '↔️', laying: '🛌' };
  const CAT_LABEL = { upper: 'Upper body', lower: 'Legs & glutes', abs: 'Abs & core', warmup: 'Warm-up', cooldown: 'Cool-down' };
  const POS_LABEL = { standing: 'Standing', seated: 'Seated / machine', hanging: 'Hanging', tabletop: 'Tabletop', side: 'Laying on side', laying: 'Laying down' };
  const EQUIPS = ['dumbbell', 'bodyweight', 'machine', 'cable', 'barbell', 'bench', 'cardio'];
  const WEIGHTED = { dumbbell: 1, machine: 1, cable: 1, barbell: 1 };

  // ───────────────────────── state ─────────────────────────
  const DEFAULT = () => ({
    profile: { name: 'Alex', avatar: '🐰', createdAt: Date.now() },
    settings: { units: 'lb', sound: true, vibrate: true, restHome: 45, restGym: 75 },
    genOpts: { loc: 'home', focus: 'upper', minutes: 40, format: 'reps', work: 45, rest: 15, pick: 'random', warm: 'auto', group: 'off' },
    customExercises: [], presets: [], history: [], disabled: [],
    draft: null, active: null, lastExport: null,
  });

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        const def = DEFAULT();
        return {
          ...def, ...d,
          profile: { ...def.profile, ...d.profile },
          settings: { ...def.settings, ...d.settings },
          genOpts: { ...def.genOpts, ...d.genOpts },
        };
      }
    } catch (e) { console.warn('load failed', e); }
    return DEFAULT();
  }

  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠️ Couldn’t save — is storage full?'); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const UI = { route: 'gen', q: '', cat: 'all', loc: 'all', pendingImport: null, editingId: null };

  // ───────────────────────── helpers ─────────────────────────
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = Gen.uid;
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function relDays(d) {
    if (d == null) return 'never';
    if (d === 0) return 'today';
    if (d === 1) return 'yesterday';
    if (d < 14) return `${d}d ago`;
    if (d < 60) return `${Math.round(d / 7)}w ago`;
    return `${Math.round(d / 30)}mo ago`;
  }
  const dateStr = (t) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const timeStr = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  const BUILTIN_IDS = new Set(BUILTIN_EXERCISES.map((e) => e.id));
  function lib() {
    const map = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]));
    for (const c of S.customExercises) {
      const base = map.get(c.id);
      map.set(c.id, { ...base, ...c, isCustom: !base, overridden: !!base });
    }
    return [...map.values()];
  }
  let _exMap = null;
  const exMap = () => (_exMap ||= Gen.index(lib()));
  const invalidate = () => { _exMap = null; };
  const ex = (id, fallbackName) => exMap()[id] || { id, name: fallbackName || id, cat: 'upper', pattern: '', pos: 'standing', equip: 'bodyweight', loc: [] };

  function lastPerfMap() {
    const m = {};
    for (const s of S.history) for (const it of s.items || []) {
      const done = (it.sets || []).filter((x) => x.done);
      if (!done.length) continue;
      const w = [...done].reverse().find((x) => x.weight != null);
      m[it.exId] = { sets: done.length, reps: done[done.length - 1].reps, weight: w ? w.weight : (m[it.exId] && m[it.exId].weight), secs: it.work, t: s.startedAt };
    }
    return m;
  }
  function countMap() {
    const m = {};
    for (const s of S.history) for (const it of s.items || []) if ((it.sets || []).some((x) => x.done)) m[it.exId] = (m[it.exId] || 0) + 1;
    return m;
  }
  const restFor = (loc) => (loc === 'gym' ? S.settings.restGym : S.settings.restHome);

  function rxText(it, e) {
    const side = e.uni ? ' /side' : '';
    if (it.mode === 'time') return `${it.sets} × ${it.work}s${side} · ${it.rest}s rest`;
    return `${it.sets} × ${it.reps}${side} · ${it.rest}s rest`;
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function showModal(html) {
    const m = $('#modal');
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    m.hidden = false;
  }
  function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

  const seg = (k, v, opts) => `<div class="seg">${opts.map(([val, label]) =>
    `<button type="button" class="${String(val) === String(v) ? 'on' : ''}" data-act="opt" data-k="${k}" data-v="${val}">${label}</button>`).join('')}</div>`;

  // ───────────────────────── sound / vibration / wake lock ─────────────────────────
  const Sound = {
    ctx: null,
    unlock() {
      try {
        this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) { /* no audio */ }
    },
    beep(freq = 880, dur = 0.12, vol = 0.25) {
      if (!S.settings.sound || !this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    buzz(p) { if (S.settings.vibrate && navigator.vibrate) navigator.vibrate(p); },
  };
  const Wake = {
    lock: null,
    async on() { try { if ('wakeLock' in navigator) this.lock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } },
    off() { try { this.lock && this.lock.release(); } catch (e) { /* ignore */ } this.lock = null; },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (Timer.segs.length || S.active)) Wake.on();
  });

  // ───────────────────────── interval timer ─────────────────────────
  const Timer = {
    segs: [], i: -1, endAt: 0, remaining: 0, paused: false, handle: null, cb: {}, lastBeep: null,
    start(segs, cb) {
      this.stop(true);
      this.segs = segs; this.i = -1; this.cb = cb; this.paused = false;
      this.handle = setInterval(() => this.tick(), 200);
      Wake.on();
      this.next();
    },
    cur() { return this.segs[this.i]; },
    next() {
      this.i++;
      if (this.i >= this.segs.length) return this.finish();
      const s = this.cur();
      this.endAt = Date.now() + s.secs * 1000;
      this.lastBeep = null;
      if (s.kind === 'work') { Sound.beep(1320, 0.35); Sound.buzz(250); }
      else if (s.kind === 'rest') { Sound.beep(520, 0.3); Sound.buzz([80, 60, 80]); }
      else if (s.kind === 'switch') { Sound.beep(990, 0.2); Sound.buzz(120); }
      this.cb.onSegment && this.cb.onSegment(s, this.i);
      this.tick();
    },
    tick() {
      if (this.paused || this.i < 0 || this.i >= this.segs.length) return;
      const s = this.cur();
      const ms = this.endAt - Date.now();
      const left = Math.ceil(ms / 1000);
      if (left <= 3 && left > 0 && left !== this.lastBeep) { this.lastBeep = left; Sound.beep(880, 0.1); }
      this.cb.onTick && this.cb.onTick(Math.max(0, ms / 1000), s);
      if (ms <= 0) { this.cb.onSegmentEnd && this.cb.onSegmentEnd(s); this.next(); }
    },
    togglePause() {
      if (this.paused) { this.endAt = Date.now() + this.remaining; this.paused = false; }
      else { this.remaining = this.endAt - Date.now(); this.paused = true; }
      return this.paused;
    },
    skip() { if (this.i < this.segs.length) this.next(); },
    back() { this.i = Math.max(-1, this.i - 2); this.paused = false; this.next(); },
    finish() { const cb = this.cb; this.stop(); cb.onDone && cb.onDone(); },
    stop(silent) {
      clearInterval(this.handle); this.handle = null; this.segs = []; this.i = -1;
      if (!silent && !S.active) Wake.off();
    },
  };

  // ───────────────────────── rest bar (rep workouts) ─────────────────────────
  const Rest = {
    end: 0, handle: null,
    start(secs, label) {
      if (!secs) return;
      this.stop();
      Sound.unlock();
      this.end = Date.now() + secs * 1000;
      const bar = $('#restbar');
      bar.innerHTML = `<span class="rb-label">😮‍💨 Rest · ${esc(label)}</span><b class="rb-time"></b>
        <button class="btn sm" data-act="restAdd">+15s</button><button class="btn sm" data-act="restStop">Skip</button>`;
      bar.hidden = false;
      this.handle = setInterval(() => this.tick(), 250);
      this.tick();
    },
    tick() {
      const left = Math.ceil((this.end - Date.now()) / 1000);
      const el = $('#restbar .rb-time');
      if (el) el.textContent = fmt(left);
      if (left <= 0) {
        Sound.beep(1320, 0.4); Sound.buzz([200, 100, 200]);
        this.stop();
        toast('Rest’s over — next set! 💪');
      }
    },
    add(s) { this.end += s * 1000; this.tick(); },
    stop() { clearInterval(this.handle); this.handle = null; const b = $('#restbar'); b.hidden = true; b.innerHTML = ''; },
  };

  // ───────────────────────── routing / render ─────────────────────────
  const TABS = [
    ['gen', '⚡', 'Generate'], ['presets', '📋', 'Presets'], ['library', '📚', 'Moves'], ['log', '🗓️', 'Log'], ['me', null, 'Me'],
  ];

  function go(r) {
    UI.route = r;
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    invalidate();
    $('#tabs').innerHTML = TABS.map(([r, ico, label]) =>
      `<button class="${UI.route === r ? 'on' : ''}" data-act="go" data-r="${r}"><span class="ico">${ico || esc(S.profile.avatar)}</span>${label}</button>`).join('');
    const page = PAGES[UI.route] || PAGES.gen;
    $('#view').innerHTML = page();
    const rb = $('#resume');
    if (S.active && UI.route !== 'workout') {
      rb.innerHTML = `<button class="resume" data-act="go" data-r="workout">🏃 Workout in progress — <b>Resume</b> <span class="elapsed"></span></button>`;
      rb.hidden = false;
    } else { rb.hidden = true; rb.innerHTML = ''; }
    updateElapsed();
    if (UI.route === 'library') renderLibList();
  }

  function updateElapsed() {
    if (!S.active) return;
    const t = fmt((Date.now() - S.active.startedAt) / 1000);
    document.querySelectorAll('.elapsed').forEach((el) => { el.textContent = t; });
  }
  setInterval(updateElapsed, 1000);

  // ───────────────────────── pages ─────────────────────────
  const PAGES = {};

  PAGES.gen = function () {
    const o = S.genOpts;
    return `
      <section class="card">
        <h1>Build a workout</h1>
        <div class="field"><label>Where</label>${seg('loc', o.loc, [['home', '🏠 Home'], ['gym', '🏋️ Gym']])}</div>
        <div class="field"><label>Focus <span class="muted">· core is always included</span></label>${seg('focus', o.focus, [['upper', '💪 Upper'], ['lower', '🦵 Lower'], ['full', '✨ Full'], ['abs', '🔥 Core only']])}</div>
        <div class="field"><label>Time</label>${seg('minutes', o.minutes, [[20, '20 min'], [40, '40 min'], [60, '60 min']])}</div>
        <div class="field"><label>Style</label>${seg('format', o.format, [['reps', '🔢 Sets & reps'], ['timed', '⏱️ Intervals']])}</div>
        ${o.format === 'timed' ? `<div class="field"><label>Work / rest</label>${seg('interval', `${o.work}/${o.rest}`, [['30/30', '30s / 30s'], ['40/20', '40 / 20'], ['45/15', '45 / 15'], ['50/10', '50 / 10']])}</div>` : ''}
        <div class="field"><label>Pick moves</label>${seg('pick', o.pick, [['random', '🎲 Surprise me'], ['fresh', '🕸️ Dusty moves']])}
          <p class="hint">${o.pick === 'fresh' ? 'Favours moves you haven’t done in a while (or ever).' : 'A random mix, balanced across muscle groups.'}</p></div>
        <div class="field"><label>Order</label>${seg('group', o.group, [['off', '🔀 Main, then core'], ['on', '🧍 Group by position']])}
          <p class="hint">${o.group === 'on' ? 'All standing moves first, then tabletop, side and laying, with the ab moves folded in. You only get down on the floor once.' : 'Main moves first, then a core block at the end.'}</p></div>
        <div class="field"><label>Warm-up & cool-down</label>${seg('warm', o.warm, [['auto', 'Auto (60 min)'], ['on', 'Always'], ['off', 'Skip']])}</div>
        ${o.loc === 'gym' && o.minutes === 20 ? '<p class="hint warn">20 minutes is tight at the gym. It works best as a quick hit, and Home suits 20 min better.</p>' : ''}
        <button class="btn primary big" data-act="generate">⚡ Generate workout</button>
      </section>
      ${S.draft ? draftCard(S.draft) : ''}
      ${backupNudge()}`;
  };

  function draftCard(w) {
    const est = Math.round(Gen.estimateWorkout(w, exMap()) / 60);
    const last = Gen.lastDoneMap(S.history);
    return `
      <section class="card draft" id="draft">
        <input class="title-input" data-wf="name" value="${esc(w.name)}" aria-label="Workout name">
        <div class="chips">
          <span class="chip">${w.loc === 'home' ? '🏠 Home' : '🏋️ Gym'}</span>
          <span class="chip">${Gen.FOCUS_LABEL[w.focus] || ''}</span>
          <span class="chip">${w.format === 'timed' ? `⏱️ ${w.work}/${w.rest}` : '🔢 Sets & reps'}</span>
          <span class="chip accent">≈ ${est} min</span>
        </div>
        <button class="btn sm group-toggle ${w.grouped ? 'on' : ''}" data-act="toggleGroup">${w.grouped ? '🧍 Grouped by position · undo' : '🧍 Group by position'}</button>
        ${w.blocks.map((b, bi) => `
          <div class="block">
            <h3>${Gen.blockTitle(b)} <span class="count">${b.items.length}</span></h3>
            <ol class="items">${b.items.map((it, ii) => draftRow(it, bi, ii, last)).join('')}</ol>
            <button class="btn ghost sm" data-act="addMove" data-b="${bi}">+ Add move</button>
          </div>`).join('')}
        <div class="row-actions">
          <button class="btn" data-act="generate">🎲 Reroll</button>
          <button class="btn" data-act="savePreset">⭐ Save preset</button>
          <button class="btn primary" data-act="startDraft">▶ Start</button>
        </div>
      </section>`;
  }

  function draftRow(it, bi, ii, last) {
    const e = ex(it.exId);
    const d = Gen.daysSince(last[it.exId]);
    return `
      <li class="item">
        <div class="item-main">
          <div class="item-name">${esc(e.name)}${e.uni ? ' <span class="tag">each side</span>' : ''}</div>
          <div class="item-meta">${POS_ICON[e.pos] || ''} ${esc(e.pos)} · ${esc(e.equip)} · ${d == null ? '<span class="new">✨ new</span>' : `last ${relDays(d)}`}</div>
        </div>
        <div class="rx">
          <input type="number" inputmode="numeric" min="1" max="10" value="${it.sets}" data-it="sets" data-b="${bi}" data-i="${ii}" aria-label="sets"><span>×</span>
          ${it.mode === 'reps'
            ? `<input class="reps" value="${esc(it.reps)}" data-it="reps" data-b="${bi}" data-i="${ii}" aria-label="reps">`
            : `<input type="number" inputmode="numeric" value="${it.work}" data-it="work" data-b="${bi}" data-i="${ii}" aria-label="seconds"><span>s</span>`}
        </div>
        <div class="item-actions">
          <button class="icon" data-act="swap" data-b="${bi}" data-i="${ii}" title="Swap for something similar" aria-label="Swap">🔄</button>
          <button class="icon" data-act="removeItem" data-b="${bi}" data-i="${ii}" title="Remove" aria-label="Remove">✕</button>
        </div>
      </li>`;
  }

  function backupNudge() {
    if (!S.history.length) return '';
    const d = S.lastExport ? Math.floor((Date.now() - S.lastExport) / DAY) : null;
    if (d != null && d < 7) return '';
    return `<section class="card nudge"><div>💾 <b>${d == null ? 'You haven’t backed up yet.' : `Last backup was ${d} days ago.`}</b>
      <div class="hint">Export and commit it to GitHub in case something happens to this browser.</div></div>
      <button class="btn" data-act="export">Export</button></section>`;
  }

  // ── presets
  function allPresets() {
    const L = lib();
    const builtins = BUILTIN_PRESETS.map((t) => Gen.fromTemplate(t, L, { restReps: restFor(t.loc) }));
    return [...S.presets.map((p) => ({ ...p, mine: true })), ...builtins];
  }

  PAGES.presets = function () {
    const ps = allPresets();
    const card = (p) => {
      const est = Math.round(Gen.estimateWorkout(p, exMap()) / 60);
      const names = p.blocks.filter((b) => b.kind === 'main' || b.kind === 'core' || b.kind === 'pos').flatMap((b) => b.items).map((i) => ex(i.exId).name);
      return `<article class="card preset">
        <div class="preset-head"><h2>${esc(p.name)}</h2>${p.mine ? '<span class="chip accent">mine</span>' : ''}</div>
        <div class="chips">
          <span class="chip">${p.loc === 'home' ? '🏠 Home' : '🏋️ Gym'}</span>
          <span class="chip">${Gen.FOCUS_LABEL[p.focus] || ''}</span>
          <span class="chip">${p.format === 'timed' ? `⏱️ ${p.work}/${p.rest}` : '🔢 Sets & reps'}</span>
          <span class="chip">≈ ${est} min</span>
        </div>
        <p class="preview">${esc(names.slice(0, 7).join(' · '))}${names.length > 7 ? ` · +${names.length - 7} more` : ''}</p>
        <div class="row-actions">
          ${p.mine ? `<button class="btn danger sm" data-act="delPreset" data-id="${p.id}">🗑</button>` : ''}
          <button class="btn sm" data-act="editPreset" data-id="${p.id}">✏️ Customize</button>
          <button class="btn primary sm" data-act="startPreset" data-id="${p.id}">▶ Start</button>
        </div>
      </article>`;
    };
    return `<section class="page-head"><h1>Presets</h1><p class="hint">Generate a workout you like and tap <b>⭐ Save preset</b> to keep it here.</p></section>
      ${ps.map(card).join('')}`;
  };

  // ── library
  PAGES.library = function () {
    return `<section class="page-head"><h1>Moves</h1>
        <p class="hint">${lib().length} moves. Tap 👁 to keep one out of generated workouts (sore knee, no equipment…).</p></section>
      <section class="card filters">
        <input type="search" placeholder="Search moves…" value="${esc(UI.q)}" data-ui="q" aria-label="Search">
        <div class="filter-row">
          <select data-ui="cat" aria-label="Category"><option value="all">All types</option>${Object.entries(CAT_LABEL).map(([k, v]) => `<option value="${k}" ${UI.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <select data-ui="loc" aria-label="Location"><option value="all">Home + gym</option><option value="home" ${UI.loc === 'home' ? 'selected' : ''}>🏠 Home</option><option value="gym" ${UI.loc === 'gym' ? 'selected' : ''}>🏋️ Gym</option></select>
        </div>
        <div class="row-actions"><button class="btn ghost sm" data-act="importPrompt">⬆ Import moves</button><button class="btn primary sm" data-act="newEx">+ Add move</button></div>
      </section>
      <div id="liblist"></div>`;
  };

  function renderLibList() {
    const el = $('#liblist');
    if (!el) return;
    const q = UI.q.trim().toLowerCase();
    const last = Gen.lastDoneMap(S.history);
    const counts = countMap();
    const disabled = new Set(S.disabled);
    const list = lib().filter((e) => (UI.cat === 'all' || e.cat === UI.cat) && (UI.loc === 'all' || (e.loc || []).includes(UI.loc))
      && (!q || e.name.toLowerCase().includes(q) || (e.pattern || '').includes(q) || (e.equip || '').includes(q)));
    if (!list.length) { el.innerHTML = '<p class="empty">No moves match. Try another search, or add one!</p>'; return; }
    const html = [];
    for (const cat of Object.keys(CAT_LABEL)) {
      const inCat = list.filter((e) => e.cat === cat);
      if (!inCat.length) continue;
      html.push(`<section class="card"><h2>${CAT_LABEL[cat]}</h2>`);
      for (const pos of Object.keys(POS_LABEL)) {
        const items = inCat.filter((e) => e.pos === pos);
        if (!items.length) continue;
        html.push(`<h3>${POS_ICON[pos]} ${POS_LABEL[pos]}</h3><ul class="items">`);
        for (const e of items) {
          const d = Gen.daysSince(last[e.id]);
          const off = disabled.has(e.id);
          html.push(`<li class="item lib ${off ? 'off' : ''}">
            <div class="item-main">
              <div class="item-name">${esc(e.name)}${e.uni ? ' <span class="tag">each side</span>' : ''}${e.isCustom ? ' <span class="tag mine">mine</span>' : ''}${e.overridden ? ' <span class="tag">edited</span>' : ''}</div>
              <div class="item-meta">${(e.loc || []).map((l) => (l === 'home' ? '🏠' : '🏋️')).join('')} ${esc(e.equip)} · ${esc(e.pattern)} · ${counts[e.id] ? `${plural(counts[e.id], 'time')}, last ${relDays(d)}` : '<span class="new">never done</span>'}</div>
              ${e.cue ? `<div class="cue">${esc(e.cue)}</div>` : ''}
            </div>
            <div class="item-actions">
              <button class="icon" data-act="toggleEx" data-id="${e.id}" title="${off ? 'Hidden from generator' : 'In the generator'}" aria-label="Toggle in generator">${off ? '🙈' : '👁'}</button>
              <button class="icon" data-act="editEx" data-id="${e.id}" title="Edit" aria-label="Edit">✏️</button>
            </div></li>`);
        }
        html.push('</ul>');
      }
      html.push('</section>');
    }
    el.innerHTML = html.join('');
  }

  function exerciseForm(e) {
    const isNew = !e;
    e = e || { cat: 'upper', pattern: 'push', pos: 'standing', equip: 'dumbbell', loc: ['home', 'gym'], type: 'reps' };
    const locVal = (e.loc || []).length === 2 ? 'both' : (e.loc || [])[0] || 'both';
    const opt = (list, v) => list.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('');
    return `<h2>${isNew ? 'Add a move' : 'Edit move'}</h2>
      <form id="exform" class="form">
        <label>Name<input name="name" required value="${esc(e.name || '')}" placeholder="e.g. Banded side walk"></label>
        <div class="two">
          <label>Type<select name="cat" id="f-cat">${opt(Object.entries(CAT_LABEL), e.cat)}</select></label>
          <label>Pattern<select name="pattern" id="f-pattern">${opt(PATTERNS[e.cat].map((p) => [p, p]), e.pattern)}</select></label>
        </div>
        <div class="two">
          <label>Where<select name="loc">${opt([['both', 'Home + gym'], ['home', 'Home only'], ['gym', 'Gym only']], locVal)}</select></label>
          <label>Position<select name="pos">${opt(Object.entries(POS_LABEL), e.pos)}</select></label>
        </div>
        <div class="two">
          <label>Equipment<select name="equip">${opt(EQUIPS.map((x) => [x, x]), e.equip)}</select></label>
          <label>Counted by<select name="type">${opt([['reps', 'Reps'], ['hold', 'Time (hold)']], e.type)}</select></label>
        </div>
        <div class="two">
          <label>Default reps<input name="reps" value="${esc(e.reps || '')}" placeholder="auto"></label>
          <label>Default seconds<input name="secs" type="number" inputmode="numeric" value="${e.secs || ''}" placeholder="30"></label>
        </div>
        <label class="check-label"><input type="checkbox" name="uni" ${e.uni ? 'checked' : ''}> One side at a time (timer does left + right)</label>
        <label>Form cue<textarea name="cue" rows="2" placeholder="A short reminder">${esc(e.cue || '')}</textarea></label>
        <div class="row-actions">
          ${!isNew && e.isCustom ? `<button type="button" class="btn danger sm" data-act="delEx" data-id="${e.id}">🗑 Delete</button>` : ''}
          ${!isNew && e.overridden ? `<button type="button" class="btn sm" data-act="resetEx" data-id="${e.id}">↺ Reset to default</button>` : ''}
          <button type="button" class="btn sm" data-act="closeModal">Cancel</button>
          <button type="submit" class="btn primary sm">Save</button>
        </div>
      </form>`;
  }

  // ── log
  PAGES.log = function () {
    const h = [...S.history].sort((a, b) => b.startedAt - a.startedAt);
    const ws = Stats.weekStart(Date.now());
    const thisWeek = h.filter((s) => s.startedAt >= ws).length;
    const month = h.filter((s) => s.startedAt >= Date.now() - 30 * DAY).length;
    const units = S.settings.units;
    const itemLine = (it) => {
      const done = it.sets.filter((x) => x.done);
      if (!done.length) return `<li class="skipped">${esc(it.name)} <span class="muted">skipped</span></li>`;
      const detail = it.mode === 'time'
        ? `${done.length} × ${it.work}s`
        : done.map((x) => `${x.reps ?? '?'}${x.weight != null ? ` @ ${x.weight}${units}` : ''}`).join(', ');
      return `<li><b>${esc(it.name)}</b> <span class="muted">${detail}</span></li>`;
    };
    return `<section class="page-head"><h1>Log</h1></section>
      <section class="card stat-strip">
        <div><b>${thisWeek}</b><span>this week</span></div>
        <div><b>${month}</b><span>last 30 days</span></div>
        <div><b>${h.length}</b><span>all time</span></div>
      </section>
      ${h.length ? h.map((s) => {
        const sets = s.items.reduce((a, it) => a + it.sets.filter((x) => x.done).length, 0);
        return `<details class="card session">
          <summary><div><div class="item-name">${esc(s.name)}</div>
            <div class="item-meta">${dateStr(s.startedAt)} · ${timeStr(s.startedAt)} · ${Stats.sessionMinutes(s)} min · ${sets} sets · +${s.xp || 0} XP</div></div></summary>
          <ul class="log-items">${s.items.map(itemLine).join('')}</ul>
          <div class="row-actions"><button class="btn sm" data-act="redo" data-id="${s.id}">🔁 Do again</button><button class="btn danger sm" data-act="delSession" data-id="${s.id}">🗑 Delete</button></div>
        </details>`;
      }).join('') : '<p class="empty">No workouts yet. Generate one and get moving! 🌱</p>'}`;
  };

  // ── profile
  PAGES.me = function () {
    const p = Stats.computeProfile(S.history);
    const earned = new Set(Stats.BADGES.filter((b) => b.test(p, S)).map((b) => b.id));
    const st = S.settings;
    const lastExp = S.lastExport ? `${relDays(Math.floor((Date.now() - S.lastExport) / DAY))} (${dateStr(S.lastExport)})` : 'never';
    return `
      <section class="card hero-card">
        <button class="avatar" data-act="avatar" title="Change avatar" aria-label="Change avatar">${esc(S.profile.avatar)}</button>
        <div class="hero-info">
          <input class="name-input" value="${esc(S.profile.name)}" data-prof="name" aria-label="Your name">
          <div class="klass">${esc(Stats.title(p))}</div>
          <div class="lvl-row"><span class="lvl">Lv ${p.lvl.level}</span>
            <div class="xpbar"><i style="width:${Math.round(p.lvl.pct * 100)}%"></i></div>
            <span class="xp-txt">${p.lvl.into}/${p.lvl.need} XP</span></div>
        </div>
      </section>

      <section class="card stat-strip">
        <div><b>${p.totals.workouts}</b><span>workouts</span></div>
        <div><b>${p.streak}</b><span>wk streak 🔥</span></div>
        <div><b>${Math.round(p.totals.minutes / 60 * 10) / 10}</b><span>hours</span></div>
        <div><b>${p.totals.sets}</b><span>sets</span></div>
      </section>

      <section class="card">
        <h2>Stats</h2>
        <div class="stats">
          ${Object.entries(p.stats).map(([k, v]) => {
            const info = Stats.STAT_INFO[k];
            return `<div class="stat" style="--c:${info.color}">
              <div class="stat-name"><span>${info.icon}</span><b>${info.abbr}</b><small>${info.name}</small></div>
              <div class="stat-bar"><i style="width:${Math.max(4, Math.round(v.pct * 100))}%"></i></div>
              <div class="stat-lvl">${v.level}</div>
              <div class="stat-desc">${v.points} ${info.desc[v.points === 1 ? 0 : 1]}</div>
            </div>`;
          }).join('')}
        </div>
      </section>

      <section class="card"><h2>Activity</h2>${heatmap(p.dayXp)}</section>

      ${dustyCard()}

      <section class="card">
        <h2>Badges <span class="count">${earned.size}/${Stats.BADGES.length}</span></h2>
        <div class="badges">${Stats.BADGES.map((b) => `<div class="badge ${earned.has(b.id) ? '' : 'locked'}" title="${esc(b.desc)}">
          <span>${b.icon}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('')}</div>
      </section>

      <section class="card" id="data">
        <h2>💾 Your data</h2>
        <p class="hint">Everything is saved in this browser. Last export: <b>${lastExp}</b>.
          To be safe, export it and commit the file as <code>data/backup.json</code> in the GitHub repo.</p>
        <div class="row-actions wrap">
          <button class="btn primary" data-act="export">⬇ Export backup</button>
          ${navigator.share ? '<button class="btn" data-act="share">📤 Share</button>' : ''}
          <button class="btn" data-act="copyData">📋 Copy</button>
          <button class="btn" data-act="importPrompt">⬆ Import</button>
          <button class="btn" data-act="restoreRepo">☁️ Load repo backup</button>
        </div>
      </section>

      <section class="card">
        <h2>⚙️ Settings</h2>
        <div class="form">
          <div class="two">
            <label>Weight units<select data-set="units"><option value="lb" ${st.units === 'lb' ? 'selected' : ''}>lb</option><option value="kg" ${st.units === 'kg' ? 'selected' : ''}>kg</option></select></label>
            <label>&nbsp;<span class="toggles">
              <span class="check-label"><input type="checkbox" data-set="sound" ${st.sound ? 'checked' : ''}> Beeps</span>
              <span class="check-label"><input type="checkbox" data-set="vibrate" ${st.vibrate ? 'checked' : ''}> Vibrate</span></span></label>
          </div>
          <div class="two">
            <label>Rest between sets · home (s)<input type="number" inputmode="numeric" data-set="restHome" value="${st.restHome}"></label>
            <label>Rest between sets · gym (s)<input type="number" inputmode="numeric" data-set="restGym" value="${st.restGym}"></label>
          </div>
        </div>
        <div class="row-actions"><button class="btn danger sm" data-act="resetAll">Erase all data</button></div>
      </section>`;
  };

  function heatmap(dayXp) {
    const weeks = 18;
    const start = Stats.weekStart(Date.now()) - (weeks - 1) * 7 * DAY;
    const cells = [];
    const today = Date.now();
    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const t = d.getTime();
      if (t > today) { cells.push('<i class="future"></i>'); continue; }
      const xp = dayXp[Stats.dayKey(t)] || 0;
      const l = xp === 0 ? '' : xp < 150 ? 'l1' : xp < 260 ? 'l2' : 'l3';
      cells.push(`<i class="${l}" title="${dateStr(t)}${xp ? ` · ${xp} XP` : ''}"></i>`);
    }
    return `<div class="heat-wrap"><div class="heat">${cells.join('')}</div></div>
      <div class="heat-legend">less <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> more</div>`;
  }

  function dustyCard() {
    const last = Gen.lastDoneMap(S.history);
    const disabled = new Set(S.disabled);
    const moves = lib().filter((e) => ['upper', 'lower', 'abs'].includes(e.cat) && !disabled.has(e.id));
    const done = moves.filter((e) => last[e.id]).sort((a, b) => last[a.id] - last[b.id]).slice(0, 6);
    const never = moves.filter((e) => !last[e.id]).length;
    if (!S.history.length) return '';
    return `<section class="card">
      <h2>🕸️ Dusty moves</h2>
      <p class="hint">Moves you haven’t done in a while${never ? ` · plus <b>${never}</b> you’ve never tried` : ''}.</p>
      <ul class="dusty">${done.map((e) => `<li><span>${esc(e.name)}</span><span class="muted">${relDays(Gen.daysSince(last[e.id]))}</span></li>`).join('')}</ul>
      <button class="btn" data-act="dustyGen">🕸️ Generate a dusty workout</button>
    </section>`;
  }

  // ── active workout
  PAGES.workout = function () {
    const a = S.active;
    if (!a) return '<p class="empty">No workout in progress. <button class="btn" data-act="go" data-r="gen">Generate one</button></p>';
    const perf = lastPerfMap();
    let total = 0, done = 0;
    for (const b of a.blocks) for (const it of b.items) { total += it.log.length; done += it.log.filter((l) => l.done).length; }
    const hasTimed = a.blocks.some((b) => b.items.some((it) => it.mode === 'time' && it.log.some((l) => !l.done)));
    const units = S.settings.units;
    return `
      <section class="card workout-head">
        <div class="wh-top"><div><h1>${esc(a.name)}</h1>
          <div class="item-meta">⏱ <span class="elapsed"></span> · ${done}/${total} sets</div></div>
          ${hasTimed ? '<button class="btn primary" data-act="playAll">▶ Timer</button>' : ''}</div>
        <div class="xpbar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>
      </section>
      ${a.blocks.map((b, bi) => `
        <h3 class="block-title">${Gen.blockTitle(b)}</h3>
        ${b.items.map((it, ii) => {
          const e = ex(it.exId);
          const allDone = it.log.every((l) => l.done);
          const lp = perf[it.exId];
          const lastTxt = lp ? `last: ${lp.sets} × ${it.mode === 'time' ? `${lp.secs}s` : (lp.reps ?? '?')}${lp.weight != null ? ` @ ${lp.weight}${units}` : ''}` : '✨ first time';
          const weighted = WEIGHTED[e.equip];
          return `<article class="card wcard ${allDone ? 'done' : ''}">
            <div class="wc-head">
              <div><div class="item-name">${esc(e.name)}</div>
                <div class="item-meta">${rxText(it, e)} · ${lastTxt}</div>
                ${e.cue ? `<div class="cue">${esc(e.cue)}</div>` : ''}</div>
              ${it.mode === 'time' && !allDone ? `<button class="icon play" data-act="playItem" data-b="${bi}" data-i="${ii}" aria-label="Start timer">▶</button>` : ''}
            </div>
            <div class="sets">${it.log.map((l, si) => `
              <div class="set ${l.done ? 'done' : ''}">
                <span class="set-n">${si + 1}</span>
                ${it.mode === 'reps' ? `
                  <input inputmode="numeric" placeholder="${esc(it.reps)}" value="${esc(l.reps)}" data-log="reps" data-b="${bi}" data-i="${ii}" data-s="${si}" aria-label="reps"><span class="unit">reps</span>
                  ${weighted ? `<input inputmode="decimal" placeholder="${lp && lp.weight != null ? lp.weight : '—'}" value="${esc(l.weight)}" data-log="weight" data-b="${bi}" data-i="${ii}" data-s="${si}" aria-label="weight"><span class="unit">${units}</span>` : '<span class="grow"></span>'}`
                  : `<span class="grow">${it.work}s${e.uni ? ' each side' : ''}</span>`}
                <button class="check" data-act="toggleSet" data-b="${bi}" data-i="${ii}" data-s="${si}" aria-label="Mark set ${si + 1} done">✓</button>
              </div>`).join('')}
            </div>
            <button class="btn ghost sm addset" data-act="addSet" data-b="${bi}" data-i="${ii}">+ set</button>
          </article>`;
        }).join('')}`).join('')}
      <div class="row-actions finish">
        <button class="btn danger" data-act="discard">Discard</button>
        <button class="btn primary big" data-act="finish">🏁 Finish workout</button>
      </div>`;
  };

  // ───────────────────────── player overlay ─────────────────────────
  function itemSegments(a, bi, ii) {
    const it = a.blocks[bi].items[ii];
    const e = ex(it.exId);
    const segs = [];
    it.log.forEach((l, si) => {
      if (l.done) return;
      const sub = `${Gen.blockTitle(a.blocks[bi])} · set ${si + 1}/${it.sets}`;
      if (e.uni) {
        segs.push({ kind: 'work', label: e.name, sub: `${sub} · left`, secs: it.work });
        segs.push({ kind: 'switch', label: 'Switch sides', sub: e.name, secs: 5 });
        segs.push({ kind: 'work', label: e.name, sub: `${sub} · right`, secs: it.work, done: [bi, ii, si] });
      } else {
        segs.push({ kind: 'work', label: e.name, sub, secs: it.work, done: [bi, ii, si] });
      }
      if (it.rest) segs.push({ kind: 'rest', label: 'Rest', sub: '', secs: it.rest });
    });
    return segs;
  }

  function openPlayer(segs) {
    while (segs.length && segs[segs.length - 1].kind === 'rest') segs.pop();
    if (!segs.length) { toast('Nothing left to time 🎉'); return; }
    segs.unshift({ kind: 'ready', label: 'Get ready', sub: segs[0].label, secs: 5 });
    Sound.unlock();
    Rest.stop();
    const el = $('#player');
    const C = 2 * Math.PI * 92;
    el.innerHTML = `
      <div class="p-top"><span class="p-step"></span><button class="icon" data-act="playerClose" aria-label="Close timer">✕</button></div>
      <div class="p-ring"><svg viewBox="0 0 200 200"><circle class="track" cx="100" cy="100" r="92"/><circle class="prog" cx="100" cy="100" r="92" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
        <div class="p-center"><div class="p-time">0:00</div><div class="p-kind"></div></div></div>
      <div class="p-label"></div><div class="p-sub"></div>
      <div class="p-next"></div>
      <div class="p-controls">
        <button class="pbtn" data-act="playerBack" aria-label="Previous">⏮</button>
        <button class="pbtn big" data-act="playerPause" aria-label="Pause">⏸</button>
        <button class="pbtn" data-act="playerSkip" aria-label="Skip">⏭</button>
      </div>`;
    el.hidden = false;
    document.body.classList.add('noscroll');
    const KIND = { work: 'GO!', rest: 'rest', switch: 'switch', ready: 'ready' };
    Timer.start(segs, {
      onSegment(s, i) {
        el.dataset.kind = s.kind;
        $('.p-label', el).textContent = s.label;
        $('.p-sub', el).textContent = s.sub || '';
        $('.p-kind', el).textContent = KIND[s.kind] || '';
        $('.p-step', el).textContent = `${i + 1} / ${segs.length}`;
        const nx = segs.slice(i + 1).find((x) => x.kind === 'work');
        $('.p-next', el).textContent = nx ? `Up next: ${nx.label}` : 'Last one!';
        $('[data-act="playerPause"]', el).textContent = '⏸';
      },
      onTick(left, s) {
        $('.p-time', el).textContent = fmt(Math.ceil(left));
        $('.prog', el).style.strokeDashoffset = String(C * (1 - left / s.secs));
      },
      onSegmentEnd(s) {
        if (s.done && S.active) {
          const [bi, ii, si] = s.done;
          const it = S.active.blocks[bi] && S.active.blocks[bi].items[ii];
          if (it && it.log[si]) { it.log[si].done = true; save(); }
        }
      },
      onDone() { closePlayer(); Sound.beep(1568, 0.5); Sound.buzz([200, 100, 200, 100, 400]); toast('Timer done — nice work! 🎉'); },
    });
  }

  function closePlayer() {
    Timer.stop();
    const el = $('#player');
    el.hidden = true;
    el.innerHTML = '';
    document.body.classList.remove('noscroll');
    if (UI.route === 'workout') render();
  }

  // ───────────────────────── workout lifecycle ─────────────────────────
  function startWorkout(w) {
    if (S.active && !confirm('You have a workout in progress. Replace it?')) return;
    const a = clone(w);
    a.sourceId = w.id;
    a.id = uid();
    a.startedAt = Date.now();
    for (const b of a.blocks) for (const it of b.items) it.log = Array.from({ length: it.sets }, () => ({ done: false, reps: '', weight: '' }));
    a.blocks = a.blocks.filter((b) => b.items.length);
    S.active = a;
    save();
    Wake.on();
    go('workout');
  }

  function finishWorkout() {
    const a = S.active;
    if (!a) return;
    const doneSets = a.blocks.reduce((n, b) => n + b.items.reduce((m, it) => m + it.log.filter((l) => l.done).length, 0), 0);
    if (!doneSets) {
      if (confirm('No sets are checked off. Discard this workout?')) { S.active = null; save(); Wake.off(); go('gen'); }
      return;
    }
    Timer.stop(); Rest.stop();
    const endedAt = Date.now();
    const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
    const session = {
      id: a.id, name: a.name, loc: a.loc, focus: a.focus, format: a.format, minutes: a.minutes, grouped: !!a.grouped,
      startedAt: a.startedAt, endedAt,
      items: a.blocks.flatMap((b) => b.items.map((it) => {
        const e = ex(it.exId);
        return {
          exId: it.exId, name: e.name, cat: e.cat, block: it.block || b.kind, pos: e.pos, mode: it.mode, reps: it.reps, work: it.work, uni: !!e.uni,
          sets: it.log.map((l) => ({ done: l.done, reps: it.mode === 'reps' ? num(l.reps) : null, weight: num(l.weight) })),
        };
      })),
    };
    session.xp = Stats.sessionXp(doneSets, Stats.sessionMinutes(session));
    const before = Stats.computeProfile(S.history);
    const beforeBadges = new Set(Stats.BADGES.filter((b) => b.test(before, S)).map((b) => b.id));
    S.history.push(session);
    S.active = null;
    save();
    Wake.off();
    const after = Stats.computeProfile(S.history);
    const newBadges = Stats.BADGES.filter((b) => b.test(after, S) && !beforeBadges.has(b.id));
    const ups = Object.keys(after.stats).filter((k) => after.stats[k].level > before.stats[k].level);
    go('me');
    showModal(`<div class="center">
      <div class="big-emoji">🎉</div>
      <h2>Workout complete!</h2>
      <p class="muted">${doneSets} sets · ${Stats.sessionMinutes(session)} min</p>
      <div class="xp-gain">+${session.xp} XP</div>
      ${after.lvl.level > before.lvl.level ? `<div class="levelup">⬆️ Level up! You’re now <b>Lv ${after.lvl.level}</b></div>` : ''}
      ${ups.length ? `<p>${ups.map((k) => `${Stats.STAT_INFO[k].icon} <b>${Stats.STAT_INFO[k].abbr}</b> → ${after.stats[k].level}`).join(' · ')}</p>` : ''}
      ${newBadges.length ? `<div class="badges small">${newBadges.map((b) => `<div class="badge"><span>${b.icon}</span><b>${esc(b.name)}</b></div>`).join('')}</div>` : ''}
      <button class="btn primary big" data-act="closeModal">Yay! 🐰</button>
    </div>`);
  }

  // ───────────────────────── import / export ─────────────────────────
  function exportPayload() {
    return {
      app: 'rep-quest', version: 1, exportedAt: new Date().toISOString(),
      profile: S.profile, settings: S.settings, genOpts: S.genOpts,
      customExercises: S.customExercises, presets: S.presets, history: S.history, disabled: S.disabled,
    };
  }
  function markExported() { S.lastExport = Date.now(); save(); if (UI.route === 'me') render(); }

  function exportData() {
    const blob = new Blob([JSON.stringify(exportPayload(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    markExported();
    toast('Saved backup.json. Commit it as data/backup.json 💾');
  }

  async function shareData() {
    const text = JSON.stringify(exportPayload(), null, 2);
    const file = new File([text], 'backup.json', { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Rep Quest backup' });
      else await navigator.share({ title: 'Rep Quest backup', text });
      markExported();
    } catch (e) { if (e.name !== 'AbortError') toast('Sharing failed, so try Export instead'); }
  }

  async function copyData() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(exportPayload(), null, 2));
      markExported();
      toast('Copied all your data to the clipboard 📋');
    } catch (e) { toast('Couldn’t copy, so try Export instead'); }
  }

  function importPrompt() {
    showModal(`<h2>Import</h2>
      <p class="hint">Load a <code>backup.json</code> you exported, or a <b>move pack</b>: a JSON file with
        <code>customExercises</code> and/or <code>presets</code>. The README describes the format.</p>
      <label class="btn file-btn">📁 Choose a file<input type="file" id="import-file" accept=".json,application/json" hidden></label>
      <p class="hint">…or paste JSON:</p>
      <textarea id="import-text" rows="6" placeholder='{"customExercises":[{"name":"Banded side walk","cat":"lower"}]}'></textarea>
      <div class="row-actions"><button class="btn sm" data-act="closeModal">Cancel</button><button class="btn primary sm" data-act="importPaste">Continue</button></div>`);
  }

  function normalizeExercise(e) {
    if (!e || !e.name) return null;
    const cat = PATTERNS[e.cat] ? e.cat : 'upper';
    return {
      ...e,
      id: e.id || slug(e.name),
      cat,
      pattern: e.pattern || PATTERNS[cat][0],
      pos: POS_LABEL[e.pos] ? e.pos : 'standing',
      equip: e.equip || 'bodyweight',
      loc: Array.isArray(e.loc) && e.loc.length ? e.loc : ['home', 'gym'],
      type: e.type === 'hold' ? 'hold' : 'reps',
    };
  }
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();

  function handleImport(text, source) {
    let d;
    try { d = JSON.parse(text); } catch (e) { toast('That isn’t valid JSON 🤔'); return; }
    if (Array.isArray(d)) d = { customExercises: d };
    const n = {
      history: Array.isArray(d.history) ? d.history.filter((s) => s && s.id && s.startedAt && Array.isArray(s.items)).length : 0,
      customExercises: Array.isArray(d.customExercises) ? d.customExercises.length : 0,
      presets: Array.isArray(d.presets) ? d.presets.length : 0,
    };
    if (!n.history && !n.customExercises && !n.presets && !d.profile) { toast('Nothing to import in that file'); return; }
    UI.pendingImport = d;
    const full = !!d.history;
    showModal(`<h2>Import from ${esc(source)}</h2>
      <p>Found <b>${plural(n.history, 'workout')}</b>, <b>${plural(n.customExercises, 'custom move')}</b>, <b>${plural(n.presets, 'preset')}</b>${d.exportedAt ? `<br><span class="muted">exported ${esc(new Date(d.exportedAt).toLocaleString())}</span>` : ''}.</p>
      <p class="hint"><b>Merge</b> adds anything new and keeps what’s already here. ${full ? '<b>Replace</b> makes this browser match the file exactly.' : ''}</p>
      <div class="row-actions">
        <button class="btn sm" data-act="closeModal">Cancel</button>
        ${full ? '<button class="btn danger sm" data-act="doImport" data-mode="replace">Replace</button>' : ''}
        <button class="btn primary sm" data-act="doImport" data-mode="merge">Merge</button>
      </div>`);
  }

  function doImport(mode) {
    const d = UI.pendingImport;
    if (!d) return;
    const exs = (d.customExercises || []).map(normalizeExercise).filter(Boolean);
    const presets = (d.presets || []).filter((p) => p && Array.isArray(p.blocks)).map((p) => ({ ...p, id: p.id || uid() }));
    const history = (d.history || []).filter((s) => s && s.id && s.startedAt && Array.isArray(s.items));
    if (mode === 'replace') {
      const def = DEFAULT();
      S = {
        ...def,
        profile: { ...def.profile, ...d.profile }, settings: { ...def.settings, ...d.settings }, genOpts: { ...def.genOpts, ...d.genOpts },
        customExercises: exs, presets, history, disabled: Array.isArray(d.disabled) ? d.disabled : [],
        lastExport: S.lastExport,
      };
    } else {
      const byId = (arr, add) => { const m = new Map(arr.map((x) => [x.id, x])); for (const x of add) m.set(x.id, x); return [...m.values()]; };
      S.customExercises = byId(S.customExercises, exs);
      S.presets = byId(S.presets, presets);
      const have = new Set(S.history.map((s) => s.id));
      S.history = [...S.history, ...history.filter((s) => !have.has(s.id))].sort((a, b) => a.startedAt - b.startedAt);
      S.disabled = [...new Set([...S.disabled, ...(d.disabled || [])])];
    }
    UI.pendingImport = null;
    save();
    closeModal();
    render();
    toast(`Imported ✔ ${exs.length ? `${plural(exs.length, 'move')} · ` : ''}${history.length ? `${plural(history.length, 'workout')} · ` : ''}${presets.length ? plural(presets.length, 'preset') : ''}`.replace(/ · $/, ''));
  }

  async function restoreRepo() {
    try {
      const res = await fetch('data/backup.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      handleImport(await res.text(), 'data/backup.json');
    } catch (e) {
      toast('No data/backup.json found on this site yet');
    }
  }

  // ───────────────────────── actions ─────────────────────────
  const A = {
    go: (el) => go(el.dataset.r),
    opt(el) {
      const { k, v } = el.dataset;
      const o = S.genOpts;
      if (k === 'interval') { const [w, r] = v.split('/').map(Number); o.work = w; o.rest = r; }
      else if (k === 'minutes') o.minutes = Number(v);
      else o[k] = v;
      save();
      render();
    },
    generate() {
      const o = S.genOpts;
      S.draft = Gen.generate({ ...o, disabled: S.disabled, restReps: restFor(o.loc) }, lib(), S.history);
      save();
      render();
      const d = $('#draft');
      if (d) d.scrollIntoView({ block: 'start' });
    },
    swap(el) {
      const ok = Gen.swapItem(S.draft, +el.dataset.b, +el.dataset.i, lib(), S.history, S.disabled);
      if (!ok) toast('No other moves fit here');
      save(); render();
    },
    toggleGroup() {
      const w = S.draft;
      if (w.grouped) Gen.ungroup(w, exMap()); else Gen.groupByPosition(w, exMap());
      S.genOpts.group = w.grouped ? 'on' : 'off';
      save(); render();
    },
    removeItem(el) {
      const b = S.draft.blocks[+el.dataset.b];
      b.items.splice(+el.dataset.i, 1);
      if (b.kind === 'pos' && !b.items.length) S.draft.blocks.splice(+el.dataset.b, 1);
      save(); render();
    },
    addMove(el) {
      const bi = +el.dataset.b;
      const cands = Gen.candidatesFor(S.draft, bi, lib(), []).sort((a, b) => a.name.localeCompare(b.name));
      if (!cands.length) { toast('Every matching move is already in!'); return; }
      showModal(`<h2>Add a move</h2>
        <select id="add-ex" size="10" class="picker">${cands.map((e) => `<option value="${e.id}">${esc(e.name)} · ${esc(e.pos)}</option>`).join('')}</select>
        <div class="row-actions"><button class="btn sm" data-act="closeModal">Cancel</button><button class="btn primary sm" data-act="confirmAdd" data-b="${bi}">Add</button></div>`);
    },
    confirmAdd(el) {
      const id = $('#add-ex').value;
      if (!id) { toast('Pick a move first'); return; }
      Gen.addItem(S.draft, +el.dataset.b, ex(id));
      save(); closeModal(); render();
    },
    savePreset() {
      const name = prompt('Name this preset:', S.draft.name);
      if (!name) return;
      const existing = S.draft.presetId && S.presets.find((p) => p.id === S.draft.presetId);
      const id = existing && confirm(`Update “${existing.name}”? (Cancel saves a new copy.)`) ? existing.id : uid();
      const p = { ...clone(S.draft), id, name, savedAt: Date.now() };
      delete p.presetId; delete p.builtin;
      S.presets = [...S.presets.filter((x) => x.id !== id), p];
      S.draft.presetId = id;
      S.draft.name = name;
      save(); render();
      toast('Saved to Presets ⭐');
    },
    startDraft() {
      if (!S.draft.blocks.some((b) => b.items.length)) { toast('Add at least one move'); return; }
      startWorkout(S.draft);
    },
    startPreset(el) { const p = allPresets().find((x) => x.id === el.dataset.id); if (p) startWorkout(p); },
    editPreset(el) {
      const p = allPresets().find((x) => x.id === el.dataset.id);
      if (!p) return;
      S.draft = { ...clone(p), presetId: p.mine ? p.id : undefined };
      delete S.draft.mine;
      save(); go('gen');
      setTimeout(() => { const d = $('#draft'); if (d) d.scrollIntoView({ block: 'start' }); }, 50);
    },
    delPreset(el) {
      const p = S.presets.find((x) => x.id === el.dataset.id);
      if (p && confirm(`Delete preset “${p.name}”?`)) { S.presets = S.presets.filter((x) => x.id !== p.id); save(); render(); }
    },
    redo(el) {
      const s = S.history.find((x) => x.id === el.dataset.id);
      if (!s) return;
      const blocks = [];
      for (const it of s.items) {
        let b = blocks.find((x) => x.kind === it.block);
        if (!b) { b = { kind: it.block || 'main', items: [] }; blocks.push(b); }
        b.items.push({ exId: it.exId, block: b.kind, mode: it.mode, sets: it.sets.length, reps: it.reps, work: it.work, rest: it.mode === 'time' ? (s.format === 'timed' ? 15 : 20) : restFor(s.loc) });
      }
      const w = { id: uid(), name: s.name, loc: s.loc, focus: s.focus, format: s.format, minutes: s.minutes, blocks };
      startWorkout(s.grouped ? Gen.groupByPosition(w, exMap()) : w);
    },
    delSession(el) {
      if (!confirm('Delete this workout from your log? Its XP goes too.')) return;
      S.history = S.history.filter((x) => x.id !== el.dataset.id);
      save(); render();
    },
    toggleEx(el) {
      const id = el.dataset.id;
      S.disabled = S.disabled.includes(id) ? S.disabled.filter((x) => x !== id) : [...S.disabled, id];
      save(); renderLibList();
    },
    newEx() { UI.editingId = null; showModal(exerciseForm(null)); },
    editEx(el) { UI.editingId = el.dataset.id; showModal(exerciseForm(ex(el.dataset.id))); },
    delEx(el) {
      if (!confirm('Delete this move? Past workouts keep their history.')) return;
      S.customExercises = S.customExercises.filter((x) => x.id !== el.dataset.id);
      save(); closeModal(); render();
    },
    resetEx(el) {
      S.customExercises = S.customExercises.filter((x) => x.id !== el.dataset.id);
      save(); closeModal(); render(); toast('Back to the original ↺');
    },
    // workout
    toggleSet(el) {
      const [bi, ii, si] = [+el.dataset.b, +el.dataset.i, +el.dataset.s];
      const it = S.active.blocks[bi].items[ii];
      const l = it.log[si];
      l.done = !l.done;
      if (l.done && it.mode === 'reps') {
        if (l.reps === '') l.reps = String(parseInt(it.reps, 10) || '');
        if (l.weight === '' && WEIGHTED[ex(it.exId).equip]) {
          const prev = it.log.slice(0, si).reverse().find((x) => x.weight !== '');
          const lp = lastPerfMap()[it.exId];
          l.weight = prev ? prev.weight : lp && lp.weight != null ? String(lp.weight) : '';
        }
      }
      save(); render();
      if (l.done) {
        Sound.unlock();
        Sound.buzz(40);
        const more = it.log.some((x) => !x.done);
        if (it.mode === 'reps' && it.rest) Rest.start(it.rest, more ? ex(it.exId).name : 'next move');
      }
    },
    addSet(el) {
      const it = S.active.blocks[+el.dataset.b].items[+el.dataset.i];
      it.log.push({ done: false, reps: '', weight: '' });
      it.sets = it.log.length;
      save(); render();
    },
    playItem(el) { openPlayer(itemSegments(S.active, +el.dataset.b, +el.dataset.i)); },
    playAll() {
      const a = S.active;
      const segs = [];
      a.blocks.forEach((b, bi) => b.items.forEach((it, ii) => { if (it.mode === 'time') segs.push(...itemSegments(a, bi, ii)); }));
      openPlayer(segs);
    },
    playerPause(el) { const p = Timer.togglePause(); el.textContent = p ? '▶' : '⏸'; $('#player').classList.toggle('paused', p); },
    playerSkip() { Timer.skip(); },
    playerBack() { Timer.back(); },
    playerClose() { closePlayer(); },
    finish() { finishWorkout(); },
    discard() {
      if (!confirm('Discard this workout? Nothing will be saved.')) return;
      Timer.stop(); Rest.stop(); S.active = null; save(); Wake.off(); go('gen');
    },
    restAdd() { Rest.add(15); },
    restStop() { Rest.stop(); },
    // profile / data
    avatar() {
      const i = AVATARS.indexOf(S.profile.avatar);
      S.profile.avatar = AVATARS[(i + 1) % AVATARS.length];
      save(); render();
    },
    dustyGen() { S.genOpts.pick = 'fresh'; go('gen'); A.generate(); },
    export: exportData,
    share: shareData,
    copyData,
    importPrompt,
    importPaste() { const t = $('#import-text').value.trim(); if (!t) { toast('Paste some JSON first'); return; } handleImport(t, 'pasted JSON'); },
    doImport(el) { doImport(el.dataset.mode); },
    restoreRepo,
    resetAll() {
      if (!confirm('Erase ALL workouts, presets and custom moves from this browser? Export first if you want a copy.')) return;
      if (!confirm('Really erase everything? This can’t be undone.')) return;
      localStorage.removeItem(KEY); S = DEFAULT(); save(); go('gen'); toast('Fresh start 🌱');
    },
    closeModal() { closeModal(); },
  };

  // ───────────────────────── events ─────────────────────────
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.id === 'modal') closeModal();
      return;
    }
    const fn = A[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    const d = t.dataset;
    if (d.log && S.active) {
      S.active.blocks[+d.b].items[+d.i].log[+d.s][d.log] = t.value;
      save();
    } else if (d.wf && S.draft) { S.draft[d.wf] = t.value; save(); }
    else if (d.ui === 'q') { UI.q = t.value; renderLibList(); }
    else if (d.prof) { S.profile[d.prof] = t.value; save(); }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    const d = t.dataset;
    if (d.it && S.draft) {
      const it = S.draft.blocks[+d.b].items[+d.i];
      if (d.it === 'reps') it.reps = t.value.trim() || it.reps;
      else { const n = parseInt(t.value, 10); if (n > 0) it[d.it] = Math.min(d.it === 'sets' ? 10 : 600, n); }
      save(); render();
    } else if (d.set) {
      S.settings[d.set] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Math.max(0, parseInt(t.value, 10) || 0) : t.value;
      save();
    } else if (d.ui === 'cat' || d.ui === 'loc') {
      UI[d.ui] = t.value; renderLibList();
    } else if (t.id === 'f-cat') {
      $('#f-pattern').innerHTML = PATTERNS[t.value].map((p) => `<option value="${p}">${p}</option>`).join('');
    } else if (t.id === 'import-file' && t.files[0]) {
      const f = t.files[0];
      f.text().then((txt) => handleImport(txt, f.name));
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'exform') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const name = String(f.get('name') || '').trim();
    if (!name) return;
    const loc = f.get('loc') === 'both' ? ['home', 'gym'] : [f.get('loc')];
    const obj = {
      id: UI.editingId || `${slug(name)}-${uid().slice(0, 4)}`,
      name, cat: f.get('cat'), pattern: f.get('pattern'), pos: f.get('pos'), equip: f.get('equip'), loc,
      type: f.get('type'), uni: !!f.get('uni'), cue: String(f.get('cue') || '').trim() || undefined,
      reps: String(f.get('reps') || '').trim() || undefined,
      secs: parseInt(f.get('secs'), 10) || undefined,
    };
    S.customExercises = [...S.customExercises.filter((x) => x.id !== obj.id), obj];
    save(); closeModal(); render();
    toast(UI.editingId ? 'Move updated ✏️' : 'Move added. It can show up in workouts now ✨');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
    if (!$('#player').hidden && (e.key === ' ' || e.key === 'Spacebar')) { e.preventDefault(); A.playerPause($('[data-act="playerPause"]')); }
  });

  // ───────────────────────── boot ─────────────────────────
  if (S.active) UI.route = 'workout';
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
