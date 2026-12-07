/* Rep Quest — character stats, XP, levels and badges. */
(function () {
  const DAY = 864e5;

  const xpForLevel = (n) => 50 * (n - 1) * n; // L1: 0, L2: 100, L3: 300, L4: 600 …

  function levelFromXp(xp) {
    let level = 1;
    while (xp >= xpForLevel(level + 1)) level++;
    const cur = xpForLevel(level);
    const next = xpForLevel(level + 1);
    return { level, into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur) };
  }

  function statLevel(points, k) {
    const level = Math.floor(Math.sqrt(points / k)) + 1;
    const cur = k * (level - 1) ** 2;
    const next = k * level ** 2;
    return { level, pct: (points - cur) / (next - cur), points };
  }

  function dayKey(t) {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function weekStart(t) {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
    return d.getTime();
  }
  const prevWeek = (w) => weekStart(w - 3 * DAY);

  function sessionMinutes(s) {
    return Math.min(180, Math.max(1, Math.round(((s.endedAt || s.startedAt) - s.startedAt) / 60000)));
  }

  function sessionXp(doneSets, minutes) {
    return doneSets * 10 + (doneSets ? 40 : 0) + (minutes >= 45 ? 20 : 0);
  }

  function computeProfile(history) {
    let xp = 0, upper = 0, lower = 0, core = 0, minutes = 0, home = 0, gym = 0, early = 0, late = 0, hour = 0;
    const days = new Set();
    const unique = new Set();
    const dayXp = {};
    const weeks = new Set();
    for (const s of history) {
      xp += s.xp || 0;
      const m = sessionMinutes(s);
      minutes += m;
      const dk = dayKey(s.startedAt);
      days.add(dk);
      dayXp[dk] = (dayXp[dk] || 0) + (s.xp || 0);
      weeks.add(weekStart(s.startedAt));
      if (s.loc === 'gym') gym++; else home++;
      const h = new Date(s.startedAt).getHours();
      if (h < 8) early++;
      if (h >= 21) late++;
      if (m >= 55 || s.minutes >= 60) hour++;
      for (const it of s.items || []) {
        const n = (it.sets || []).filter((x) => x.done).length;
        if (!n) continue;
        unique.add(it.exId);
        if (it.cat === 'upper') upper += n;
        else if (it.cat === 'lower') lower += n;
        else if (it.cat === 'abs') core += n;
      }
    }

    // Week streak: consecutive weeks with at least one workout (this week can still be "in progress").
    let streak = 0;
    let w = weekStart(Date.now());
    if (!weeks.has(w)) w = prevWeek(w);
    while (weeks.has(w)) { streak++; w = prevWeek(w); }
    let bestStreak = 0;
    for (const wk of weeks) {
      if (weeks.has(prevWeek(wk))) continue; // not the start of a run
      let n = 0, x = wk;
      while (weeks.has(x)) { n++; x = weekStart(x + 10 * DAY); }
      bestStreak = Math.max(bestStreak, n);
    }

    const stats = {
      str: statLevel(upper, 4),
      pow: statLevel(lower, 4),
      core: statLevel(core, 3),
      sta: statLevel(minutes, 15),
      dis: statLevel(days.size, 1.5),
      cur: { level: Math.floor(unique.size / 5) + 1, pct: (unique.size % 5) / 5, points: unique.size },
    };
    return {
      xp, lvl: levelFromXp(xp), stats, streak, bestStreak, dayXp,
      totals: { workouts: history.length, minutes, sets: upper + lower + core, unique: unique.size, days: days.size, home, gym, core },
      flags: { early, late, hour },
    };
  }

  const STAT_INFO = {
    str: { icon: '💪', abbr: 'STR', name: 'Strength', desc: ['upper-body set', 'upper-body sets'], color: 'var(--pink)', title: 'Dumbbell Duelist' },
    pow: { icon: '🦵', abbr: 'POW', name: 'Power', desc: ['leg & glute set', 'leg & glute sets'], color: 'var(--peach)', title: 'Glute Guardian' },
    core: { icon: '🔥', abbr: 'CORE', name: 'Core', desc: ['ab set', 'ab sets'], color: 'var(--sun)', title: 'Plank Paladin' },
    sta: { icon: '🫀', abbr: 'STA', name: 'Stamina', desc: ['minute trained', 'minutes trained'], color: 'var(--mint)', title: 'Endurance Ranger' },
    dis: { icon: '📅', abbr: 'DIS', name: 'Discipline', desc: ['day showed up', 'days showed up'], color: 'var(--sky)', title: 'Habit Knight' },
    cur: { icon: '✨', abbr: 'CUR', name: 'Curiosity', desc: ['different move tried', 'different moves tried'], color: 'var(--accent)', title: 'Move Explorer' },
  };

  function title(p) {
    if (!p.totals.workouts) return 'Fresh Recruit';
    const top = Object.entries(p.stats).sort((a, b) => b[1].level - a[1].level || b[1].pct - a[1].pct)[0][0];
    const L = p.lvl.level;
    const rank = L >= 20 ? 'Legendary' : L >= 10 ? 'Veteran' : L >= 5 ? 'Adept' : 'Novice';
    return `${rank} ${STAT_INFO[top].title}`;
  }

  const BADGES = [
    { id: 'first', icon: '🌱', name: 'First Rep', desc: 'Finish a workout', test: (p) => p.totals.workouts >= 1 },
    { id: 'five', icon: '🖐️', name: 'High Five', desc: '5 workouts', test: (p) => p.totals.workouts >= 5 },
    { id: 'twentyfive', icon: '🏅', name: 'Regular', desc: '25 workouts', test: (p) => p.totals.workouts >= 25 },
    { id: 'hundred', icon: '👑', name: 'Centurion', desc: '100 workouts', test: (p) => p.totals.workouts >= 100 },
    { id: 'streak3', icon: '🔥', name: 'On Fire', desc: '3-week streak', test: (p) => p.bestStreak >= 3 },
    { id: 'streak8', icon: '☄️', name: 'Unstoppable', desc: '8-week streak', test: (p) => p.bestStreak >= 8 },
    { id: 'hour', icon: '⏳', name: 'Hour of Power', desc: 'A 60-min workout', test: (p) => p.flags.hour >= 1 },
    { id: 'early', icon: '🌅', name: 'Early Bird', desc: 'Train before 8am', test: (p) => p.flags.early >= 1 },
    { id: 'late', icon: '🦉', name: 'Night Owl', desc: 'Train after 9pm', test: (p) => p.flags.late >= 1 },
    { id: 'home10', icon: '🏠', name: 'Home Hero', desc: '10 home workouts', test: (p) => p.totals.home >= 10 },
    { id: 'gym10', icon: '🏋️', name: 'Gym Rat', desc: '10 gym workouts', test: (p) => p.totals.gym >= 10 },
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: 'Try 25 moves', test: (p) => p.totals.unique >= 25 },
    { id: 'core100', icon: '🍩', name: 'Iron Core', desc: '100 ab sets', test: (p) => p.totals.core >= 100 },
    { id: 'backup', icon: '💾', name: 'Backup Buddy', desc: 'Export your data', test: (p, st) => !!(st && st.lastExport) },
  ];

  globalThis.Stats = { computeProfile, levelFromXp, sessionXp, sessionMinutes, title, dayKey, weekStart, STAT_INFO, BADGES };
})();
