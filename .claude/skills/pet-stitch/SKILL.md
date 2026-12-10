---
name: pet-stitch
description: Make an episode of the PetCalendar.ai stitch series. Brian sends a selfie clip of himself talking and a link to a viral pet video; his clip is turned into the series character (the same man every time, filming himself outside) in the series voice, and cut onto the end of the viral video. Use when Brian says "make a stitch", "new stitch episode", "stitch this onto <link>", sends a clip plus an Instagram or TikTok pet video link, or asks to change how the stitch series is made.
---

# PetCalendar.ai stitch series

A cute viral pet video plays, then a hard cut to our character replying to it and offering a custom pet calendar.
Brian records the reply himself; we replace him with the character and his voice with the series voice.

## What never changes

- **The character**: the man in `character.jpg` in this folder. An East Asian man in his early thirties, messy
  windswept black hair, thin moustache, wide excited eyes, a bit sweaty, high energy and a little manic. Every
  episode's picture is made from this file so his face stays the same. Never regenerate him from a description
  alone, and never replace this file unless Brian asks for a new character.
- **The voice**: ElevenLabs voice ID `qfRHyZ38BKKhDDQmJueW`, applied to Brian's own recording with the voice
  changer (speech to speech), so his timing and delivery stay.
- **He films himself outside**, running around, phone front camera, daylight. Super realistic, like real iPhone footage.
- **The edit is only a cut**, made with HyperFrames: the viral clip in full with its own sound, then the reply.
  No text, captions or overlays.

## What changes every episode

- **Shirt**: a different one each time, always plain. No logo, print or text.
- **Location**: a different outdoor place each time.
- **Background sound**: quiet ambience that fits that place, under the voice (never music unless Brian asks).
  Without it the reply sounds like a voiceover.

`episodes.json` in this folder lists what each episode used. The script picks the next unused shirt and place
by itself and adds the new episode to the list. Read the list first if Brian asks for something specific, so it
is not a repeat.

## Making an episode

1. **Brian's clip** arrives as an upload (MOV or MP4, vertical). **The viral video** arrives as a link.
   Get the viral video's file with the vidIQ connector: `vidiq_video_upload` with the link returns a `videoUrl`
   to download. Instagram and TikTok are not reachable directly from a cloud session; do not try to work around
   a block. If the import is refused, ask Brian for the file.
2. Run the whole pipeline from the repo root:

   ```bash
   npm run stitch:episode -- --reel <viral.mp4> --clip <brian.mov> --name <short-episode-name>
   ```

   Optional: `--shirt "plain red crew-neck t-shirt"`, `--location "a snowy street with Christmas lights"`,
   `--ambience "…"` (the background sound for a custom location), `--ambience-volume 0.18`,
   `--resolution 1080p`, `--keep-noise` (leave Brian's room sound in the voice).

   It does, in order: voice changer, the episode's character picture (GPT Image 2.5 Sunburst, from
   `character.jpg` plus a frame of Brian's clip for the pose), background sound (ElevenLabs sound effects),
   Seedance 2.5 (`bytedance/seedance-2.5/reference-to-video`, task `editing`, Brian's clip as `@Video1` and the
   picture as `@Image1`), then the cut (`scripts/stitch-ad.mjs`). Everything goes through fal (`queue.fal.run`),
   including ElevenLabs. About five minutes.
3. **Check it before sending**: pull frames from `stitch-out/<name>/work/ad.mp4` and compare them with Brian's
   clip. The face matches `character.jpg`, the shirt is plain, he is outside, and the gestures line up with
   Brian's (including anything he holds up). Check the cut lands on the last frame of the viral clip and that
   both halves have sound. Sound cannot be heard from a session: say so, and ask Brian to check the voice and
   the lip sync by ear.
4. Send Brian `stitch-out/<name>.mp4`. Commit `episodes.json`. `stitch-out/` is not committed.

## Things to tell Brian when they apply

- The viral video belongs to someone else. A native Instagram or TikTok stitch or remix credits them; uploading
  the file as his own post, or running it as a paid ad, needs their permission.
- Whatever he holds up in his clip is carried into the episode as it is (in the first episode, a dark 2024
  calendar, not one of ours).
- If Seedance keeps a print from the shirt Brian wore, run it again; a plain shirt in his own clip avoids it.

## Changing the series

The lists of shirts and places, the prompts and the voice ID are at the top of `scripts/stitch-episode.mjs`.
The cut is `scripts/stitch-ad.mjs`. Update this file when Brian changes how the series works.
