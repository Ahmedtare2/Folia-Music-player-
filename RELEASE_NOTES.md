## Folia Music Player 0.8.2

The biggest update so far. The app is rebased onto upstream Folia **0.8.2**, and Android gets its own audio engine.

### Download
| Platform | File |
| --- | --- |
| Android | `Folia-...-android-release.apk` (signed, installs over the old version) |
| Windows 10/11 64-bit | `Folia-Setup-....exe` |
| iPhone | Open https://ahmedtare2.github.io/Folia-Music-player-/ in Safari, then Share, then Add to Home Screen |

### New
- **New player page (phone).** The album cover now runs edge to edge from the top of the screen and fades into the controls. The lyric line under the cover is gone; tap the cover or the Lyrics tab for lyrics.
- **Native audio engine (Android).** Plays through Android's ExoPlayer with Folia's equalizer, preamp and limiter built in. Switch Standard or Native in the EQ window and the song carries on from the same spot. Plays MP3, FLAC, AAC/M4A, OGG, Opus and WAV directly, and converts ALAC, AIFF, WMA and APE.
- **Crossfade and Automix timing on the Native engine (Android).** With Native selected, songs now blend into each other in the background too: the next song starts under the end of the current one, with the overlap length, start points and tempo match planned by Automix. Automix blends on the Native engine last 10 to 14 seconds. Stems, performance mode, band blend and echo are still Standard-engine only.
- **Player page controls** spread across the lower half: title with star and menu, progress bar with a Lossless badge for lossless files, transport, a volume slider, and a bottom row for lyrics, shuffle, repeat, Automix, equalizer and queue.
- **Metaphor: Arabic word sweep.** New switch in the Metaphor style settings (Ink group). With it on, each Arabic word fills in as it is sung, from its first letter at the right to its last at the left, letters staying joined. Off by default.
- **Better equalizer.** New preamp slider and limiter, smoother bass filters, a corrected EQ curve. Works on both engines.
- **Offline video export** on Android and Windows: MP4, 2K60 / 4K30 / 4K60, six aspect ratios, pick any section of the song.
- **A to Z library rail** with Latin letters, then Arabic alif to ya, then #.
- **20 lyric styles**, including Hanabi, Machi, Metaphor, Nebbia, FILMGATE and ASTRAL (3D).
- **New Android icon**, the same four-block "F" as the desktop app, and the animated "F" opening splash.
- **iPhone web app** and **Windows installer** are built automatically from the same source.

### Arabic
- Arabic lyrics are drawn a whole word at a time, so letters stay joined and nothing is clipped.
- Right-to-left lines lay out and highlight right to left in every style.

### Fixed
- Seeking in Native mode jumped back to the start. The seek position was reaching the player as 0. Fixed.
- Switching to Native restarted the song from the beginning. Now it keeps the position.
- Skipping to the next song in Native mode left it paused. Now it plays.
- The Native equalizer was skipped by the audio pipeline and did nothing. It now runs.
- Faster next-song loading (preloading and caching).
- Many upstream fixes from 0.8.2.

### Good to know
- Native mode outputs 16-bit audio, so 24-bit hi-res files are reduced to 16-bit. The equalizer math itself runs in double precision.
- In Native mode the visualizer is not beat-reactive yet and the web effects (punch, width, space) are off. Automix and stem separation use the Standard engine.
- Install steps and build-it-yourself guide: see the [README](../blob/main/README.md).

Based on [Folia](https://github.com/chthollyphile/folia-major) by chthollyphile and contributors.
