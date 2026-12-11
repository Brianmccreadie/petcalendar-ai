// Regenerate the theme thumbnails (public/previews) the same way a customer's
// calendar page is made: a plain phone photo of a pet goes in, and one month of
// the theme comes out with that month's shot direction. So the thumbnails show
// what the product really produces, not a posed cover.
//
// The pets are stand-ins: ordinary snapshots in scripts/preview-cast (dogs,
// cats and other pets of different breeds). A few themes can use real pets by
// pointing PREVIEW_REAL_DIR at a folder of photos named <name>-1.jpg, <name>-2.jpg
// (see REAL below); without it those themes use a stand-in like the rest.
//
//   npm run previews                      everything not yet done
//   npm run previews -- space-explorer    one theme (all three pet types)
//   npm run previews -- --force           redo images already regenerated
//   npm run previews -- --plan            print which pet, month and shot each thumbnail gets
//
// Needs an image key (FAL_KEY, OPENAI_API_KEY or GOOGLE_GEMINI_API_KEY).
// Progress is tracked in scripts/.previews-done.json so a run can be resumed.
import { readFile, writeFile } from 'fs/promises'
import { existsSync, readFileSync, readdirSync } from 'fs'
import path from 'path'
import { createJiti } from 'jiti'
import sharp from 'sharp'

// Smaller than print size: these are shown at most 1200 px wide.
process.env.OPENAI_IMAGE_SIZE ||= '1536x1152'
process.env.GEMINI_IMAGE_SIZE ||= '1K'

const jiti = createJiti(import.meta.url)
const ai = await jiti.import('../lib/ai/index.ts')
const { shotPlan } = await jiti.import('../lib/ai/direction.ts')
const { getPromptForMonth, describeSubjects } = await jiti.import('../lib/prompts.ts')
const { CALENDAR_STYLES } = await jiti.import('../lib/types.ts')

const args = process.argv.slice(2)
const force = args.includes('--force')
const planOnly = args.includes('--plan')
const only = args.filter((a) => !a.startsWith('--'))
const concurrency = Number(process.env.PREVIEW_CONCURRENCY) || 6
const dir = path.resolve('public/previews')
const castDir = path.resolve('scripts/preview-cast')
const realDir = process.env.PREVIEW_REAL_DIR
const manifestPath = path.resolve('scripts/.previews-done.json')
const done = new Set(existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [])

const CAST = { dog: [], cat: [], other: [] }
for (const file of readdirSync(castDir).sort()) {
  const match = file.match(/^(dog|cat|other)-(.+)\.jpg$/)
  if (match) CAST[match[1]].push(match[2])
}
const NAMES = { dog: 'Buddy', cat: 'Luna', other: 'Kiwi' }

// Thumbnails whose pet is named somewhere on the site (alt text in HeroCalendar), so it must not change.
const FIXED_CAST = {
  'space-explorer-dog.jpg': 'labrador',
  'hero-1.jpg': 'golden',
  'cozy-vibes-dog.jpg': 'samoyed',
  'renaissance-royals-cat.jpg': 'grey',
}
// The hero shows these above a particular month's dates, so the picture is of that month.
const FIXED_MONTH = { 'space-explorer-dog.jpg': 1, 'renaissance-royals-cat.jpg': 2, 'hero-1.jpg': 10, 'cozy-vibes-dog.jpg': 12 }
// Real pets, used only when PREVIEW_REAL_DIR holds their photos.
const REAL = {
  'fashion-week-dog.jpg': 'bonnie',
  'tropical-paradise-dog.jpg': 'bonnie',
  'garden-party-dog.jpg': 'bonnie',
  'mythical-quest-dog.jpg': 'phoebe',
  'around-the-world-dog.jpg': 'phoebe',
  'cottage-core-dog.jpg': 'phoebe',
}

// Thumbnails that are a page from a real customer calendar, chosen by hand. The script never redraws them.
const KEEP = new Set(['mythical-quest-dog.jpg'])

// Shots that make a good thumbnail: the pet is large enough and its face shows.
// Left out: the wide shot (pet small), from behind and walking away.
const GOOD_SHOTS = [2, 5, 1, 7, 11, 8, 3, 10, 4]
const SHOT_NAMES = ['wide', 'close-up', 'action', 'profile', 'at rest', 'play', 'from behind', 'low angle', 'curiosity', 'passing through', 'head-on', 'joy']
const TYPES = ['dog', 'cat', 'other']

/** The month and seed that give this thumbnail the shot we want. */
function pick(styleId, file, wantShot, fixedMonth) {
  for (let n = 0; n < 60; n++) {
    const seed = `preview-${file}-${n}`
    const plan = shotPlan(`${styleId}:${seed}`)
    // July is left out: a grid where every fourth picture is flags and fireworks hides the themes.
    const months = fixedMonth ? [fixedMonth] : plan.map((_, i) => i + 1).filter((month) => month !== 7)
    for (const month of months) if (plan[month - 1].shot === wantShot) return { seed, month }
  }
  return { seed: `preview-${file}`, month: fixedMonth ?? 6 }
}

const jobs = []
CALENDAR_STYLES.forEach((style, s) => {
  if (only.length && !only.includes(style.id)) return
  TYPES.forEach((petType, t) => {
    const file = `${style.id}-${petType}.jpg`
    jobs.push({ style: style.id, petType, file, s, t })
  })
})
// The hero image is the wizard sample used for social previews.
if (!only.length || only.includes('hero')) {
  jobs.push({ style: 'wizarding-world', petType: 'dog', file: 'hero-1.jpg', s: 7, t: 0 })
}
for (const job of jobs) {
  const pool = CAST[job.petType]
  // Step through the stand-ins so neighbouring themes show different animals.
  job.cast = FIXED_CAST[job.file] ?? pool[(job.s * 5 + job.t * 3) % pool.length]
  job.real = realDir && REAL[job.file] && existsSync(path.join(realDir, `${REAL[job.file]}-1.jpg`)) ? REAL[job.file] : null
  // The hero picture is the site's social preview, so it gets the low-angle shot with the face clear.
  const wantShot = job.file === 'hero-1.jpg' ? 7 : GOOD_SHOTS[(job.s * 2 + job.t * 4) % GOOD_SHOTS.length]
  Object.assign(job, pick(job.style, job.file, wantShot, FIXED_MONTH[job.file]), { wantShot })
}

if (planOnly) {
  for (const job of jobs) console.log(`${job.file.padEnd(34)} ${(job.real ?? job.cast).padEnd(11)} month ${String(job.month).padStart(2)}  ${SHOT_NAMES[job.wantShot]}`)
  process.exit(0)
}

const todo = jobs.filter((job) => !KEEP.has(job.file) && (force || !done.has(job.file)))
console.log(`${todo.length} images to generate with ${JSON.stringify(ai.describeImageConfig())}, ${concurrency} at a time`)
let finished = 0
const failures = []

async function references(job, subject) {
  const files = job.real
    ? [1, 2, 3].map((n) => path.join(realDir, `${job.real}-${n}.jpg`)).filter((file) => existsSync(file))
    : [path.join(castDir, `${job.petType}-${job.cast}.jpg`)]
  return Promise.all(
    files.map(async (file) => ai.petReference(subject, await sharp(await readFile(file)).rotate().resize({ width: 1400, height: 1400, fit: 'inside' }).jpeg({ quality: 88 }).toBuffer(), 'image/jpeg'))
  )
}

async function run(job) {
  const subject = { name: NAMES[job.petType], petType: job.petType }
  const scene = getPromptForMonth(job.style, job.month, describeSubjects([subject]))
  const prompt = ai.buildScenePrompt(scene, [subject], ai.shotDirection('month', job.month, job.style, job.seed), job.style)
  const image = await ai.generateImage({ prompt, references: await references(job, subject) })
  const out = await sharp(image.data).resize({ width: 1200 }).jpeg({ quality: 80, mozjpeg: true }).toBuffer()
  await writeFile(path.join(dir, job.file), out)
  done.add(job.file)
  await writeFile(manifestPath, JSON.stringify([...done].sort(), null, 1))
}

let cursor = 0
await Promise.all(
  Array.from({ length: Math.min(concurrency, todo.length) }, async () => {
    while (cursor < todo.length) {
      const job = todo[cursor++]
      try {
        await run(job)
        console.log(`[${++finished}/${todo.length}] ${job.file}`)
      } catch (error) {
        failures.push(job.file)
        console.log(`[${++finished}/${todo.length}] FAILED ${job.file}: ${error?.kind ?? ''} ${String(error?.message ?? error).slice(0, 160)}`)
      }
    }
  })
)
console.log(failures.length ? `Done with ${failures.length} failures: ${failures.join(', ')}` : 'Done.')
