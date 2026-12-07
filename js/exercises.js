/* Rep Quest — built-in exercise library + presets.
 *
 * Want to add moves permanently? Add a row to a group below (or use the app:
 * Moves → "+ Add move", then Export, and commit the backup).
 *
 * Exercise fields
 *   id       unique, kebab-case
 *   name     display name
 *   cat      upper | lower | abs | warmup | cooldown
 *   pattern  used to balance a workout (see PATTERNS below)
 *   pos      standing | seated | hanging | tabletop | side | laying   (home workouts are ordered by this)
 *   equip    dumbbell | bodyweight | machine | cable | barbell | cardio | bench
 *   loc      ['home','gym'] — where it can be generated
 *   type     'reps' (count reps) or 'hold' (timed, e.g. plank)
 *   reps     default rep target (optional, e.g. '20' or '10 /side')
 *   secs     default seconds for holds / warm-ups / stretches
 *   uni      true = done one side at a time (timer runs left + right)
 *   for      cooldown only: 'upper' | 'lower' — preferred on that focus day
 *   cue      short form tip
 */
(function () {
  const BOTH = ['home', 'gym'];
  const GYM = ['gym'];

  function group(cat, pos, equip, loc, rows) {
    return rows.map(([id, name, pattern, extra]) =>
      Object.assign({ id, name, cat, pattern, pos, equip, loc, type: 'reps' }, extra || {}));
  }

  const EXERCISES = [
    // ───────────── UPPER · laying ─────────────
    ...group('upper', 'laying', 'dumbbell', BOTH, [
      ['chest-press', 'Chest press (floor)', 'push', { cue: 'Elbows ~45° from your body, press straight up over your chest.' }],
      ['narrow-chest-press', 'Narrow chest press', 'triceps', { cue: 'Dumbbells touching, elbows tucked close.' }],
      ['skull-crushers', 'Skull crushers', 'triceps', { cue: 'Upper arms stay still; lower the weights beside your head.' }],
      ['floor-fly', 'Chest fly (floor)', 'push', { cue: 'Soft elbows, open wide until your arms tap the floor.' }],
      ['db-pullover', 'Dumbbell pullover', 'pull', { cue: 'One dumbbell, both hands; arc it back over your head and return.' }],
    ]),
    // ───────────── UPPER · tabletop ─────────────
    ...group('upper', 'tabletop', 'dumbbell', BOTH, [
      ['tabletop-row', 'Tabletop single-arm row', 'pull', { uni: true, cue: 'Hands & knees, row the dumbbell toward your hip.' }],
      ['tabletop-kickback', 'Tabletop tricep kickback', 'triceps', { uni: true, cue: 'Elbow pinned by your ribs, extend the arm back.' }],
      ['knee-pushups', 'Knee push-ups', 'push', { equip: 'bodyweight', cue: 'Straight line from knees to head; chest to the floor.' }],
      ['shoulder-taps', 'Shoulder taps', 'shoulders', { equip: 'bodyweight', reps: '20', cue: 'From plank (or knees), tap opposite shoulder, hips steady.' }],
      ['renegade-row', 'Renegade row', 'pull', { uni: true, cue: 'High plank on dumbbells, row one side at a time, no hip twist.' }],
    ]),
    // ───────────── UPPER · standing ─────────────
    ...group('upper', 'standing', 'dumbbell', BOTH, [
      ['tricep-kickbacks', 'Tricep kickbacks', 'triceps', { cue: 'Hinge forward, elbows high and still, extend back.' }],
      ['bent-over-rows', 'Bent-over dumbbell rows', 'pull', { cue: 'Flat back, pull elbows past your ribs.' }],
      ['around-the-worlds', 'Around the worlds', 'shoulders', { cue: 'Light weights, straight arms: hips → overhead → hips.' }],
      ['bicep-curls', 'Bicep curls', 'biceps', { cue: 'Elbows glued to your sides, slow on the way down.' }],
      ['hammer-curls', 'Hammer curls', 'biceps', { cue: 'Palms facing each other the whole time.' }],
      ['serve-platter-front', 'Serve the platter (front)', 'shoulders', { cue: 'Palms up, elbows bent; push forward and pull back.' }],
      ['serve-platter-wide', 'Serve the platter (wide)', 'shoulders', { cue: 'Palms up; open arms out wide and bring them back in.' }],
      ['overhead-press', 'Overhead press', 'shoulders', { cue: 'Ribs down, press straight overhead.' }],
      ['lateral-raises', 'Lateral raises', 'shoulders', { cue: 'Lead with your elbows, stop at shoulder height.' }],
      ['front-raises', 'Front raises', 'shoulders'],
      ['reverse-fly', 'Bent-over reverse fly', 'pull', { cue: 'Hinge, soft elbows, squeeze shoulder blades together.' }],
      ['overhead-tricep-ext', 'Overhead tricep extension', 'triceps', { cue: 'One dumbbell, both hands, elbows pointing forward.' }],
      ['arnold-press', 'Arnold press', 'shoulders', { cue: 'Start palms facing you, rotate out as you press.' }],
      ['zottman-curls', 'Zottman curls', 'biceps', { cue: 'Curl palms up, rotate at the top, lower palms down.' }],
      ['upright-row', 'Upright row', 'shoulders', { cue: 'Pull to chest height, elbows lead.' }],
    ]),
    // ───────────── UPPER · gym ─────────────
    ...group('upper', 'seated', 'machine', GYM, [
      ['machine-chest-press', 'Machine chest press', 'push'],
      ['pec-deck', 'Pec deck fly', 'push'],
      ['lat-pulldown', 'Lat pulldown', 'pull', { cue: 'Pull the bar to your upper chest, elbows down & back.' }],
      ['seated-cable-row', 'Seated cable row', 'pull', { equip: 'cable', cue: 'Tall chest, squeeze shoulder blades at the end.' }],
      ['machine-shoulder-press', 'Shoulder press machine', 'shoulders'],
      ['reverse-pec-deck', 'Reverse pec deck', 'pull'],
      ['preacher-curl', 'Preacher curl machine', 'biceps'],
      ['incline-db-press', 'Incline dumbbell press', 'push', { equip: 'dumbbell' }],
      ['chest-supported-row', 'Chest-supported row', 'pull', { equip: 'dumbbell', cue: 'Face-down on an incline bench, row to your hips.' }],
    ]),
    ...group('upper', 'standing', 'cable', GYM, [
      ['tricep-pushdown', 'Cable tricep pushdown', 'triceps', { cue: 'Elbows pinned, push down until arms are straight.' }],
      ['cable-curl', 'Cable bicep curl', 'biceps'],
      ['face-pulls', 'Face pulls', 'pull', { cue: 'Rope to your forehead, elbows high and wide.' }],
      ['cable-lateral-raise', 'Cable lateral raise', 'shoulders', { uni: true }],
      ['overhead-cable-ext', 'Overhead cable tricep extension', 'triceps'],
      ['assisted-pullup', 'Assisted pull-up', 'pull', { equip: 'machine', pos: 'hanging' }],
    ]),

    // ───────────── LOWER · tabletop ─────────────
    ...group('lower', 'tabletop', 'bodyweight', BOTH, [
      ['donkey-kicks', 'Donkey kicks', 'glute', { uni: true, cue: 'Knee bent 90°, press your heel toward the ceiling.' }],
      ['fire-hydrants', 'Fire hydrants / knee raises', 'glute', { uni: true, cue: 'Lift the knee out to the side, hips stay square.' }],
      ['tabletop-rainbows', 'Leg raises / rainbows', 'glute', { uni: true, cue: 'Straight leg back, arc it over from side to side.' }],
      ['tabletop-ham-curls', 'Hamstring curls (leg raised)', 'hamstring', { uni: true, cue: 'Thigh stays lifted the whole time; curl your heel in. Dumbbell behind the knee for extra.' }],
    ]),
    // ───────────── LOWER · laying side ─────────────
    ...group('lower', 'side', 'bodyweight', BOTH, [
      ['clam-shells', 'Clam shells', 'glute', { uni: true, cue: 'Heels together, open the top knee without rolling back.' }],
      ['side-leg-raises', 'Side-lying leg raises', 'glute', { uni: true, cue: 'Toes forward, lift from the hip.' }],
    ]),
    // ───────────── LOWER · standing ─────────────
    ...group('lower', 'standing', 'dumbbell', BOTH, [
      ['squat', 'Squat', 'squat', { cue: 'Sit back and down, chest up, knees track toes.' }],
      ['narrow-squat', 'Narrow squat', 'squat', { cue: 'Feet hip-width or closer, chest tall.' }],
      ['wide-squat', 'Wide (sumo) squat', 'squat', { cue: 'Wide stance, toes out, knees push outward.' }],
      ['side-squat', 'Side-step squat', 'squat', { cue: 'Step out, squat, step back together. Alternate sides.' }],
      ['squat-press', 'Squat → overhead press', 'squat', { cue: 'Drive up out of the squat straight into the press.' }],
      ['goblet-squat', 'Goblet squat', 'squat', { cue: 'Hold one dumbbell at your chest.' }],
      ['rdl', 'Romanian deadlift', 'hinge', { cue: 'Soft knees, push hips back, weights close to your legs.' }],
      ['sl-rdl', 'Single-leg Romanian deadlift', 'hinge', { uni: true, cue: 'Hips square, back leg reaches long behind you.' }],
      ['reverse-lunge', 'Reverse lunge', 'lunge', { uni: true }],
      ['curtsy-lunge', 'Curtsy lunge', 'lunge', { uni: true, cue: 'Step back and across, like a curtsy.' }],
      ['side-lunge', 'Side lunge', 'lunge', { uni: true }],
      ['bulgarian-split-squat', 'Bulgarian split squat', 'lunge', { uni: true, cue: 'Back foot up on a couch or bench.' }],
      ['step-ups', 'Step-ups', 'lunge', { uni: true, cue: 'Sturdy chair, step or box. Drive through the top heel.' }],
      ['calf-raises', 'Calf raises', 'calves', { reps: '20' }],
    ]),
    // ───────────── LOWER · laying ─────────────
    ...group('lower', 'laying', 'bodyweight', BOTH, [
      ['glute-bridge', 'Glute bridge', 'glute', { cue: 'Dumbbell on your hips for extra spice. Squeeze at the top.' }],
      ['sl-glute-bridge', 'Single-leg glute bridge', 'glute', { uni: true }],
      ['frog-pumps', 'Frog pumps', 'glute', { reps: '20', cue: 'Soles together, knees out, pulse hips up.' }],
    ]),
    // ───────────── LOWER · gym ─────────────
    ...group('lower', 'seated', 'machine', GYM, [
      ['leg-press', 'Leg press', 'squat'],
      ['leg-extension', 'Leg extension', 'quad'],
      ['seated-leg-curl', 'Seated leg curl', 'hamstring'],
      ['hip-abduction', 'Hip abduction machine', 'glute'],
      ['hip-adduction', 'Hip adduction machine', 'inner'],
      ['hip-thrust', 'Hip thrust', 'glute', { equip: 'barbell', cue: 'Shoulders on the bench, chin tucked, squeeze at the top.' }],
    ]),
    ...group('lower', 'standing', 'machine', GYM, [
      ['smith-squat', 'Smith machine squat', 'squat'],
      ['hack-squat', 'Hack squat', 'squat'],
      ['cable-kickback', 'Cable glute kickback', 'glute', { equip: 'cable', uni: true }],
      ['walking-lunges', 'Walking lunges', 'lunge', { equip: 'dumbbell', uni: true, reps: '10' }],
      ['standing-calf-raise', 'Standing calf raise machine', 'calves', { reps: '15' }],
      ['back-extension', '45° back extension', 'hinge', { cue: 'Round slightly and squeeze glutes to target them.' }],
      ['lying-leg-curl', 'Lying leg curl', 'hamstring', { pos: 'laying' }],
    ]),

    // ───────────── ABS · laying ─────────────
    ...group('abs', 'laying', 'bodyweight', BOTH, [
      ['heel-touches', 'Heel touches', 'oblique', { reps: '20' }],
      ['lying-leg-raises', 'Leg raises', 'lower', { cue: 'Low back pressed down; lower slowly.' }],
      ['knee-tuck-ins', 'Pull-in knees', 'lower', { cue: 'Lean back on your hands, pull knees to chest.' }],
      ['bicycle-crunches', 'Bicycle crunches', 'oblique', { reps: '20' }],
      ['seated-db-twists', 'Dumbbell twists (seated)', 'oblique', { equip: 'dumbbell', reps: '20', cue: 'Lean back, feet up if you can, rotate side to side.' }],
      ['crunches', 'Crunches', 'upper'],
      ['reverse-crunches', 'Reverse crunches', 'lower', { cue: 'Curl hips off the floor, don’t swing.' }],
      ['flutter-kicks', 'Flutter kicks', 'lower', { type: 'hold', secs: 30 }],
      ['superman', 'Superman', 'back', { cue: 'Face down, lift arms and legs, pause at the top.' }],
      ['weighted-dead-bugs', 'Weighted dead bugs', 'stability', { equip: 'dumbbell', reps: '10 /side', cue: 'Light weights. Low back glued to the floor.' }],
      ['hollow-hold', 'Hollow hold', 'stability', { type: 'hold', secs: 25 }],
      ['toe-touches', 'Toe touches', 'upper', { cue: 'Legs straight up, reach for your toes.' }],
    ]),
    // ───────────── ABS · tabletop / side ─────────────
    ...group('abs', 'tabletop', 'bodyweight', BOTH, [
      ['plank', 'Plank', 'stability', { type: 'hold', secs: 40 }],
      ['bird-dog', 'Bird dog', 'stability', { reps: '10 /side', cue: 'Opposite arm + leg, slow and steady.' }],
      ['mountain-climbers', 'Mountain climbers', 'stability', { type: 'hold', secs: 30 }],
    ]),
    ...group('abs', 'side', 'bodyweight', BOTH, [
      ['side-plank', 'Side plank', 'oblique', { type: 'hold', secs: 30, uni: true }],
    ]),
    // ───────────── ABS · standing ─────────────
    ...group('abs', 'standing', 'dumbbell', BOTH, [
      ['side-bends', 'Side bends (heavy)', 'oblique', { uni: true, cue: 'One heavy dumbbell; bend straight sideways.' }],
      ['standing-db-twists', 'Dumbbell twists (standing)', 'oblique', { reps: '20' }],
      ['bow-extension', 'Bow extension', 'back', { cue: 'Your move! Tap ✏️ in Moves to add your own cue.' }],
      ['db-chop', 'Dumbbell chop', 'oblique', { uni: true, cue: 'High-to-low diagonal, pivot the back foot.' }],
    ]),
    // ───────────── ABS · gym ─────────────
    ...group('abs', 'standing', 'cable', GYM, [
      ['cable-crunch', 'Kneeling cable crunch', 'upper', { pos: 'tabletop' }],
      ['pallof-press', 'Pallof press', 'stability', { uni: true, cue: 'Press straight out and resist the twist.' }],
      ['cable-woodchop', 'Cable woodchop', 'oblique', { uni: true }],
    ]),
    ...group('abs', 'hanging', 'machine', GYM, [
      ['hanging-knee-raise', 'Hanging knee raise', 'lower'],
      ['captains-chair', 'Captain’s chair leg raise', 'lower'],
    ]),
    ...group('abs', 'seated', 'machine', GYM, [
      ['ab-crunch-machine', 'Ab crunch machine', 'upper'],
      ['decline-situp', 'Decline sit-up', 'upper', { equip: 'bench' }],
    ]),

    // ───────────── WARM-UP ─────────────
    ...group('warmup', 'standing', 'bodyweight', BOTH, [
      ['jumping-jacks', 'Jumping jacks', 'cardio', { type: 'hold', secs: 40 }],
      ['high-knees', 'High knees', 'cardio', { type: 'hold', secs: 30 }],
      ['arm-circles', 'Arm circles', 'mobility', { type: 'hold', secs: 30 }],
      ['leg-swings', 'Leg swings', 'mobility', { type: 'hold', secs: 20, uni: true }],
      ['hip-circles', 'Hip circles', 'mobility', { type: 'hold', secs: 30 }],
      ['inchworms', 'Inchworms', 'mobility', { type: 'hold', secs: 40 }],
      ['bw-squats', 'Bodyweight squats', 'activation', { type: 'hold', secs: 40 }],
      ['worlds-greatest', 'World’s greatest stretch', 'mobility', { type: 'hold', secs: 25, uni: true }],
    ]),
    ...group('warmup', 'tabletop', 'bodyweight', BOTH, [
      ['cat-cow', 'Cat-cow', 'mobility', { type: 'hold', secs: 40 }],
    ]),
    ...group('warmup', 'laying', 'bodyweight', BOTH, [
      ['bridge-march', 'Glute bridge march', 'activation', { type: 'hold', secs: 40 }],
    ]),
    ...group('warmup', 'standing', 'cardio', GYM, [
      ['incline-walk', 'Incline treadmill walk', 'cardio-machine', { type: 'hold', secs: 300 }],
      ['bike', 'Stationary bike', 'cardio-machine', { type: 'hold', secs: 300, pos: 'seated' }],
      ['row-erg', 'Rowing machine', 'cardio-machine', { type: 'hold', secs: 300, pos: 'seated' }],
      ['stairmaster', 'Stair climber', 'cardio-machine', { type: 'hold', secs: 300 }],
    ]),

    // ───────────── COOL-DOWN ─────────────
    ...group('cooldown', 'laying', 'bodyweight', BOTH, [
      ['figure-four', 'Figure-four stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'lower' }],
      ['hamstring-stretch', 'Hamstring stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'lower' }],
      ['cobra', 'Cobra stretch', 'stretch', { type: 'hold', secs: 30 }],
      ['knee-hug', 'Knees-to-chest', 'stretch', { type: 'hold', secs: 30 }],
    ]),
    ...group('cooldown', 'tabletop', 'bodyweight', BOTH, [
      ['childs-pose', 'Child’s pose', 'stretch', { type: 'hold', secs: 45 }],
      ['pigeon', 'Pigeon stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'lower' }],
      ['thread-needle', 'Thread the needle', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'upper' }],
    ]),
    ...group('cooldown', 'standing', 'bodyweight', BOTH, [
      ['quad-stretch', 'Standing quad stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'lower' }],
      ['cross-body-shoulder', 'Cross-body shoulder stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'upper' }],
      ['tricep-stretch', 'Overhead tricep stretch', 'stretch', { type: 'hold', secs: 30, uni: true, for: 'upper' }],
      ['chest-opener', 'Doorway chest opener', 'stretch', { type: 'hold', secs: 30, for: 'upper' }],
    ]),
  ];

  // How strongly each movement pattern is favoured when balancing a workout.
  const PATTERN_WEIGHTS = {
    'upper:pull': 1.2, 'upper:push': 1, 'upper:shoulders': 1, 'upper:biceps': 0.8, 'upper:triceps': 0.8,
    'lower:squat': 1, 'lower:hinge': 1, 'lower:glute': 1.3, 'lower:lunge': 0.9, 'lower:hamstring': 0.6,
    'lower:quad': 0.5, 'lower:calves': 0.3, 'lower:inner': 0.3,
    'abs:upper': 1, 'abs:lower': 1, 'abs:oblique': 1, 'abs:stability': 1, 'abs:back': 0.5,
    'warmup:cardio': 1, 'warmup:mobility': 1.5, 'warmup:activation': 1, 'warmup:cardio-machine': 0.1,
    'cooldown:stretch': 1,
  };

  const PATTERNS = {
    upper: ['push', 'pull', 'shoulders', 'biceps', 'triceps'],
    lower: ['squat', 'hinge', 'glute', 'lunge', 'hamstring', 'quad', 'calves', 'inner'],
    abs: ['upper', 'lower', 'oblique', 'stability', 'back'],
    warmup: ['cardio', 'mobility', 'activation', 'cardio-machine'],
    cooldown: ['stretch'],
  };

  // Built-in presets. Prescriptions (sets/reps/time) come from the generator defaults.
  const PRESETS = [
    {
      id: 'preset-home-upper', name: 'Home Upper: Back & Arms', loc: 'home', focus: 'upper', minutes: 40, format: 'reps',
      blocks: {
        main: ['bent-over-rows', 'tabletop-row', 'serve-platter-front', 'around-the-worlds', 'hammer-curls', 'bicep-curls', 'chest-press', 'skull-crushers'],
        core: ['plank', 'bicycle-crunches', 'superman'],
      },
    },
    {
      id: 'preset-home-lower', name: 'Home Legs & Glutes', loc: 'home', focus: 'lower', minutes: 50, format: 'reps',
      blocks: {
        main: ['squat', 'wide-squat', 'rdl', 'reverse-lunge', 'donkey-kicks', 'fire-hydrants', 'clam-shells', 'glute-bridge'],
        core: ['side-plank', 'heel-touches', 'lying-leg-raises'],
      },
    },
    {
      id: 'preset-home-express', name: '20-min Dumbbell Express', loc: 'home', focus: 'full', minutes: 20, format: 'timed', work: 40, rest: 20,
      blocks: { main: ['squat-press', 'bent-over-rows', 'rdl', 'chest-press'], core: ['bicycle-crunches', 'plank'] },
    },
    {
      id: 'preset-core-20', name: 'Core Crusher', loc: 'home', focus: 'abs', minutes: 20, format: 'timed', work: 45, rest: 15,
      blocks: { core: ['crunches', 'reverse-crunches', 'heel-touches', 'flutter-kicks', 'weighted-dead-bugs', 'side-plank'] },
    },
    {
      id: 'preset-gym-upper', name: 'Gym Upper (Machines)', loc: 'gym', focus: 'upper', minutes: 60, format: 'reps',
      blocks: {
        warmup: ['row-erg', 'arm-circles', 'cat-cow'],
        main: ['lat-pulldown', 'machine-chest-press', 'seated-cable-row', 'machine-shoulder-press', 'face-pulls', 'tricep-pushdown', 'cable-curl'],
        core: ['cable-crunch', 'pallof-press', 'hanging-knee-raise'],
        cooldown: ['cross-body-shoulder', 'tricep-stretch', 'childs-pose'],
      },
    },
    {
      id: 'preset-gym-lower', name: 'Gym Lower Day', loc: 'gym', focus: 'lower', minutes: 60, format: 'reps',
      blocks: {
        warmup: ['incline-walk', 'leg-swings', 'bridge-march'],
        main: ['leg-press', 'rdl', 'hip-thrust', 'bulgarian-split-squat', 'seated-leg-curl', 'hip-abduction', 'cable-kickback'],
        core: ['captains-chair', 'cable-woodchop', 'plank'],
        cooldown: ['pigeon', 'hamstring-stretch', 'quad-stretch'],
      },
    },
  ];

  globalThis.BUILTIN_EXERCISES = EXERCISES;
  globalThis.PATTERN_WEIGHTS = PATTERN_WEIGHTS;
  globalThis.PATTERNS = PATTERNS;
  globalThis.BUILTIN_PRESETS = PRESETS;
})();
