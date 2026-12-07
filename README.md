This was made mostly with Claude - I just wanted a free / more personalized workout tool to use.

# Rep Quest ✦

A workout generator and tracker for **home (dumbbells)** and **the gym (machines)**. It's one static web page with no build step, no accounts and no server. It works on your phone and laptop, and keeps working offline once loaded.

## What it does

- **Generate**: pick Home/Gym, Upper/Lower/Full/Core, 20/40/60 min, and Sets & reps or ⏱ Intervals (30/30, 40/20, 45/15, 50/10).
  - Every workout gets an **ab/core block**.
  - **60 min** adds a warm-up and cool-down automatically (gym warm-ups start with 5 min of cardio). You can also force it on or off.
  - **🎲 Surprise me** gives a random mix balanced across movement patterns (push/pull/shoulders/arms, squat/hinge/glute/lunge…).
  - **🕸️ Dusty moves** favours exercises you haven't done in a while, or have never done.
  - Home workouts are ordered by body position (standing → tabletop → side → laying), so you aren't up and down off the floor. Gym workouts put big compound moves first.
  - **🧍 Group by position** (optional; set it under *Order* or tap the button on a generated workout or preset) splits the workout into Standing → Tabletop → Side → Laying sections, with the ab moves folded into each one. You get down on the floor once instead of bouncing between positions. Swapping or adding a move inside a section only offers moves from that position.
  - Tweak sets/reps, 🔄 swap a move for a similar one, remove or add moves, then **⭐ Save preset**.
- **Track**: log reps and weight per set. Last time's weight is pre-filled, and a rest timer starts when you check off a set. Timed moves get a full-screen interval timer with beeps, vibration, left/right side switching, and the screen kept awake.
- **Me**: a character sheet with level, XP, six stats (STR, POW, CORE, STA, DIS, CUR), class titles, badges, an activity heatmap and a "dusty moves" list.
- **Moves**: the library, grouped by type and position. Add your own moves, edit cues, or hide a move from the generator.

## Running it

**On your laptop:** open `index.html` in a browser. To get the offline/installable bits as well, serve it:

```bash
python3 -m http.server 8000
```

then visit <http://localhost:8000>.

**On your phone (GitHub Pages):**

1. Push this folder to a GitHub repo.
2. Repo → **Settings → Pages → Deploy from a branch → `main` / root**.
3. Open `https://<you>.github.io/<repo>/` on your phone → Share → **Add to Home Screen**. It then opens like an app.

> Data is saved **per browser**. Your phone and laptop each keep their own copy, so use Export/Import (below) to move data between them.

## Backups (do this every week or so)

Your data lives in the browser's `localStorage`. Clearing site data, or iOS evicting it, would lose it, so:

1. **Me → 💾 Your data → ⬇ Export backup.** This downloads `backup.json`. On a phone, **📤 Share** can AirDrop it or save it to Files.
2. Save it into this repo as **`data/backup.json`**, then commit and push:

```bash
git add data/backup.json && git commit -m "Backup workouts" && git push
```

3. **To restore** (new phone, cleared browser, etc.): **Me → ☁️ Load repo backup**. It fetches `data/backup.json` from the deployed site. You can also use **⬆ Import** with any backup file.

Import asks whether to **Merge** (add anything new and keep what's here; good for syncing phone ↔ laptop) or **Replace** (make this browser match the file exactly).

The app nudges you on the Generate page if it's been more than 7 days since your last export.

> ⚠️ A GitHub Pages site is public, so anyone with the URL can read `data/backup.json`. It only holds workout logs, but use a private repo if that bothers you. GitHub Pages on a private repo needs a paid plan; you can still keep backups there and use ⬆ Import.

## Adding more workouts

There are three ways:

1. **In the app:** Moves → **+ Add move**. The move goes into your data, so it's included in exports.
2. **Move packs:** Import any JSON file with `customExercises` and/or `presets` (see [`data/sample-pack.json`](data/sample-pack.json)). Packs always merge.
3. **Built-in library:** edit [`js/exercises.js`](js/exercises.js). Each group is `[id, name, pattern, { extras }]`.

### Exercise format

```json
{
  "id": "banded-side-walk",
  "name": "Banded side walk",
  "cat": "lower",                 // upper | lower | abs | warmup | cooldown
  "pattern": "glute",             // see PATTERNS in js/exercises.js
  "pos": "standing",              // standing | seated | hanging | tabletop | side | laying
  "equip": "bodyweight",          // dumbbell | bodyweight | machine | cable | barbell | bench | cardio
  "loc": ["home", "gym"],
  "type": "reps",                 // reps | hold (timed, e.g. plank)
  "reps": "12 /side",             // optional default rep target
  "secs": 30,                     // optional default hold time
  "uni": false,                   // true = one side at a time (timer does left + right)
  "cue": "Band above the knees, stay low."
}
```

Patterns: upper `push pull shoulders biceps triceps`. Lower `squat hinge glute lunge hamstring quad calves inner`. Abs `upper lower oblique stability back`.

### Preset format

A preset is a saved workout: `{ id, name, loc, focus, minutes, format, work, rest, blocks: [{ kind, items: [...] }] }`, where `kind` is `warmup | main | core | cooldown`. Each item is either `{ exId, mode: "reps", sets, reps, rest }` or `{ exId, mode: "time", sets, work, rest }`. The easiest way to make one is to generate a workout, tweak it, save it, and export.

## Files

| | |
|---|---|
| `index.html` | page shell |
| `css/style.css` | styles (light + dark mode) |
| `js/exercises.js` | built-in moves, movement patterns, built-in presets |
| `js/generator.js` | workout generation and time estimates (no DOM) |
| `js/stats.js` | XP, levels, stats, badges |
| `js/app.js` | UI, tracker, timer, import/export |
| `sw.js`, `manifest.webmanifest` | offline support and "Add to Home Screen" |
| `data/` | your `backup.json` lives here, plus a sample move pack |

## XP & stats

- **XP:** 10 per completed set, +40 for finishing a workout, +20 if it ran 45 min or more. Level *n* needs `50·n·(n−1)` XP in total.
- **STR** counts upper-body sets, **POW** leg & glute sets, **CORE** ab sets, **STA** minutes trained, **DIS** days you showed up, and **CUR** different moves tried. Each levels up on a square-root curve, so early levels come fast.
- **Week streak:** consecutive weeks with at least one workout.
