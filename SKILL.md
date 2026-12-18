---
name: map-story-reel
description: Create vertical animated history or geography shorts with zooming illustrated maps, rolling statistics, yellow word captions and comic dialogue cutaways. Use for a map cartoon, history explainer, island story or a new episode in this format.
---

# Map story reel

Produce a 9:16 MP4 and editable JSON. The canvas renderer draws everything locally. It needs no original video or API key.

Run from this folder using Node 20+, Chrome or Chromium with CHROME_PATH set if needed, and FFmpeg with libx264. Local speech uses macOS say or espeak-ng. Run once to install the pinned JavaScript dependencies.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/make.mjs --plan examples/pudding.json --out pudding.mp4
```

To use a supplied track add `--audio "/path/to/recording.mp4"`. This takes only the audio and replaces the synthesized soundtrack. Check historical claims before presenting them as fact.

## Make a new episode

Copy examples/pudding.json for an original 16-second story and extend it. Save changes in a new working file. Start on the place, pose one surprising question, give the audience visual evidence, then cut to a short exchange with a punchline. Distinguish invented dialogue from documented quotes.

- Set place and duration in seconds. The coast is a closed SVG path centered at zero, roughly within x ±170 and y ±100. Replace it for a different location. The maps illustrate the story and are not to scale. Supply pins as local coordinate pairs. Set flag to japan, usa or a hex color. Set flagPosition to a local coordinate pair. Use land, pinColor and captionColor for the palette. Omit region to hide the distant land or draw it as an SVG path in the top left of a 540 by 960 canvas.
- Write lines as start-second and narration pairs. Allow about three words per second. Delete words when changing the script. Local speech estimates caption timing for each line. For a recorded track supply words as triples of start, end and display text in seconds for precise timing.
- Each shot has at and scene. Start at zero, use rising times and finish before duration. Use ocean for a light map, deep for relief, locator with title for a date, stats for up to three animated rows, cutaway for a character beside a rock, room for dialogue and outside for the slapstick exit.
- Map shots use from and to zoom levels near 1. Optional fields include question, crowd, fly, arrow and bursts. Stats rows contain the delay within the shot, final number, label and icon (ship, plane or null). Try zoom 0.42 for stats.
- Room speaker IDs run from 0 to 4. Put the line in text and the visible IDs in cast. Match the same dialogue in lines. For an exit use outside with id 1 or 2 and remove that ID from following room shots.

Check the composition before exporting. Use fresh filenames because outputs are replaced.
```sh
node scripts/make.mjs --plan examples/pudding.json --sheet --out shots.jpg
node scripts/make.mjs --plan examples/pudding.json --width 540 --fps 15 --silent --out draft.mp4
```

Remove the draft flags for 1080 by 1920 at 30 fps with sound. Use --still 4.5 for a JPEG, --limit 5 for the opening seconds, or --voice Samantha for a particular installed Mac voice. Check the final clip for readable counters, caption sync and dialogue framing.

## Natural-pace neural voice (recommended)

The default speech engine squeezes every line into its time slot, which makes speed uneven and can clip words. For clean narration use a neural voice. Install `pip install kokoro-onnx soundfile`, download `kokoro-v1.0.int8.onnx` as `kokoro.onnx` and `voices-v1.0.bin` as `voices.bin` from the kokoro-onnx model-files-v1.0 release into one folder, then run:

```sh
KOKORO_DIR=/path/to/models TTS_SCRIPT=$PWD/scripts/tts_kokoro.py node scripts/make.mjs --plan examples/pudding.json --out pudding.mp4
```

Each line is spoken once at one constant pace and the whole plan is retimed to the voice: shots, counters, sound cues and captions move together, so the video length follows the narration. Line start times in the plan are only the intended order. A line may carry a third value, the pause in seconds after it (default 0.32), for beats such as a slapstick exit. Use `TTS_VOICE` to pick another voice, for example bm_george.
