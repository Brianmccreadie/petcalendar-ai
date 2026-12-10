// Stitch ad: a viral pet clip, then a hard cut to our reply clip. Edited with HyperFrames (HTML → video).
// No text or overlays, just the cut. Requires Node 22+ and FFmpeg.
//
//   npm run stitch -- --reel <viral.mp4> --ad <reply.mp4> [--voice <reply-voice.mp3>] [--ambience <outdoors.mp3>] [--name <name>]
//
// --reel   the clip being replied to (plays first, with its own sound)
// --ad     our reply (plays second)
// --voice     optional sound for the reply, used in place of the reply clip's own sound
// --ambience  optional background sound played quietly under the reply (--ambience-volume, default 0.18)
//
// Output: ./stitch-out/<name>/index.html and ./stitch-out/<name>.mp4
import { execFileSync } from 'child_process'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'

const W = 1080
const H = 1920
const FPS = 30

const args = process.argv.slice(2)
const arg = (flag) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}
const reel = arg('--reel')
const ad = arg('--ad')
const voice = arg('--voice')
const ambience = arg('--ambience')
const ambienceVolume = Number(arg('--ambience-volume') || 0.18)
const name = arg('--name') || 'stitch'
if (!reel || !ad) {
  console.error('Usage: npm run stitch -- --reel <viral.mp4> --ad <reply.mp4> [--voice <reply-voice.mp3>] [--ambience <outdoors.mp3>] [--name <name>]')
  process.exit(1)
}

const dir = path.resolve('stitch-out', name)
const assets = path.join(dir, 'assets')
await mkdir(assets, { recursive: true })

const ffmpeg = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' })
const duration = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim())

// Both clips become 1080 × 1920 at 30 fps, picture only. A clip of another shape is fitted inside, never cropped.
const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,fps=${FPS},format=yuv420p`
const picture = (src, out) => ffmpeg('-i', src, '-an', '-vf', fit, '-c:v', 'libx264', '-crf', '16', '-g', String(FPS), out)
// Sound is levelled to the same loudness so the cut does not jump in volume.
const sound = (src, out) => ffmpeg('-i', src, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', out)

picture(reel, path.join(assets, 'reel.mp4'))
picture(ad, path.join(assets, 'ad.mp4'))
sound(reel, path.join(assets, 'reel.wav'))
sound(voice || ad, path.join(assets, 'ad.wav'))
if (ambience) sound(ambience, path.join(assets, 'ambience.wav'))

const reelLen = duration(path.join(assets, 'reel.mp4'))
const adLen = duration(path.join(assets, 'ad.mp4'))
const total = reelLen + adLen
const t = (n) => n.toFixed(3)

const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; background: #000; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
      video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="stitch" data-no-timeline data-start="0" data-duration="${t(total)}" data-width="${W}" data-height="${H}" data-fps="${FPS}">
      <video id="reel" class="clip" src="assets/reel.mp4" data-start="0" data-duration="${t(reelLen)}" data-track-index="0" muted playsinline></video>
      <video id="ad" class="clip" src="assets/ad.mp4" data-start="${t(reelLen)}" data-duration="${t(adLen)}" data-track-index="0" muted playsinline></video>
      <audio id="reel-sound" src="assets/reel.wav" data-start="0" data-duration="${t(reelLen)}" data-track-index="1" data-volume="1"></audio>
      <audio id="ad-sound" src="assets/ad.wav" data-start="${t(reelLen)}" data-duration="${t(adLen)}" data-track-index="2" data-volume="1"></audio>${ambience ? `
      <audio id="ad-ambience" src="assets/ambience.wav" data-start="${t(reelLen)}" data-duration="${t(adLen)}" data-track-index="3" data-volume="${ambienceVolume}"></audio>` : ''}
    </div>
  </body>
</html>
`
await writeFile(path.join(dir, 'index.html'), html)
console.log(`Wrote ${path.join(dir, 'index.html')} (${t(reelLen)} s + ${t(adLen)} s)`)

const output = path.resolve('stitch-out', `${name}.mp4`)
execFileSync('npx', ['--yes', 'hyperframes@0.9.58', 'render', dir, '-o', output, '-q', 'high'], { stdio: 'inherit' })
console.log(`Rendered ${output}`)
