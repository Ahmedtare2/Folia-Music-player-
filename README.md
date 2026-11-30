<p align="center">
  <img src="./android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png" alt="Folia" width="120" />
</p>

<h1 align="center">Folia Music Player</h1>

<p align="center">
  Full-screen lyrics that move with the music. Built for Android, Windows and iPhone, with first-class Arabic.
</p>

<p align="center">
  <a href="../../releases/latest">Download</a> ·
  <a href="https://ahmedtare2.github.io/Folia-Music-player-/">iPhone / web app</a> ·
  <a href="#build-it-yourself">Build it yourself</a>
</p>

---

## What this is

Folia Music Player is my fork of [Folia](https://github.com/chthollyphile/folia-major) (folia-major), a music player that turns lyrics into a full-screen show. This fork is rebased onto upstream **0.8.2** and adds an Android app, an Android native audio engine, a better equalizer, offline video export, extra visualizer styles and careful Arabic lyric rendering.

One codebase, three ways to run it:

| Platform | How you get it |
| --- | --- |
| **Android** | Signed APK in the latest [Release](../../releases/latest) |
| **Windows 10/11 (64-bit)** | Installer `.exe` in the same Release |
| **iPhone / any browser** | Web app on GitHub Pages, installable to the home screen |

## Features

### Lyrics and visualizers
- **20 lyric styles**, each a full-screen scene with its own settings: the original set plus Hanabi (fireworks), Machi (town dioramas), Metaphor (ink and halftone), Nebbia (writing on a fogged window), FILMGATE and ASTRAL (3D scenes).
- Word-by-word timing: lyric files with per-word timing (`.lrc`, `.ttml`, `.qrc`, `.yrc`, `.krc`, `.vtt`) animate word by word. Sustained words build up and release instead of popping.
- Interlude dots when the singer pauses.
- Opening splash with the four-block "F" mark.

### Arabic done properly
- Arabic is drawn **one whole word at a time**, so letters stay joined and nothing is clipped or split.
- Right-to-left lines lay out and highlight right to left in every style.
- Three Arabic test suites run on every build and must pass.

### Library and playback
- Local music library plus online sources (NetEase, QQ Music, KuGou, Navidrome and others in the upstream list).
- Automatic lyric and cover matching, with QQ and KuGou lyric fetch going through the Android bridge. You can fix a wrong match by hand.
- **A to Z side rail** for the library: Latin A to Z, then Arabic alif to ya, then #.
- Next-song preloading and caching for fast skips.
- Performance self-test.

### Sound
- **10-band equalizer** with a **preamp** and a **limiter**, shared by both audio engines.
- **Native audio engine (Android)**: plays through Android's own ExoPlayer with the equalizer, preamp and limiter running inside it. Switch between Standard and Native in the EQ window at any time; the song carries on from the same position. It plays MP3, FLAC, AAC/M4A, OGG, Opus and WAV directly, and converts ALAC, AIFF, WMA and APE on the way in.
- Things to know about Native mode: output is 16-bit (24-bit files are reduced to 16-bit; the equalizer math itself runs in double precision), the visualizer is not beat-reactive yet, and the web effects (punch, width, space) do not run there. Automix and stem separation stay on the Standard engine.

### Video export
- Export a lyric video to MP4 (H.264 + AAC) from Android or Windows: 16:9, 9:16, 1:1, 4:5, 4:3 or 21:9, at 2K60, 4K30 or 4K60, for the whole song or a chosen section.
- Windows: Settings, Remote Control, Offline video export. Some in-page styles cannot be exported.

### Desktop (Windows)
- Everything above in a packaged desktop app, built from the same source on every release.
- Folium mods (Settings, Mods): extra lyric animations, backgrounds and commands. Mods are community code, so install only ones you trust.

### iPhone
- No App Store needed. Open the web app in Safari, tap Share, then **Add to Home Screen**. It opens full screen like an app.
- Updates itself: the site is rebuilt and republished after every successful Android build.

## Visualizer styles

Every lyric style has a short preview clip in [`media/styles/`](media/styles). Tap Watch to play it right here on GitHub. The in-app names match this list (Cover, Lyrics, Visualizer tabs in the player, or the grid button for all styles).

| Style | Preview |
| --- | --- |
| Cadenza | [Watch](media/styles/cadenza.mp4) |
| Cappella | [Watch](media/styles/cappella.mp4) |
| Claddagh | [Watch](media/styles/claddagh.mp4) |
| Classic | [Watch](media/styles/classic.mp4) |
| Diorama | [Watch](media/styles/diorama.mp4) |
| Nebbia | [Watch](media/styles/nebbia.mp4) |
| Fume | [Watch](media/styles/fume.mp4) |
| Hanabi | [Watch](media/styles/hanabi.mp4) |
| Lumiere | [Watch](media/styles/lumiere.mp4) |
| FILMGATE | [Watch](media/styles/filmgate.mp4) |
| ASTRAL | [Watch](media/styles/astral.mp4) |
| Machi | [Watch](media/styles/machi.mp4) |
| Metaphor | [Watch](media/styles/metaphor.mp4) |
| Monet | [Watch](media/styles/monet.mp4) |
| Partita | [Watch](media/styles/partita.mp4) |
| Pendolo | [Watch](media/styles/pendolo.mp4) |
| Sonnet | [Watch](media/styles/sonnet.mp4) |
| Still | [Watch](media/styles/still.mp4) |
| Tempera | [Watch](media/styles/tempera.mp4) |
| Tilt | [Watch](media/styles/tilt.mp4) |

## Install

**Android**
1. Open the latest [Release](../../releases/latest) on your phone.
2. Download the `Folia-...-android-release.apk` file and open it.
3. Allow installs from your browser if Android asks. Updates install over the old app because every build is signed with the same key.

**Windows**
1. Download `Folia-Setup-....exe` from the same Release and run it.

**iPhone**
1. Open https://ahmedtare2.github.io/Folia-Music-player-/ in Safari.
2. Share, then Add to Home Screen.

## Build it yourself

You can build everything from a phone browser with GitHub Actions. No computer is needed.

1. Put your source zip in the repo root, named exactly `folia-android-source.zip`, with the files at the top level of the zip (no extra folder).
2. Commit it. The **Import Source ZIP and Build Android Release & Debug APKs** workflow runs, builds a signed release APK and a debug APK, and publishes them to the `android-release-latest` Release.
3. The Windows installer and the iPhone web app build automatically after it finishes.
4. For stable, update-compatible signing, add the four `ANDROID_KEYSTORE_*` / `ANDROID_KEY_*` secrets described in [PHONE_SETUP.md](PHONE_SETUP.md).

On a computer:

```bash
npm install
npm run dev              # web app
npm run build:android:web && npm run android:sync   # Android assets
npm test                 # unit tests
```

Node 24 or newer is required.

## Credits

Folia is by [chthollyphile](https://github.com/chthollyphile/folia-major) and its contributors. This fork keeps their license (see [LICENSE](LICENSE)) and adds the Android app, native audio engine, equalizer work, video export, Arabic handling and extra styles.

Bugs and ideas: open an [issue](../../issues).
