/**
 * LifePatch v1 VoicePack: desk-buddy (English edition)
 * Pure data module — zero DOM dependencies so it runs identically
 * in Service Worker, Popup, and Node.js unit tests.
 */

export const DESK_BUDDY_PACK_EN = {
  id: 'desk-buddy',
  locale: 'en',
  name: 'Clear-Eyed Dry Wit · Desk Buddy',
  tagline: 'A calm, dry-witted desk companion who trusts movement over slogans',
  available: true,
  previewLine: 'Catching yourself zoning out means you already have one foot back in the room.',

  visionPresets: [
    {
      id: 'side-project',
      vision: 'Turn that long-shelved side project into a working prototype',
      dailyLever: 'Open the project files and move one small function or sketch forward',
    },
    {
      id: 'deep-reading',
      vision: 'Read and digest half of one genuinely useful book each week',
      dailyLever: 'Read 5 pages at lunch or before bed and jot down 1 margin note',
    },
    {
      id: 'reclaim-evening',
      vision: 'Reclaim my evenings from endless late-night scrolling',
      dailyLever: 'Park the phone in another room and stretch or tidy for 10 minutes',
    },
    {
      id: 'public-writing',
      vision: 'Publish my own field notes instead of staying a silent spectator',
      dailyLever: 'Write 3 honest lines from today in a local draft file',
    },
    {
      id: 'sleep-rhythm',
      vision: 'Shift my late-night sleep schedule back to lights-out before 11:30 PM',
      dailyLever: 'Close the laptop on time and step away for half a glass of water',
    },
    {
      id: 'core-skill',
      vision: 'Sharpen crisp written and spoken clarity on a core skill I keep skirting',
      dailyLever: 'Open one small exercise and complete just the minimal example end-to-end',
    },
  ],

  antiVisionPresets: [
    'Using trivial busywork to counterfeit the feeling of a productive day',
    'Waiting for the first attempt to be polished, and never starting at all',
    'Switching to feeds or messages the second a task gets ambiguous or hard',
    'Spending my best hours on everyone else’s emergencies while mine wait for tomorrow',
    'Burning through willpower by day, then staying up late to reclaim a sense of control',
    'Chasing shiny new plans every week and bailing once the boring middle hits',
  ],

  slotPrompts: {
    morning: [
      'Morning. Will today’s brain spend its first ounce of compute on your own wish, or on putting out everyone else’s fires?',
      'A fresh page is open. What is the one small thing you’re most tempted to ignore that actually matters today?',
      'Before clearing unread messages: what would the person you’re growing into touch in the first 15 minutes?',
    ],
    midday: [
      'Halftime whistle. If the last two hours were a silent film, where would the audience think the lead is heading?',
      'Midday check. How much of this morning’s hustle nudged your own wish, and how much was hauling someone else’s bricks?',
      'While lunch settles, quick gut-check: are you sailing with the wind today, or being towed by stray errands?',
    ],
    afternoon: [
      'Mid-afternoon is prime territory for autopilot. Right now, are you growing a leaf or dodging the sun?',
      'Pause three seconds and glance at your open tabs. Are they leading to your future, or acting as a bunker?',
      'If today only had two hours left on the clock, which task would bug you most to punt to tomorrow?',
    ],
    evening: [
      'Almost clock-out time. Which moment today made you feel like a real person instead of an auto-reply bot?',
      'No scoring on effort — only trajectory. Did today’s hours go toward your wish, or toward looking busy?',
      'Light’s fading. Was the thing that drained you most today genuinely important, or just loud and urgent?',
    ],
    lateNight: [
      'Still up. Are you wrapping up something real, or refusing to hand the day back out of late-night revenge freedom?',
      'The late-night brain is brilliant at excuses and thin on fuel. Tap where you actually are, then go grow some roots.',
      'The day is nearly shut. Whatever kept you moving, give yourself one honest mark before turning in.',
    ],
  },

  capsuleLabels: {
    progress: '🌱 Moving Forward',
    firefighting: '🔥 Firefighting',
    drift: '😶‍🌫️ Zoning Out',
    avoid: '🚧 Stuck & Dodging',
    recharge: '🔋 Recharging',
  },

  capsuleEchoes: {
    progress: [
      'Logged. Even two centimeters forward means gravity lost this round.',
      'Steady. No need to wait for a mythical 4-hour block — stolen scraps of progress count most.',
      'Another speck of green on the branch. Way ahead of yesterday’s version that only thought about it.',
      'Action is the best antidote to mental fog. Keep the light touch; no need to swallow the whole week today.',
    ],
    firefighting: [
      'Rough shift, fire chief. Once the smoke clears, leave a little air for your own seedling.',
      'Fair enough — work doesn’t always ask politely. Just don’t let someone else’s fire become your main quest.',
      'Busyness is convincing camouflage for progress. When this flare-up cools, steal 5 minutes back for yourself.',
      'Errands multiply like dandelions. Wrap this one up, then step back and catch a breath.',
    ],
    drift: [
      'Got it — brain switched to screensaver mode. Catching yourself zoning out means one foot is already back in the room.',
      'Caught in the act. You’re human, not a perpetual-motion machine. Closing one idle tab counts as a win.',
      'Drifting is usually your brain protesting a task that feels dull or blurry. Sip some water and pick a smaller entry point.',
      'Autopilot overridden. No self-scolding needed — call those few minutes a breeze across the leaves.',
    ],
    avoid: [
      'Brain sounding the air-raid siren to protect your ego again? All good. Water this check-in first; the sky isn’t falling.',
      'Admitting “I’m dodging this” beats pretending to be busy ten times over. Sit still and look at it for five seconds.',
      'Usually it isn’t laziness — it’s your mind inflating that task into a dragon. Look only at step one.',
      'Stepping back for a beat isn’t shameful. Ask yourself plainly: am I worried it’ll be rough, or do I just dislike the task?',
    ],
    recharge: [
      'Resting on purpose is serious business. Roots do all their quiet work after dark.',
      'Forcing it on an empty battery only teaches you to resent the wish. Go step into some light or stare at a wall.',
      'Chosen rest — not numb collapse — is the cleanest water a plant gets.',
      'Fill the tank properly. Anyone playing the long game stays on good terms with their rest hours.',
    ],
  },

  dailyCards: {
    steady_growth: [
      {
        cardId: 'db-sg-01',
        archetypeId: 'steady_growth',
        aphorism: 'Brick by brick still builds a wall — even when nobody claps',
        subNote: 'Real compounding hides inside unglamorous, ordinary stretches of work.',
        reflection:
          'From up on the branch, I heard steady footsteps all day. You didn’t wait for a mythical high-energy afternoon; you slipped progress into the margins between everything else. Nothing flashy, and yet this is where quiet confidence comes from.',
        microPatch:
          'Before shutting down tonight, leave today’s exact work file or page open on your desk so tomorrow starts with zero setup friction (about 2 min).',
      },
      {
        cardId: 'db-sg-02',
        archetypeId: 'steady_growth',
        aphorism: 'Water carves stone not by force, but by showing up at the same bend',
        subNote: 'Identity shifts through quiet, repeatable votes rather than big speeches.',
        reflection:
          'Switching back to your own wish looked noticeably easier today — none of that “armoring up for battle” heaviness from earlier. Your wish is slowly turning from an outside chore into something you just naturally touch.',
        microPatch:
          'Keep tomorrow at this exact effortless pace instead of raising the bar; when you finish, simply tell yourself “this is the kind of thing I do” (about 1 min).',
      },
      {
        cardId: 'db-sg-03',
        archetypeId: 'steady_growth',
        aphorism: 'Slow wheels beat fast wheels pointed into a ditch',
        subNote: 'Walking slowly with clear bearings outruns sprinting blindfolded.',
        reflection:
          'Unrelated noise barely pulled you off line today. Even when you paused for air, you steered back onto your own track without drama. The sprout is thriving on the light diet.',
        microPatch:
          'Tomorrow when someone drops a sudden errand in your lap, spend 3 minutes blocking your own tiny step on the calendar before replying (about 3 min).',
      },
    ],

    firefighting_drain: [
      {
        cardId: 'db-fd-01',
        archetypeId: 'firefighting_drain',
        aphorism: 'You can’t pour from a bucket with holes you haven’t patched',
        subNote: 'Using “I’m swamped” as armor often hides a quiet hesitation around your own work.',
        reflection:
          'Watching from the tab bar today, your feet barely touched the floor — answering pings, patching leaks, rescuing everyone else’s afternoon. By evening you’re wiped out, and somehow nothing on your own desk moved.',
        microPatch:
          'Tomorrow morning, before opening chat or email, give your own wish 5 non-negotiable minutes (even three messy lines) before clocking in as helper (about 5 min).',
      },
      {
        cardId: 'db-fd-02',
        archetypeId: 'firefighting_drain',
        aphorism: 'Chasing every dropped ball leaves your own game unplayed',
        subNote: 'Someone else’s five-alarm urgency is often your wish’s slow leak.',
        reflection:
          'Your cursor must have been flying today. You showed up promptly and reliably for every sudden fire, while telling the seed we planted together “maybe when things calm down.” It isn’t mad — just sorry to see good fuel burned elsewhere.',
        microPatch:
          'Before lunch tomorrow, pick one low-stakes message that won’t catch fire if answered two hours later, and hand those saved 5 minutes to your wish (about 5 min).',
      },
      {
        cardId: 'db-fd-03',
        archetypeId: 'firefighting_drain',
        aphorism: 'Always fighting fires usually means nobody built a firebreak',
        subNote: 'Feeling busy is the most respectable sedative — it keeps you from checking the compass.',
        reflection:
          'Getting pushed around by errands from sunrise to dusk leaves anyone numb and slightly short-tempered. Today wasn’t a moral failing; just ask gently: how many of those fires actually needed your hands?',
        microPatch:
          'Tonight or first thing tomorrow, write down the #1 interruption likely to ambush your day on a sticky note, plus one calm reply: “I’ll check this at 2 PM” (about 3 min).',
      },
    ],

    autopilot_drift: [
      {
        cardId: 'db-ad-01',
        archetypeId: 'autopilot_drift',
        aphorism: 'Lots of motion on the hamster wheel, same view out the glass',
        subNote: 'Wherever your attention quietly settles, that’s what your day actually grows.',
        reflection:
          'Your brain slipped into screensaver mode a few times today, and suddenly hours had drifted downstream. Even so, you didn’t fake productivity when tapping your check-in — catching yourself drifting already cuts the inertia in half.',
        microPatch:
          'Tomorrow when your hand reaches for a distraction tab, leave the browser open, stand up for half a glass of water, and take three slow breaths first (about 2 min).',
      },
      {
        cardId: 'db-ad-02',
        archetypeId: 'autopilot_drift',
        aphorism: 'A kite off its string stays airborne, at the mercy of whatever wind passes',
        subNote: 'Autopilot feels smooth, except it never steers toward anywhere you chose.',
        reflection:
          'Today felt like looking through frosted glass, didn’t it? Neither deeply rested nor clearly moving forward — just a faint hollowness left behind. Nothing is broken; your brain is simply signaling that it has no anchor.',
        microPatch:
          'First thing at your desk tomorrow, spend 3 minutes typing one sentence in a blank note: “Today feels complete if I finish just this one tiny thing” (about 3 min).',
      },
      {
        cardId: 'db-ad-03',
        archetypeId: 'autopilot_drift',
        aphorism: 'Opening twenty tabs is just pacing in digital shoes',
        subNote: 'Feeding the mind low-grade noise is often a polite cover for mild restlessness.',
        reflection:
          'I watched you bounce in and out of small pages all afternoon. There was a restless itch to get something done underneath, just muffled by cheap clicks. Flip the phone face-down for a spell — your eyes earned a break.',
        microPatch:
          'Tomorrow afternoon, the moment fog sets in, switch straight to a plain scratchpad and write an unfiltered 5-minute draft purely from memory (about 5 min).',
      },
    ],

    fear_avoidance: [
      {
        cardId: 'db-fa-01',
        archetypeId: 'fear_avoidance',
        aphorism: 'Shadowboxing in the hallway wastes more breath than stepping inside',
        subNote: 'Stalling is rarely about effort — it’s usually self-defense against making something rough.',
        reflection:
          'Twice today I saw you walk up to your wish, put a hand on the doorknob, and pull back. That heavy feeling staring at a blank page isn’t apathy — you’re just rehearsing stakes way too big for step one.',
        microPatch:
          'Tomorrow, set the bar deliberately low: “I am making an ugly 5-minute draft.” Set a 5-minute timer and allow yourself to stop the instant it rings (about 5 min).',
      },
      {
        cardId: 'db-fa-02',
        archetypeId: 'fear_avoidance',
        aphorism: 'A pebble in your shoe ruins the whole walk until you tip it out',
        subNote: 'The longer you circle around a task, the larger its shadow grows in your head.',
        reflection:
          'Felt like walking with gravel in your boot today, didn’t it? Nothing else quite felt crisp because the real thing sat untouched in the corner. Thank you for skipping the spin and tagging “Stuck & Dodging” honestly.',
        microPatch:
          'Tomorrow, do only “stage setup” instead of real work — create the folder, type a rough title, or list 3 messy keywords (about 3 min).',
      },
      {
        cardId: 'db-fa-03',
        archetypeId: 'fear_avoidance',
        aphorism: 'Hard walnuts don’t need bigger teeth — just one hairline crack',
        subNote: 'Shrink the first step until it feels almost silly; that’s when the alarm bells turn off.',
        reflection:
          'Your resistance felt real enough that I tucked my own leaf in from the branch. Full-day gridlock usually means the step on your list is still too chunky — your fingers simply have nowhere to grip.',
        microPatch:
          'Tomorrow, grab a scrap of paper and rewrite the stuck task as “step 1 that even a half-asleep version of me could do,” then stop after doing only that (about 4 min).',
      },
    ],

    pure_recharge: [
      {
        cardId: 'db-pr-01',
        archetypeId: 'pure_recharge',
        aphorism: 'Sharpening the axe counts — as long as you aren’t hiding in the shed',
        subNote: 'Chosen rest fills the reservoir; numb collapse just leaks.',
        reflection:
          'You gave yourself an honest day off — or shifted smoothly down a gear. Your sprout stretched out on the branch right alongside you: trees don’t sprout new shoots every hour, and the roots underneath needed a quiet night.',
        microPatch:
          'Before bed tonight, place tomorrow’s tiny restart switch in plain sight — set your mug and notebook ready so morning starts with one light touch (about 2 min).',
      },
      {
        cardId: 'db-pr-02',
        archetypeId: 'pure_recharge',
        aphorism: 'Even a curled-up hedgehog unrolls faster after a patch of sun',
        subNote: 'Rest without self-punishment is the only kind that actually puts fuel back.',
        reflection:
          'Good to see a day where you didn’t wrestle yourself. Most goals snap not from slack, but from pulling the string taut until it pops. I tucked today’s calm right into the soil for tomorrow.',
        microPatch:
          'Once you’re rested tomorrow, don’t double the quota to “make up” for today — just run your normal 5-minute starter move (about 5 min).',
      },
      {
        cardId: 'db-pr-03',
        archetypeId: 'pure_recharge',
        aphorism: 'Before bamboo breaks the crust, nothing happens above ground for days',
        subNote: 'Slowing down to actually live keeps a wish from turning into another pair of handcuffs.',
        reflection:
          'The pace stayed gentle today, letting you step down from “output machine” to ordinary human. Notice if there was a moment during rest when your shoulders dropped — keep that feeling in your pocket.',
        microPatch:
          'Tomorrow during your calmest pocket of time, ask “what one tiny thing would feel clean to touch today?” and spend just 5 minutes on it (about 5 min).',
      },
    ],

    busy_then_hide: [
      {
        cardId: 'db-bh-01',
        archetypeId: 'busy_then_hide',
        aphorism: 'Carried the pack uphill all morning, dropped the straps on the descent',
        subNote: 'After decision fatigue hits, the brain naturally heads for low-effort shelter.',
        reflection:
          'For the first half of the day you looked thoroughly put-together; by evening, once the battery bar turned red, you slid straight into dodging or scrolling. That isn’t a character flaw — it’s basic brain power-saving mode.',
        microPatch:
          'Stop banking on late-day willpower tomorrow: move your 5-minute wish step up to the morning or right as lunch wraps up (about 5 min).',
      },
      {
        cardId: 'db-bh-02',
        archetypeId: 'busy_then_hide',
        aphorism: 'A rubber band stretched all afternoon snaps back widest when let go',
        subNote: 'Every hour spent following someone else’s script asks for a late-night counterweight.',
        reflection:
          'Plain to see today: you kept pace with outside demands until dusk, and when your own hours finally arrived, the tank was too low to pick up your wish. Give that tired brain some grace.',
        microPatch:
          'Tomorrow the instant work wraps up, sit screen-free with closed eyes for 3 minutes as a deliberate gear-shift before choosing what comes next (about 3 min).',
      },
      {
        cardId: 'db-bh-03',
        archetypeId: 'busy_then_hide',
        aphorism: 'Solid first three quarters, sidelined by fatigue at the finish line',
        subNote: 'Never negotiate self-regulation when your battery is under 10%.',
        reflection:
          'Today wasn’t standing still — your energy simply dipped past the red line in the second half. Next time evening starts spinning in circles, tap “Recharging” cleanly instead of scrolling while annoyed at yourself.',
        microPatch:
          'Tomorrow before 4 PM, carve out 5 quiet minutes to touch your wish early so the evening belongs guilt-free to shutting down (about 5 min).',
      },
    ],

    late_comeback: [
      {
        cardId: 'db-lc-01',
        archetypeId: 'late_comeback',
        aphorism: 'Catching the last train still gets you home before midnight',
        subNote: 'Breaking the “today is already ruined” spell puts you ahead of nine out of ten people.',
        reflection:
          'Honestly, after watching you dodge and stall earlier, I thought today’s leaf might stay folded. Then late in the day you turned the wheel back yourself! Lifting one foot out of the mud takes more grit than cruising smoothly.',
        microPatch:
          'Note the exact spark that finally got you moving just now, and set up that same trigger first thing tomorrow morning (about 2 min).',
      },
      {
        cardId: 'db-lc-02',
        archetypeId: 'late_comeback',
        aphorism: 'Late to patch the fence still keeps tomorrow’s wind out',
        subNote: 'Waking up mid-afternoon is never too late to change the day’s slope.',
        reflection:
          'Pulling real progress out of a foggy day made your sprout’s top leaf perk right up tonight. Turns out the thing felt way less monstrous once your hands actually touched it, right?',
        microPatch:
          'Set whatever materials finally clicked for you tonight right at eye level for tomorrow morning, so you don’t pay the startup tax twice (about 2 min).',
      },
      {
        cardId: 'db-lc-03',
        archetypeId: 'late_comeback',
        aphorism: 'Sleepwalked three quarters, sank a buzzer-beater in the fourth',
        subNote: 'You don’t need the right mood to begin — beginning manufactures the mood.',
        reflection:
          'That was a clean late-game rally. The second you tapped “Moving Forward,” the air around the branch brightened. Never mind the hours lost earlier; the arrow ended pointing up, and that counts.',
        microPatch:
          'If tomorrow morning shows early signs of stalling, whisper “even 3 minutes counts as on the board” and touch just the opening edge (about 3 min).',
      },
    ],

    tug_of_war: [
      {
        cardId: 'db-tw-01',
        archetypeId: 'tug_of_war',
        aphorism: 'Two steps forward, one sideways — that’s what a real Tuesday looks like',
        subNote: 'Straight lines belong in poster quotes; real growth always draws a zigzag.',
        reflection:
          'Quite a lively day — real movement mixed with interruptions and a few stray detours. Which actually means you stayed awake inside real life instead of going numb. Solid day.',
        microPatch:
          'Tomorrow, the first time an errand tries to tug you away, take a sip of water and pause 10 seconds to check if it truly needs an instant reply (about 2 min).',
      },
      {
        cardId: 'db-tw-02',
        archetypeId: 'tug_of_war',
        aphorism: 'Rowing through chop swings the oars, yet the bow stays pointed north',
        subNote: 'Allowing turbulence keeps one small detour from wrecking the whole trip.',
        reflection:
          'Your moods shifted like April weather today, yet you never handed the keys away completely. As long as you pull attention back to your wish once a day, this branch keeps growing true.',
        microPatch:
          'Before bed tomorrow, recall the single calmest 5-minute stretch from today’s back-and-forth and recreate that same setup first (about 5 min).',
      },
      {
        cardId: 'db-tw-03',
        archetypeId: 'tug_of_war',
        aphorism: 'A messy stew of a day — plenty of spice, nothing burned to the pot',
        subNote: 'Seeing your own ups and downs clearly without judging them is top-shelf awareness.',
        reflection:
          'Today had moments you wanted to duck and moments you leaned right in. Sitting beside you by the tab bar all day, I’d say you’re noticeably more honest — and looser — than a few days ago. Sleep well.',
        microPatch:
          'Tomorrow morning, pick an entry point one notch smaller than today’s to cut switching friction and glide straight into motion (about 4 min).',
      },
    ],
  },

  pruningCards: {
    avoidance_streak: {
      cardId: 'db-prune-avoidance',
      triggerId: 'avoidance_streak',
      aphorism: 'Blisters on a short walk mean tight shoes — not weak legs',
      subNote: 'When you keep stalling, suspect the step size first, never your character.',
      reflectionTemplate:
        'Over these last few active days, whenever “{vision}” came up, seven or eight times out of ten you tapped dodging or drifted to screensaver mode. Don’t rush to blame willpower — usually it means the target pinches: either the daily step still looks too bulky, or it’s a borrowed wish you only feel obligated to want. Want to loosen the soil a little?',
      shrinkHint: 'Cut the daily minimum in half to 2–5 minutes',
      rescheduleHint: 'Move reminders to a time slot with steadier energy',
      replantHint: 'Admit your heart isn’t in this one and plant a wish that fits',
    },

    firefighting_squeeze: {
      cardId: 'db-prune-firefighting',
      triggerId: 'firefighting_squeeze',
      aphorism: 'Guarding everyone else’s orchard while weeds take over your own',
      subNote: 'When every hour goes to other people’s fires, your own seed needs a firebreak.',
      reflectionTemplate:
        'For days straight the log has been wall-to-wall firefighting with zero forward movement. I know you’re dependable and hate turning folks away — yet if 24 hours a day belong to other people’s urgencies, this seed stays an ornament in its pot. Time for a bit of strategy to guard even five minutes for your own sprout.',
      shrinkHint: 'Switch to “3 minutes on my wish before opening messages”',
      rescheduleHint: 'Move the first nudge earlier, before incoming requests hit',
      replantHint: 'Seasons get intense — swap to a lighter, low-pressure seed',
    },

    patch_friction: {
      cardId: 'db-prune-patch',
      triggerId: 'patch_friction',
      aphorism: 'Sketching the map twice without stepping out means the doorstep is still too high',
      subNote: 'When two tiny pacts miss in a row, the starting line is half a rung too steep.',
      reflectionTemplate:
        'Two nights in a row you accepted “Tomorrow’s Micro-Patch” in good faith, and both next days got swallowed before that step happened. That means even a 5-minute patch still carries friction — no need to muscle through; simply step back half a pace to a move you could do half-asleep.',
      shrinkHint: 'Shrink it down to “just open the file and glance once”',
      rescheduleHint: 'Pick a calmer time slot less likely to get hijacked',
      replantHint: 'Check honestly whether this wish still earns a spot right now',
    },

    semantic_friction: {
      cardId: 'db-prune-semantic',
      triggerId: 'semantic_friction',
      aphorism: 'Tripping on the same stone three times — stop leaping and move the stone',
      subNote: 'When one blocker keeps showing up in your notes, it’s worth clearing it directly.',
      reflectionTemplate:
        'Looking over your recent handwritten notes, “{aiDetectedFriction}” keeps tugging at your sleeve. Different days look busy on the surface, yet the same snag sits underneath. Instead of fighting the same wall tomorrow, let’s prune this branch into a shape that actually fits your week.',
      shrinkHint: '{aiSuggestedTinyLever}',
      rescheduleHint: 'Shift reminder rhythm around your current bottleneck',
      replantHint: 'Drop the friction and replant around what fits right now',
    },
  },

  peacefulMissedDayLine:
    'Quiet breeze yesterday — your sprout soaked up a little moonlight on its own. Today starts fresh from check-in #1.',

  nudgeNotifications: {
    firstWater: {
      title: 'LifePatch · Fresh page open',
      message:
        'Your sprout is catching a breeze by the tab bar. Drop in check-in #1 before errands take over.',
    },
    cooldownReady: {
      title: 'LifePatch · Cooldown finished',
      message:
        'Moving your wish forward, or putting out someone else’s fire? Take 3 seconds for an honest tap.',
    },
  },
};
