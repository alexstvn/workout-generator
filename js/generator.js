/* Rep Quest — workout generator (pure logic, no DOM). */
(function () {
  const DAY = 864e5;
  const POS_ORDER = { standing: 0, hanging: 1, seated: 2, tabletop: 3, side: 4, laying: 5 };
  const COMPOUND = { squat: 0, hinge: 0, push: 0, pull: 0, lunge: 1 };
  const HEAVY = { machine: 1, cable: 1, barbell: 1 };
  const BLOCK_TITLES = { warmup: 'Warm-up', main: 'Main', core: 'Core', cooldown: 'Cool-down' };
  const BLOCK_ORDER = ['warmup', 'main', 'core', 'cooldown'];
  const POS_TITLES = { standing: '🧍 Standing', hanging: '🙆 Hanging', seated: '🪑 Seated', tabletop: '🐾 Tabletop', side: '↔️ Side-lying', laying: '🛌 Laying down' };
  const blockTitle = (b) => (b.kind === 'pos' ? POS_TITLES[b.pos] || b.pos : BLOCK_TITLES[b.kind] || b.kind);
  const FOCUS_LABEL = { upper: 'Upper', lower: 'Lower', full: 'Full Body', abs: 'Core' };

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const index = (lib) => Object.fromEntries(lib.map((e) => [e.id, e]));

  function lastDoneMap(history) {
    const m = {};
    for (const s of history || []) {
      const t = s.endedAt || s.startedAt;
      for (const it of s.items || []) {
        if ((it.sets || []).some((x) => x.done) && (!m[it.exId] || t > m[it.exId])) m[it.exId] = t;
      }
    }
    return m;
  }

  function daysSince(t, now = Date.now()) {
    return t == null ? null : Math.floor((now - t) / DAY);
  }

  function defaultReps(ex, loc) {
    if (ex.reps) return ex.reps;
    if (loc === 'gym') return ex.cat === 'abs' ? '12' : '10–12';
    return ex.cat === 'upper' ? '12' : '15';
  }

  // ctx: { format: 'reps'|'timed', loc, work, rest, restReps, rounds }
  function makeItem(ex, ctx, block) {
    const base = { exId: ex.id, block };
    if (block === 'warmup' || block === 'cooldown') {
      return { ...base, mode: 'time', sets: 1, work: ex.secs || 40, rest: block === 'warmup' ? 10 : 5 };
    }
    if (ctx.format === 'timed') {
      return { ...base, mode: 'time', sets: ctx.rounds || 3, work: ctx.work || 45, rest: ctx.rest ?? 15 };
    }
    if (ex.type === 'hold') {
      return { ...base, mode: 'time', sets: 3, work: ex.secs || 30, rest: ctx.loc === 'gym' ? 45 : 20 };
    }
    return {
      ...base, mode: 'reps', sets: ctx.sets || 3, reps: defaultReps(ex, ctx.loc),
      rest: ctx.restReps ?? (ctx.loc === 'gym' ? 75 : 45),
    };
  }

  // Rough seconds an item takes, including rest and moving between exercises.
  function estimateItem(it, ex) {
    const sides = ex && ex.uni ? 2 : 1;
    const sw = sides > 1 ? 5 : 0;
    if (it.mode === 'time') return it.sets * (it.work * sides + sw + it.rest);
    const n = parseInt(it.reps, 10) || 12;
    const per = Math.max(20, n * 2.5) * sides + sw;
    return it.sets * per + Math.max(0, it.sets - 1) * it.rest + 30;
  }

  function estimateWorkout(w, exMap) {
    let t = 0;
    for (const b of w.blocks) for (const it of b.items) t += estimateItem(it, exMap[it.exId]);
    return t;
  }

  function weightedPick(arr, wf, rng) {
    const ws = arr.map(wf);
    const sum = ws.reduce((a, b) => a + b, 0);
    let r = rng() * sum;
    for (let i = 0; i < arr.length; i++) {
      r -= ws[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }

  // How likely an exercise is to be picked.
  function scorer(opts, last, now) {
    return (ex) => {
      const d = daysSince(last[ex.id], now);
      let w;
      if (opts.pick === 'fresh') w = d == null ? 400 : Math.pow(Math.min(d, 60), 1.5) + 1;
      else w = d != null && d < 2 ? 0.4 : 1;
      if (opts.loc === 'gym' && HEAVY[ex.equip]) w *= 1.6;
      if (opts.focusBias && ex.for === opts.focusBias) w *= 3;
      return w;
    };
  }

  // Fill a block up to `target` seconds, rotating through movement patterns.
  function fill(cands, target, ctx, block, score, rng, usedIds) {
    const W = globalThis.PATTERN_WEIGHTS || {};
    const items = [];
    const counts = {};
    let t = 0;
    let fails = 0;
    while (fails < 8 && target - t >= 60) {
      const avail = cands.filter((e) => !usedIds.has(e.id));
      if (!avail.length) break;
      const pats = [...new Set(avail.map((e) => e.cat + ':' + e.pattern))];
      let best = null;
      let bestScore = Infinity;
      for (const p of pats) {
        const s = (counts[p] || 0) / (W[p] || 0.5) + rng() * 0.35;
        if (s < bestScore) { bestScore = s; best = p; }
      }
      const ex = weightedPick(avail.filter((e) => e.cat + ':' + e.pattern === best), score, rng);
      usedIds.add(ex.id);
      const it = makeItem(ex, ctx, block);
      const est = estimateItem(it, ex);
      if (t + est > target + 45) { fails++; continue; }
      items.push(it);
      t += est;
      counts[best] = (counts[best] || 0) + 1;
    }
    return { items, secs: t };
  }

  // Home: group by body position so you aren't up and down off the floor.
  // Gym: big compound moves first.
  function orderItems(items, exMap, loc) {
    const key = (it) => {
      const e = exMap[it.exId] || {};
      return loc === 'home' ? (POS_ORDER[e.pos] ?? 9) : (COMPOUND[e.pattern] ?? 2);
    };
    return items.map((it, i) => ({ it, i }))
      .sort((a, b) => key(a.it) - key(b.it) || a.i - b.i)
      .map((o) => o.it);
  }

  function autoName(o) {
    return `${o.loc === 'home' ? 'Home' : 'Gym'} ${FOCUS_LABEL[o.focus] || ''} · ${o.minutes} min${o.format === 'timed' ? ' · Intervals' : ''}`;
  }

  function ctxOf(w) {
    return { format: w.format, loc: w.loc, work: w.work, rest: w.rest, restReps: w.restReps, rounds: 3, sets: w.minutes <= 20 ? 2 : 3 };
  }

  /**
   * opts: { loc, focus: upper|lower|full|abs, minutes, format: reps|timed, work, rest,
   *         pick: random|fresh, warm: auto|on|off, restReps, disabled: [ids] }
   */
  function generate(opts, lib, history, rng = Math.random) {
    const now = Date.now();
    const last = lastDoneMap(history);
    const exMap = index(lib);
    const disabled = new Set(opts.disabled || []);
    const pool = lib.filter((e) => (e.loc || []).includes(opts.loc) && !disabled.has(e.id));
    const total = opts.minutes * 60;
    const warm = opts.warm === 'on' || (opts.warm !== 'off' && opts.minutes >= 60);
    const ctx = { format: opts.format, loc: opts.loc, work: opts.work, rest: opts.rest, restReps: opts.restReps, rounds: 3, sets: opts.minutes <= 20 ? 2 : 3 };
    const focusBias = opts.focus === 'upper' || opts.focus === 'lower' ? opts.focus : null;
    const score = scorer({ ...opts, focusBias }, last, now);
    const used = new Set();
    const blocks = {};

    let warmSecs = 0;
    let coolSecs = 0;
    if (warm) {
      const warmPool = pool.filter((e) => e.cat === 'warmup');
      const items = [];
      if (opts.loc === 'gym') {
        const cardio = warmPool.filter((e) => e.pattern === 'cardio-machine');
        if (cardio.length) {
          const c = weightedPick(cardio, () => 1, rng);
          used.add(c.id);
          const it = makeItem(c, ctx, 'warmup');
          items.push(it);
          warmSecs += estimateItem(it, c);
        }
      }
      const target = (opts.minutes >= 60 ? (opts.loc === 'gym' ? 460 : 400) : 240) - warmSecs;
      const r = fill(warmPool.filter((e) => e.pattern !== 'cardio-machine'), target, ctx, 'warmup', () => 1, rng, used);
      items.push(...r.items);
      warmSecs += r.secs;
      blocks.warmup = items;

      const coolScore = (e) => (focusBias && e.for === focusBias ? 3 : e.for ? 0.6 : 1);
      const c = fill(pool.filter((e) => e.cat === 'cooldown'), opts.minutes >= 60 ? 240 : 150, ctx, 'cooldown', coolScore, rng, used);
      blocks.cooldown = c.items;
      coolSecs = c.secs;
    }

    const remaining = Math.max(240, total - warmSecs - coolSecs);
    const coreTarget = opts.focus === 'abs' ? remaining : Math.round(remaining * 0.28);
    let mainTarget = remaining - coreTarget;
    let leftover = 0;
    if (opts.focus !== 'abs') {
      const cats = opts.focus === 'full' ? ['upper', 'lower'] : [opts.focus];
      const r = fill(pool.filter((e) => cats.includes(e.cat)), mainTarget, ctx, 'main', score, rng, used);
      blocks.main = orderItems(r.items, exMap, opts.loc);
      leftover = Math.max(0, mainTarget - r.secs);
    }
    const core = fill(pool.filter((e) => e.cat === 'abs'), coreTarget + leftover, ctx, 'core', score, rng, used);
    blocks.core = orderItems(core.items, exMap, opts.loc);

    const w = {
      id: uid(),
      name: autoName(opts),
      loc: opts.loc, focus: opts.focus, minutes: opts.minutes, format: opts.format,
      work: opts.work, rest: opts.rest, restReps: opts.restReps, pick: opts.pick,
      createdAt: now,
      blocks: BLOCK_ORDER.filter((k) => blocks[k] && blocks[k].length).map((k) => ({ kind: k, items: blocks[k] })),
    };
    return opts.group === 'on' ? groupByPosition(w, exMap) : w;
  }

  /**
   * Re-arrange main + core moves into one block per body position (standing → … → laying),
   * so you finish everything in one position before getting up / down. Main moves come first
   * in each position, then its ab moves. Warm-up stays first, cool-down last.
   */
  function groupByPosition(w, exMap) {
    if (w.grouped) return w;
    const work = w.blocks.filter((b) => b.kind === 'main' || b.kind === 'core');
    const main = work.filter((b) => b.kind === 'main').flatMap((b) => b.items);
    const core = work.filter((b) => b.kind === 'core').flatMap((b) => b.items);
    const groups = {};
    for (const it of [...main, ...core]) {
      const pos = (exMap[it.exId] || {}).pos || 'standing';
      (groups[pos] ||= []).push(it);
    }
    const posBlocks = Object.keys(groups)
      .sort((a, b) => (POS_ORDER[a] ?? 9) - (POS_ORDER[b] ?? 9))
      .map((pos) => ({ kind: 'pos', pos, items: groups[pos] }));
    const warm = w.blocks.filter((b) => b.kind === 'warmup');
    const cool = w.blocks.filter((b) => b.kind === 'cooldown');
    w.blocks = [...warm, ...posBlocks, ...cool];
    w.grouped = true;
    return w;
  }

  /** Undo groupByPosition: back to Main + Core blocks. */
  function ungroup(w, exMap) {
    if (!w.grouped) return w;
    const items = w.blocks.filter((b) => b.kind === 'pos').flatMap((b) => b.items);
    const main = orderItems(items.filter((it) => it.block !== 'core'), exMap, w.loc);
    const core = orderItems(items.filter((it) => it.block === 'core'), exMap, w.loc);
    const warm = w.blocks.filter((b) => b.kind === 'warmup');
    const cool = w.blocks.filter((b) => b.kind === 'cooldown');
    w.blocks = [...warm,
      ...(main.length ? [{ kind: 'main', items: main }] : []),
      ...(core.length ? [{ kind: 'core', items: core }] : []),
      ...cool];
    w.grouped = false;
    return w;
  }

  function blockCats(kind, focus) {
    if (kind === 'warmup' || kind === 'cooldown') return [kind];
    if (kind === 'core') return ['abs'];
    if (kind === 'pos') return [...blockCats('main', focus), 'abs'];
    if (focus === 'full') return ['upper', 'lower'];
    if (focus === 'abs') return ['abs'];
    return [focus];
  }

  /** Candidate exercises for a block of workout w (not already in w). */
  function candidatesFor(w, bi, lib, disabledIds) {
    const b = w.blocks[bi];
    const inUse = new Set(w.blocks.flatMap((x) => x.items.map((i) => i.exId)));
    const disabled = new Set(disabledIds || []);
    const cats = blockCats(b.kind, w.focus);
    return lib.filter((e) => (e.loc || []).includes(w.loc) && cats.includes(e.cat) && !inUse.has(e.id) && !disabled.has(e.id)
      && (b.kind !== 'pos' || e.pos === b.pos));
  }

  function swapItem(w, bi, ii, lib, history, disabledIds, rng = Math.random) {
    const exMap = index(lib);
    const it = w.blocks[bi].items[ii];
    const cur = exMap[it.exId];
    const pool = candidatesFor(w, bi, lib, disabledIds);
    let cands = cur ? pool.filter((e) => e.cat === cur.cat && e.pattern === cur.pattern) : [];
    if (!cands.length && cur) cands = pool.filter((e) => e.cat === cur.cat);
    if (!cands.length) cands = pool;
    if (!cands.length) return false;
    const ex = weightedPick(cands, scorer({ pick: w.pick, loc: w.loc }, lastDoneMap(history), Date.now()), rng);
    const ni = makeItem(ex, ctxOf(w), it.block);
    if (ni.mode === it.mode) { ni.sets = it.sets; ni.rest = it.rest; if (it.mode === 'time' && w.format === 'timed') ni.work = it.work; }
    w.blocks[bi].items[ii] = ni;
    return true;
  }

  function addItem(w, bi, ex) {
    const b = w.blocks[bi];
    const kind = b.kind === 'pos' ? (ex.cat === 'abs' ? 'core' : 'main') : b.kind;
    b.items.push(makeItem(ex, ctxOf(w), kind));
  }

  /** Build a full workout from a preset template ({blocks: {main: [ids], ...}}). */
  function fromTemplate(t, lib, extra = {}) {
    const exMap = index(lib);
    const w = {
      id: t.id, name: t.name, loc: t.loc, focus: t.focus, minutes: t.minutes, format: t.format || 'reps',
      work: t.work || 45, rest: t.rest ?? 15, restReps: extra.restReps, pick: 'random', builtin: true,
    };
    w.blocks = BLOCK_ORDER.filter((k) => t.blocks[k]).map((k) => ({
      kind: k,
      items: t.blocks[k].filter((id) => exMap[id]).map((id) => makeItem(exMap[id], ctxOf(w), k)),
    }));
    return w;
  }

  const Gen = {
    generate, swapItem, addItem, fromTemplate, candidatesFor, estimateItem, estimateWorkout,
    lastDoneMap, daysSince, makeItem, uid, index, BLOCK_TITLES, FOCUS_LABEL, POS_TITLES, blockTitle, groupByPosition, ungroup,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Gen;
  globalThis.Gen = Gen;
})();
