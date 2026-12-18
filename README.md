# Map Story Reel

Turn a small JSON file into a vertical (9:16) animated history or geography short: a zooming illustrated map, rolling statistics, yellow word-by-word captions, and a comic dialogue scene with a slapstick exit. Everything is drawn locally on a canvas, so you need no source video and no API key.

![Preview of the example episode](preview.jpg)

## Requirements
- Node 20+
- Chrome or Chromium (set `CHROME_PATH` if it isn't found automatically)
- FFmpeg with libx264
- Speech: macOS `say` or `espeak-ng` (an optional neural voice is described below)

## Quick start
```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/make.mjs --plan examples/pudding.json --out pudding.mp4
```

Preview before rendering:
```sh
node scripts/make.mjs --plan examples/pudding.json --sheet --out shots.jpg          # contact sheet
node scripts/make.mjs --plan examples/pudding.json --width 540 --fps 15 --silent --out draft.mp4
node scripts/make.mjs --plan examples/pudding.json --still 4.5 --out frame.jpg      # one frame
```
The full render is 1080x1920 at 30 fps with sound.

## Make your own episode
Copy `examples/pudding.json` and edit it.

- **Map:** `place`, `duration` (seconds), `coast` (a closed SVG path centered at 0,0, roughly within x +/-170, y +/-100), `pins` (local coordinate pairs), `flag` (`japan`, `usa`, or a hex color), `land`, `pinColor`, `captionColor`.
- **Narration:** `lines` are start-second and text pairs. Allow about three words per second.
- **Shots:** each has `at` (rising times, starting at 0) and a `scene`: `ocean`, `deep`, `locator` (with `title`), `stats` (up to three animated rows), `cutaway`, `room` (dialogue) or `outside` (the exit). Map shots take `from`/`to` zoom.
- **Dialogue:** `room` speaker IDs run 0-4. Put the line in `text`, the visible IDs in `cast`, and repeat the line in `lines`.

Maps illustrate the story and are not to scale. Mark invented dialogue as invented, and check historical claims before presenting them as fact.

## Natural-pace neural voice (optional)
```sh
pip install kokoro-onnx soundfile
# download kokoro-v1.0.int8.onnx (as kokoro.onnx) and voices-v1.0.bin (as voices.bin)
# from the kokoro-onnx model-files-v1.0 release into one folder, then:
KOKORO_DIR=/path/to/models TTS_SCRIPT=$PWD/scripts/tts_kokoro.py node scripts/make.mjs --plan examples/pudding.json --out pudding.mp4
```
Each line is spoken at one constant pace and the whole plan is retimed to the voice. Use `TTS_VOICE` (for example `bm_george`) to change voices.

## Use as a Claude skill
`SKILL.md` describes the workflow so Claude can produce episodes for you.

## License
MIT
