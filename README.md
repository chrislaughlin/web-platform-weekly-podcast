# Web Platform Weekly Podcast 🎙️✨

Turn a stack of web-dev newsletters into a ready-to-review podcast episode — complete with a script, smooth narration, and fresh cover art.

This is a local TypeScript MVP for transforming JavaScript Weekly or This Week in React into something you can listen to instead of merely bookmarking.

## The vibe

```text
newsletter links → article fingerprints → podcast script → MP3 + cover art
```

The pipeline:

- Fetches one or more specific issue URLs, a JavaScript Weekly issue number, or the latest archive page.
- Extracts and fingerprints article links so repeat runs can be spotted.
- Generates an original 15-minute-plus podcast script through OpenRouter. When both feeds are supplied, overlapping stories are grouped before generation so they are discussed once while retaining every covered source link.
- Renders the intro and one spoken section per story, skipping repeated sentences and leaving show-note fields out of the audio. OpenRouter generates the narration and FFmpeg assembles the final MP3.
- Generates square cover art through OpenRouter using keywords extracted from the finished script.
- Generates custom episode artwork by default, using the episode title, summary, topics, and script keywords. Set `COVER_ART_PATH` explicitly only to reuse supplied artwork; an invalid path fails the run.
- Saves a tidy, inspectable week-named folder under `data/artifacts/`: `script/`, `sources/`, `audio/`, `cover-art/`, `podcast-title.txt`, and `description.txt` (one episode line followed by the covered article links).
- Records completed generations in the committed `generated-episodes.json` manifest and checks issue content hashes against it before spending time on another generation.
- Supports bypass runs with `bypass: true` or the CLI `--bypass` flag when you want to rerun the same ingredients.

No mystery meat, no external database, no giant platform to wrestle: just articles in, audio out.

## Get it humming

```bash
npm install
cp .env.example .env
# Set OPENROUTER_API_KEY if needed and remove unused lines to keep the defaults.
npm run dev
```

Open http://localhost:3000.

For scripts, narration, and cover art, the app reads the OpenRouter key from the sibling `book-to-podcast/.env` by default. It accepts both `OPENROUTER_API_KEY` and the books project's `OPEN_ROUTER_API_KEY` spelling. Set either key in the environment to override the file, or use `OPENROUTER_ENV_FILE` to point at another copy of the shared file. For Docker, supply the key in the service environment or mount the shared file and set `OPENROUTER_ENV_FILE` to its container path.

- `OPENROUTER_TEXT_MODEL` defaults to `openai/gpt-5`. Model overrides must support JSON mode.
- `OPENROUTER_IMAGE_MODEL` defaults to `openai/gpt-image-2.5-flare`. Model overrides must support the dedicated OpenRouter Images API. Set `COVER_ART_PATH` to reuse existing artwork.
- `OPENROUTER_TTS_MODEL` and `OPENROUTER_TTS_VOICE` default to Gemini 3.8 Flash TTS and Zephyr. When changing models, choose a compatible voice. Gemini uses WAV input to FFmpeg. Other model overrides must support MP3 output from OpenRouter.
- `OPENROUTER_TTS_CHUNK_GAP_SECONDS` defaults to 0.2 seconds of silence between synthesized chunks.
- `FFMPEG_PATH` defaults to `ffmpeg`.
- `MIN_SCRIPT_WORDS` defaults to 2,250 spoken words, which is about 15 minutes at 150 words per minute.

Optional settings are documented in `.env.example`.

## Make an episode from the terminal

```bash
npm run run -- --source javascript-weekly --issue 803
npm run run -- --source this-week-in-react --url https://thisweekinreact.com/newsletter/298
npm run run -- --source both
```

Runs finish after saving the local episode files. Upload them manually in Spotify for Creators (or another podcast host):

- Audio: `audio/audio.mp3`
- Episode artwork: `cover-art/cover.png`
- Title: `podcast-title.txt`
- Show notes and covered article links: `description.txt`

These files are saved together under `data/artifacts/<week>/`. No podcast-host credentials are required, and generation does not upload or publish anything.

For `--source both`, repeated `--url` values are assigned in feed order: the first to JavaScript Weekly and the second to This Week in React. Omit them to use the latest issue from each feed.

For an exact issue, prefer `--url`; newsletter URL formats can change. You can also feed in multiple issues in one run:

```bash
npm run run -- \
  --source javascript-weekly \
  --url https://javascriptweekly.com/issues/803 \
  --url https://javascriptweekly.com/issues/802 \
  --bypass
```

Script requests use `OPENROUTER_TEXT_TIMEOUT_MS` and `OPENROUTER_TEXT_MAX_RETRIES`, which default to 120,000 milliseconds and one retry. Check `script.openrouter.failed` for connection and API errors.

`generated-episodes.json` is updated after a complete episode has finished. Commit and push that manifest update with the generated episode if future runs should be prevented on other machines too. Use `--bypass` only when intentionally regenerating the same issue.

## Bypass mode: second takes welcome

The bypass option deliberately ignores duplicate rejection while retaining the same input and artifact recording. Use the UI checkbox or:

```bash
npm run run -- --source javascript-weekly --issue 803 --bypass
npm run run -- --source this-week-in-react --url https://thisweekinreact.com/newsletter/298 --bypass
npm run run -- --source javascript-weekly --url https://javascriptweekly.com/issues/803 --url https://javascriptweekly.com/issues/802 --bypass
```

## Docker

The app is intentionally file-backed, so it can run in a single container. The included Docker files are ready for the next step once the provider flow is stable; the application itself has no external database requirement.

## Where the beat stops

The pipeline finishes with local audio, custom episode artwork, script, and source metadata. Review the episode, then upload the saved files to your podcast host manually.
