// One episode of the stitch series, start to finish: Brian's selfie clip becomes the series character
// filming himself outside, in the series voice, cut onto the end of a viral pet clip.
// The steps and the fixed character and voice are described in .claude/skills/pet-stitch/SKILL.md.
//
//   npm run stitch:episode -- --reel <viral.mp4> --clip <brian.mov> --name <episode-name>
//       [--shirt "<plain shirt>"] [--location "<outdoor place>"] [--ambience "<background sound>"]
//       [--ambience-volume 0.18] [--resolution 1080p] [--keep-noise]
//
// Shirt, location and background sound change every episode. Left out, the next unused ones are taken
// from the lists below; what each episode used is kept in .claude/skills/pet-stitch/episodes.json.
// Needs FAL_KEY (or a network that signs requests to queue.fal.run), FFmpeg and Node 22+.
import { execFileSync } from 'child_process'
import { existsSync } from 'fs'
import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

const SKILL = path.resolve('.claude/skills/pet-stitch')
const CHARACTER = path.join(SKILL, 'character.jpg')
const LOG = path.join(SKILL, 'episodes.json')
const VOICE_ID = 'qfRHyZ38BKKhDDQmJueW'

const SHIRTS = [
  'plain heather grey crew-neck t-shirt',
  'plain forest green crew-neck t-shirt',
  'plain white crew-neck t-shirt',
  'plain navy blue crew-neck t-shirt',
  'plain mustard yellow crew-neck t-shirt',
  'plain burgundy crew-neck t-shirt',
  'plain light blue short-sleeve button-up shirt',
  'plain olive green long-sleeve t-shirt',
  'plain orange crew-neck t-shirt',
  'plain black hoodie with no print',
]
// Each place comes with a background sound that fits it.
const LOCATIONS = [
  { place: 'a city park path with joggers and big trees', sound: 'city park ambience: birds, a distant dog barking, children far away, footsteps running on a gravel path' },
  { place: 'a beach boardwalk with the ocean behind him', sound: 'beach boardwalk ambience: waves, seagulls, wind on the microphone, footsteps running on wooden boards' },
  { place: 'a grocery store parking lot on a sunny day', sound: 'parking lot ambience: distant cars, a shopping cart rattling, light wind, footsteps running on asphalt' },
  { place: 'a hiking trail through dry hills', sound: 'hiking trail ambience: wind, crickets, a few birds, footsteps running on dirt and loose stones' },
  { place: 'a downtown sidewalk with shops and people', sound: 'downtown street ambience: passing cars, people talking far away, a crosswalk beep, footsteps running on concrete' },
  { place: 'a quiet cul-de-sac with basketball hoops and driveways', sound: 'suburban ambience: a lawn mower far away, birds, a sprinkler, footsteps running on pavement' },
  { place: 'a dog park with dogs playing behind a fence', sound: 'dog park ambience: dogs barking and playing, a ball bouncing, birds, footsteps running on grass' },
  { place: 'a riverside bike path under a bridge', sound: 'riverside ambience: flowing water, a bicycle bell passing, ducks, footsteps running on pavement' },
  { place: 'a high school running track with bleachers', sound: 'running track ambience: wind, a whistle far away, sneakers running on a rubber track' },
  { place: 'a farmers market street with stalls', sound: 'outdoor market ambience: a crowd murmuring, a busker guitar far away, footsteps running on pavement' },
]

const args = process.argv.slice(2)
const arg = (flag) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}
const reel = arg('--reel')
const clip = arg('--clip')
const name = arg('--name')
if (!reel || !clip || !name) {
  console.error('Usage: npm run stitch:episode -- --reel <viral.mp4> --clip <brian.mov> --name <episode-name> [--shirt …] [--location …] [--ambience …]')
  process.exit(1)
}

const episodes = existsSync(LOG) ? JSON.parse(await readFile(LOG, 'utf8')) : []
const unused = (list, used, key = (x) => x) => list.find((x) => !used.includes(key(x))) || list[episodes.length % list.length]
const shirt = arg('--shirt') || unused(SHIRTS, episodes.map((e) => e.shirt))
const spot = unused(LOCATIONS, episodes.map((e) => e.location), (l) => l.place)
const location = arg('--location') || spot.place
const ambienceText = arg('--ambience') || (arg('--location') ? `outdoor ambience at ${location}, footsteps running` : spot.sound)
const resolution = arg('--resolution') || '1080p'

const work = path.resolve('stitch-out', name, 'work')
await mkdir(work, { recursive: true })
const ffmpeg = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' })

// ---- fal: files go in as data URIs, results come back as links ----
const HEADERS = { Authorization: `Key ${process.env.FAL_KEY || 'set-by-proxy'}`, 'content-type': 'application/json' }
const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' }
const dataUri = async (file) => `data:${MIME[path.extname(file)]};base64,${(await readFile(file)).toString('base64')}`
async function fal(endpoint, body) {
  const queued = await (await fetch(`https://queue.fal.run/${endpoint}`, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) })).json()
  if (!queued.status_url) throw new Error(`${endpoint}: ${JSON.stringify(queued).slice(0, 500)}`)
  for (;;) {
    const s = await (await fetch(queued.status_url, { headers: HEADERS })).json()
    if (s.status === 'COMPLETED') break
    await new Promise((r) => setTimeout(r, 5000))
  }
  const res = await fetch(queued.response_url, { headers: HEADERS })
  const out = await res.json()
  if (!res.ok) throw new Error(`${endpoint}: ${JSON.stringify(out).slice(0, 800)}`)
  return out
}
const save = async (url, file) => writeFile(file, Buffer.from(await (await fetch(url)).arrayBuffer()))

// 1. Brian's clip: upright 720 × 1280 picture for Seedance, sound on its own, one frame for the pose.
const small = path.join(work, 'clip.mp4')
const sound = path.join(work, 'voice-in.mp3')
const pose = path.join(work, 'pose.jpg')
ffmpeg('-i', clip, '-an', '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '25', small)
ffmpeg('-i', clip, '-vn', '-ac', '1', '-ar', '44100', '-b:a', '192k', sound)
ffmpeg('-ss', '1', '-i', small, '-frames:v', '1', pose)

// 2. Voice: ElevenLabs voice changer, the series voice. Runs beside the picture steps.
console.log('Voice changer, character image and background sound…')
const voiceOut = path.join(work, 'voice.mp3')
const voiceJob = fal('fal-ai/elevenlabs/voice-changer', {
  audio_url: await dataUri(sound),
  voice: VOICE_ID,
  remove_background_noise: !args.includes('--keep-noise'),
  output_format: 'mp3_44100_192',
}).then((r) => save(r.audio.url, voiceOut))

// 3. Background sound for this episode's place.
const ambienceOut = path.join(work, 'ambience.mp3')
const clipSeconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', small]).toString())
const ambienceJob = fal('fal-ai/elevenlabs/sound-effects/v2', {
  text: `Recorded on a phone while jogging. ${ambienceText}. Clothes rustling. No music, no voices.`,
  duration_seconds: Math.min(22, Math.ceil(clipSeconds)),
  prompt_influence: 0.5,
}).then((r) => save(r.audio.url, ambienceOut))

// 4. This episode's look: the same man (character.jpg), in this episode's shirt and place, in Brian's pose.
const look = path.join(work, 'look.jpg')
const lookJob = fal('openai/gpt-image-2.5/sunburst/edit', {
  prompt:
    `Photorealistic phone selfie frame. The person is exactly the man from the first image: same face, same messy windswept black hair, ` +
    `same thin moustache, same wide excited eyes, a bit sweaty. Use the pose and framing of the second image, not its person or its clothes. ` +
    `He wears a ${shirt} with no logo, no print and no text on it. He is outdoors at ${location}, in daytime, filming himself with his phone ` +
    `front camera while running, slight motion blur behind him. Looks like real iPhone front camera footage: natural skin texture, no retouching, no text, no watermark.`,
  image_urls: [await dataUri(CHARACTER), await dataUri(pose)],
  num_images: 1,
  quality: 'high',
  output_format: 'jpeg',
}).then((r) => save(r.images[0].url, look))
await Promise.all([voiceJob, ambienceJob, lookJob])

// 5. Seedance 2.5: put him and the place into Brian's clip, keeping the timing and the performance.
console.log(`Seedance 2.5 (${resolution}): ${shirt}, ${location}…`)
const adClip = path.join(work, 'ad.mp4')
const video = await fal('bytedance/seedance-2.5/reference-to-video', {
  task: 'editing',
  prompt:
    `Edit @Video1: replace the man with the man from @Image1 (same face, messy black hair, thin moustache, sweaty, wide excited eyes). ` +
    `He wears the ${shirt} from @Image1, completely plain: remove any logo, print or text from the shirt in @Video1. ` +
    `Move the whole scene outdoors to ${location} in daytime: he is running around filming himself with his phone front camera, ` +
    `the surroundings moving past behind him, handheld shaky selfie footage, natural daylight. ` +
    `Keep exactly the same timing, head movements, mouth movements, speech and gestures as @Video1, including anything he holds up to the camera. ` +
    `His performance is high energy and a little manic. Photorealistic real iPhone footage, no text, no captions, no watermark.`,
  video_urls: [await dataUri(small)],
  image_urls: [await dataUri(look)],
  resolution,
  generate_audio: false,
  aspect_ratio: 'auto',
  duration: 'auto',
})
await save(video.video.url, adClip)

// 6. The cut, with HyperFrames.
const cut = ['scripts/stitch-ad.mjs', '--reel', reel, '--ad', adClip, '--voice', voiceOut, '--ambience', ambienceOut, '--name', name]
if (arg('--ambience-volume')) cut.push('--ambience-volume', arg('--ambience-volume'))
execFileSync('node', cut, { stdio: 'inherit' })

episodes.push({ name, date: new Date().toISOString().slice(0, 10), shirt, location, ambience: ambienceText })
await writeFile(LOG, JSON.stringify(episodes, null, 2) + '\n')
console.log(`Episode logged in ${path.relative('.', LOG)}`)
