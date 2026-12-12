# Cuenana

Read a script close to the camera, rehearse at your own pace and download a clean talking-head video.

## Run locally

Use Node 22.18+ and npm.

```sh
npm ci
npm run dev
```

Open [localhost:4173](http://localhost:4173). For a production build, run `npm run build` then `npm start` (port 8787 by default).

On an iPhone, use Safari over HTTPS. A plain HTTP address on your local Wi-Fi network can preview the layout but cannot access the camera. Fullscreen falls back to filling the current tab.

## Make a take

1. Paste your script. A new line starts a new cue. Press Play to rehearse without camera or microphone access.
2. Use the sliders button to adjust the prompt. Timed playback starts at 140 words per minute. Choose Manual to advance yourself or Voice to follow browser speech recognition during recording. The arrow buttons and keyboard left/right keys work in every mode.
3. Enable the camera and microphone, check the framing, then press Record. You can cancel the three-second countdown. Mirroring and prompt text only affect the preview.
4. Stop to review. Download the latest take before reloading or completing another recording.

## Privacy

The script and appearance preferences are stored in this browser when available. Recordings stay in memory until downloaded or replaced. Browser voice recognition is optional and may send microphone audio to the browser provider. Manual and timed prompting use no speech service.

No API key is required. If you entered one in an older version, it may still be in local storage under `cuelance-openai-key`. This version never reads it. You can remove that entry in your browser’s site storage without clearing the script.

## Verify

`npm run check` checks TypeScript. `npm test` exercises cue splitting, timing and speech matching.

With the dev server running, open [the test studio](http://localhost:4173/tests/studio.html) to record a generated picture and tone with the browser's real recorder. Stop and verify that both tracks end, the original picture is readable and the download plays with audio. Speech events are simulated. Try `?denied`, `?slow` (cancel before three seconds), `?unsupported` and `?fallback` (in-page fullscreen) separately.

Made with 💛 in Vienna by [Matthias Grabner](mailto:hello@grabner.tech). [MIT license](LICENSE).
