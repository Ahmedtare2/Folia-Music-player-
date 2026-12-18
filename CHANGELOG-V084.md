# Folia 0.8.4 rebase (first build)

Base moved from upstream 0.8.2 to upstream 0.8.4 (Realeco, commit 72aba91). 887 upstream files changed; 39 of them collided with our work and every one was resolved by hand.

## Brought in from 0.8.4
- New style Tune: pixel lyrics over ASCII scenes, a character that reacts to the beat, props on keywords, its own settings panel and font.
- Rewritten music-source layer: anonymous lyric fallback across QQ, KuGou and NetEase web endpoints, relay failure reporting, new local lyric match pipeline (prematch, search-stop, metadata fill).
- Local library: tag-first metadata with online fill only for gaps, editable song info on the player page, stop auto-searching after two misses.
- Bravais home and Folia playlist changes.

## Kept from our build
- 20 styles plus Tune, Arabic right-to-left logic in every style.
- Native ExoPlayer engine, EQ with preamp and limiter, Crossfade and Automix blends, media notification cover.
- Player page redesign, A-Z rail, offline video export, Windows .exe and iPhone web targets.
- QQ and KuGou lyric fetch through the Android bridge, now with 0.8.4 relay error reporting.
- Android file import path, cover cache, direct AMLL fallback when there is no NetEase candidate.

## Not re-wired yet in this build
- Scan progress plumbing: "cancel scan" marks the scan cancelled in the UI but lets the import finish, "resume interrupted scans" does nothing (0.8.4 hydrates in the background), the mobile scan panel may show less detail.
- Our old matchLyrics path in localMusicService is gone on purpose: 0.8.4 replaced it, and running both would match twice per song. Our guards survive through shouldRunLocalSongAutomaticMatch.
- The swapped title/artist repair and the OPFS import helpers that lived beside the old import flow are not re-attached yet.
