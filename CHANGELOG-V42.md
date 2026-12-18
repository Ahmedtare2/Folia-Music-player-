# v42: Tune (调谐) style, ported from Folia 0.8.4

Brought over from upstream 0.8.4 without moving the app off its 0.8.2 base:

- The Tune style, in full: pixel lyrics drifting over ASCII-art scenes, a little character on the
  horizon that nods and steps on the beat, jumps on the downbeat of loud passages and strums when it
  holds a guitar, idle animations between songs, and props that appear on certain keywords.
- Its settings panel: character and scenery, scene choice (auto, flight, hills, room, snow), keyword
  colours, and the font credit line.
- The beat effect it needs ("Beat Dance"), so the character reacts to the beat grid the app already
  detects, and falls back to bass onsets when there is no beat table.
- The style is first in the picker, as upstream has it. Default style is unchanged.

Not in this build (these need the full 0.8.4 rebase): the rewritten music-source layer, the new
local-library lyric matching pipeline, and the local metadata fill.
