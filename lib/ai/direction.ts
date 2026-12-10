import { ALL_STYLES, type Medium } from '../types'

// ---------------------------------------------------------------------------
// Art direction shared by every page: how each month is framed, and what the
// pictures should look like. Without this the model falls back to its default —
// the pet standing square to camera in a glowing sunset, twelve times over.
// ---------------------------------------------------------------------------

type Side = 'left' | 'right'

/**
 * One shot per page. A calendar reads like a photo essay when the framing
 * changes from month to month: wide, close, action, rest, from behind…
 *
 * Every shot is told which way the pet faces. Left to itself the model puts
 * the body on the left and the head on the right, month after month.
 */
const SHOTS: ((to: Side, from: Side) => string)[] = [
  (to, from) => `Wide environmental shot. The pet is small in the frame (about a quarter of its height), low in the ${from} third of the picture, walking into the scene toward the ${to}, seen side-on. The place is the star.`,
  (to) => `Intimate close-up, head and shoulders only, filling most of the frame, shallow depth of field. The head is turned so the nose points toward the ${to} edge of the picture, eyes on something outside the frame on that side. Background soft and simple.`,
  (to, from) => `Action shot. The pet is caught mid-movement, running, leaping or bounding across the frame from ${from} to ${to}: body stretched out, nose leading toward the ${to} edge, ears and fur moving, a little motion blur behind it.`,
  (to) => `Quiet profile. The pet sits or perches in true profile, nose pointing toward the ${to} edge of the picture, gazing at the main feature of the scene, which is on the ${to} side, rather than at us. Medium-wide framing.`,
  (to, from) => `At rest, but awake and watching. The pet lies stretched out with its head at the ${to} side of the frame and its hindquarters toward the ${from}, chin up, eyes following something in the scene. Camera down at its eye level, foreground detail soft in front of the lens.`,
  (to) => `Play. The pet is interacting with something in the scene that sits on the ${to} side of the frame, body turned toward it: pawing, carrying, nudging or pouncing on it, captured candidly, mid-gesture, not posed.`,
  (to, from) => `From behind. The camera is behind the pet, which sits in the ${from} third of the frame with its back to us, looking out over the scene; its head is turned toward the ${to} just enough to show part of its face.`,
  (to) => `Low angle. The camera is near the ground looking up at the pet standing on something raised, sky or ceiling behind it. Its chest and head are turned toward the ${to} edge of the picture. Confident, a little heroic.`,
  (to) => `Curiosity. The pet is exploring: nose down, sniffing or peering at an object on the ${to} side of the frame, body stretched toward it, photographed from slightly above, unaware of the camera.`,
  (to) => `Passing through. The pet walks away from the camera on a diagonal toward the far ${to} of the scene, glancing back over its shoulder. Medium-wide, with depth leading into the scene.`,
  () => 'Head-on. The pet comes straight toward the camera, mid-stride, centred and symmetrical, looking right into the lens: neither its left nor its right side is shown. Camera low, at its chest height. Medium shot.',
  (to) => `Joy. The pet looks up toward the upper ${to} corner of the picture, mouth open, reacting to something above or falling around it, or is caught mid-shake. Medium-wide, lively, slightly off-balance.`,
]
/** The one shot that faces the camera, so it carries no left or right. */
const HEAD_ON = 10

// The name is printed in large letters across the left third of the cover and
// the year across the right third, at mid-height (COVER_PAGE in
// lib/calendar/layout.ts). The pet's face must never be under either.
const COVER_SHOT = [
  'Cover portrait. The pet sits or stands upright, facing the camera, exactly in the horizontal centre of the picture, in a tall and narrow pose at its eye level.',
  'Its whole head, with its face and ears, fits inside the middle third of the picture\'s width, in the upper-middle of the frame. Nothing of its head, face or ears reaches into the left third or the right third.',
  'Why: the pet\'s name is printed in large letters across the left third and the year across the right third, at mid-height. A face under that lettering ruins the cover. Keep those two side areas calm and uncluttered: soft background only, no faces, props or busy detail. Keep the bottom-right corner simple too.',
  'This placement overrides the scene brief. If the brief has the pet lying down, sleeping, stretched out sideways, leaning on something to one side, or anywhere off-centre, keep the costume, the props and the setting but sit or stand the pet upright in the centre instead. With several pets, group them close together in the centre, one behind or above another rather than side by side.',
].join(' ')

function hash(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** Small seeded random generator, so one calendar always gets the same plan. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The twelve months' shots for one calendar: every shot used once, in an order
 * of its own, and the pet facing left and right on alternate months. Fixed by
 * the seed, so redoing a page keeps its idea while two calendars of the same
 * theme come out differently.
 */
export function shotPlan(seed: string): { shot: number; to: Side }[] {
  const random = seeded(hash(seed))
  const order = SHOTS.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const first: Side = random() < 0.5 ? 'left' : 'right'
  const other: Side = first === 'left' ? 'right' : 'left'
  return order.map((shot, i) => ({ shot, to: i % 2 === 0 ? first : other }))
}

/**
 * Classic bust portraits mixed into the painted royal theme, so a few months
 * look like something from a portrait gallery. Each one faces a different way.
 */
const ROYAL_BUSTS: Record<number, string> = {
  2: 'Classic bust portrait, head and shoulders only, filling most of the frame like a court painter\'s likeness. Head in three-quarter view turned to the left, eyes meeting the viewer. Crown or coronet and collar fully in frame. Behind: only a plain dark drape, softly lit — no room, no furniture.',
  5: 'Classic bust portrait, head and chest, set against a painted sky of soft rose and gold cloud with nothing else behind. Head turned gently to the right, gaze lifted past the viewer, mouth relaxed. The crown and the top of the mantle fully in frame.',
  10: 'Classic bust portrait in the Dutch manner, head and shoulders emerging from near-black shadow, lit from one side. Head almost full-face, tilted a little, eyes on the viewer. The ruff or collar frames the face. Nothing behind but darkness.',
  12: 'Classic bust portrait, head and chest inside a painted oval of dark olive, like a portrait miniature made large. Head in profile-to-three-quarter view facing left, chin raised with great dignity. The crown and ermine collar fully in frame.',
}

export function shotDirection(pageType: 'cover' | 'month' | 'back', month: number | null, styleId: string, seed = ''): string {
  const isMonth = pageType === 'month' && Boolean(month)
  const bust = isMonth && styleId === 'renaissance-royals' ? ROYAL_BUSTS[month as number] : undefined
  const planned = isMonth && !bust ? shotPlan(`${styleId}:${seed}`)[(month as number) - 1] : null
  const from: Side = planned?.to === 'left' ? 'right' : 'left'
  const shot = bust ?? (planned ? SHOTS[planned.shot](planned.to, from) : COVER_SHOT)
  const facing =
    planned && planned.shot !== HEAD_ON
      ? `Which way it faces (must be obeyed; check it before finishing): the pet's nose points toward the ${planned.to.toUpperCase()} edge of the picture and its tail end is toward the ${from.toUpperCase()} edge. The months before and after this one face the other way, so a pet facing ${from} here is wrong.`
      : null
  return [
    'POSE AND FRAMING — the most important instruction, it overrides the pose in the reference photos:',
    `Shot: ${shot}`,
    facing,
    'The reference photos are an identity sheet only. They tell you who this animal is — its colours, markings, face and build — and nothing about how it should stand. Draw the animal afresh in this new pose, from this new camera angle, with a new expression. Do not copy, trace or paste the pose, body angle, head direction or crop from any reference photo; a page where the pet stands exactly as it does in the reference is wrong.',
    'This is one page of a twelve-month calendar in which every month must show a visibly different pose, distance and angle, like a photographer following the same pet through a day of exploring the place: it moves around the scene, looks at things, sniffs them, climbs on them and plays with them.',
    'If the scene brief already describes a specific action, keep that action and apply this framing and this direction to it. Adapt naturally to the species — a bird perches or flies, a reptile basks, climbs or crawls, a small animal burrows or stands up to sniff — and, with several pets, to the group.',
  ]
    .filter(Boolean)
    .join('\n')
}

/** The overall look: a real photograph, not the default glossy AI render. */
/**
 * Costumes and props tempt the model to add human arms on top of four legs.
 * Spelled out on its own so revisions carry it too.
 */
export const ANATOMY_RULE = [
  'Anatomy (strict): the pet keeps its real animal body. A dog or cat has exactly four legs in total — two front, two hind — and one tail. Count them: never five or six limbs.',
  'No human arms, hands, fingers or shoulders, and no extra pair of forelegs coming out of a costume. Sleeves, robes, jackets and capes are cut for a four-legged animal and drape over its back and front legs; an empty or extra sleeve never contains a limb.',
  'Posture: the pet stands, sits, lies, walks, runs, jumps or climbs the way that animal really does, with its spine roughly horizontal. It never stands or sits upright like a person with its chest facing the camera and its forelegs hanging or working in front of it.',
  'Front legs are legs, not arms. They bear weight, step, reach, paw, bat, dig, or rest on something. They never bend at a human elbow, and never lift and operate an object the way a hand does — no pouring, holding up, carrying, stirring, strumming, typing, painting or gesturing with a foreleg.',
  'Keep all the personality, the animal way. When the brief describes a human activity (cooking, playing music, pouring a drink, casting a spell), stage it so the pet is caught in the middle of it as an animal: nose in the bowl, a paw planted on the table edge or the instrument, the tool in its mouth, the object knocked over, floating, or already in motion beside it. Costume, expression and mischief carry the joke, not a human pose.',
  'Props are never gripped. An object is held in the mouth, rests under or against one front paw (one of the four legs), is strapped to the outfit, floats by magic, or lies beside the pet.',
].join(' ')

/**
 * A fish dressed up and standing in the open air looks wrong and breaks the
 * real-animal rule, so it stays in water and the theme is built around its tank.
 */
export const WATER_RULE =
  'WATER — if the pet is a fish or another animal that lives under water, this overrides the scene brief: the pet is always fully under water, swimming the way that animal really swims. Unless the scene itself is under water, the pet is inside a clear glass fish bowl or tank that sits in the scene as the centre of attention, drawn large so the pet is easy to see; it is never in the open air, on the ground, or in a puddle, stream or other shallow water. The theme is carried by the place around the tank, by small themed ornaments on the gravel inside it and beside it (for a pirate theme: a tiny shipwreck and treasure chest in the tank, a little pirate hat resting on the rim), and at most one small piece of costume on the pet. For any other animal, ignore this paragraph.'

export const LOOK_RULES = [
  'Look: a real photograph by a skilled editorial animal photographer — not a digital painting, 3D render or glossy poster. One camera, one lens, believable depth of field.',
  'Colour and light: true-to-life colour and natural contrast. No HDR glow, no over-saturated orange-and-teal grade, no blanket golden haze, no added sparkles, light rays or lens flare unless the scene truly calls for them. Let the light fit the place and month — overcast, open shade, window light, bright midday, dusk, or night lit by lamps — rather than defaulting to sunset.',
  'Texture: real fur with individual hairs and slightly imperfect grooming, real fabric and materials, natural skin on noses and paws, a touch of fine film grain. Nothing airbrushed or waxy.',
  'Composition: off-centre and layered, with foreground, subject and background; honest scale between the pet and its surroundings. Where the brief says “cinematic” or “epic”, read that as scale and composition, not heavy colour grading.',
  ANATOMY_RULE,
].join('\n')

// ---------------------------------------------------------------------------
// Art-style themes are not photographs: the same scene and the same pet, but
// drawn, painted or sculpted. They swap the photographic look for their own.
// ---------------------------------------------------------------------------

const MEDIUM_LOOK: Record<Exclude<Medium, 'photo'>, string> = {
  oil: 'a Renaissance court portrait in oils on panel: deep glazed shadows, warm directional light, soft lost-and-found edges, a dark old-master palette of umber, crimson, forest green and gold, with visible brushwork and a faint craquelure',
}

/** The look rules for a theme: photographic by default, or the theme's own medium. */
export function lookRules(styleId?: string | null): string {
  const medium = ALL_STYLES.find((style) => style.id === styleId)?.medium
  if (!medium || medium === 'photo') return LOOK_RULES
  return [
    `Look: the whole image is ${MEDIUM_LOOK[medium]}. It must be unmistakably that medium at a glance — never a photograph, never a realistic digital painting, and never a photographic animal placed into an illustrated background.`,
    'Likeness in this medium: redraw the pet in the medium itself. Simplify and stylise as far as the medium demands, but keep what makes this pet itself — coat colours and where they fall, markings, ear shape, eye colour, face shape and build — so its owner knows it at a glance.',
    'Composition: off-centre and layered, with foreground, subject and background; let the light fit the place and the month.',
    ANATOMY_RULE,
  ].join('\n')
}

/** One line that leads the prompt for a painted or drawn theme, so the medium outranks the photographic reference. */
export function mediumLead(styleId?: string | null): string | null {
  const medium = ALL_STYLES.find((style) => style.id === styleId)?.medium
  if (!medium || medium === 'photo') return null
  return `MEDIUM — decides everything about how this image looks: ${MEDIUM_LOOK[medium]}. The reference photos show who the pet is; they do not set the style. Do not reproduce their photographic look.`
}

/**
 * Leads every page prompt. Many scene briefs were written loosely, in human
 * terms ("swinging a bat", "wearing boxing gloves", "arms raised"); taken
 * literally they produce a dog with arms. This tells the model how to read
 * them before it reads them.
 */
export const BODY_LEAD = [
  'BODY — the first rule, and it overrides the scene brief below wherever the two disagree:',
  'The pet is a real animal with its real body. A dog or cat has exactly four legs and nothing else: no arms, no hands, no fifth or sixth limb, and no second pair of front legs coming out of clothing. Before finishing, count the legs: four.',
  'The scene brief may be written in human terms. Never draw the human action literally. Read it as the setting, the costume and the mood, then show what this animal would really be doing there:',
  '- "swinging a bat / racket / club", "holding", "carrying", "lifting", "raising a trophy": the object is in its mouth, lying or standing beside it, or under one planted front paw. Nothing is gripped and nothing is swung by a foreleg.',
  '- "wearing gloves / boxing gloves / mittens": no gloves on the paws at all. Put a pair hanging round its neck by the laces, or lying beside it.',
  '- "arms raised", "waving", "pointing", "punching", "throwing", "catching", "dunking", "serving": the pet runs, leaps, pounces, or catches the ball in its mouth, on four legs.',
  '- "playing an instrument", "cooking", "typing", "reading", "driving": the pet sits or stands at it like an animal — a paw resting on it, nose to it — while the object does the rest.',
  '- Sitting or standing upright like a person, chest to camera with forelegs hanging or working in front, is always wrong.',
  'Clothing is cut for a four-legged animal: it covers the back and chest, and any sleeve sits on a front leg that is still plainly a leg, ending in a bare paw on the ground or in mid-stride.',
].join('\n')
