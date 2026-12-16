# Audio credits: WWII combat prototype

One recording is used. Everything else that is heard (weapons, impacts, the reload, hits) is synthesised in the browser by
`src/proto/ww2-sound.js`, in the style of the Dropship game's `src/audio.js`, and uses no recordings.

## `field.mp3`: the ambience

| | |
|---|---|
| Recording | *Gunfire at Kootwijk*: artillery on an army range, recorded in a forest full of chaffinches, 4 June 2002 |
| Author | stuartfisher60 (radio aporee) |
| Licence | Public Domain Mark 1.0, set by the recordist |
| Page | Internet Archive, item `aporee_66300_76660` (licence read on the item's page, 16 December 2026) |
| Excerpt | 0 to 131 s of 136 s |

**Processing.** The two channels summed to mono, then split into two bands and only those two kept: below 180 Hz (the
distant guns) and above 2.3 kHz (the birdsong). The band between, where a human voice sits, is removed: measured against
the original, 300 Hz to 1 kHz is down 41 dB and 1 to 1.9 kHz is down 19 dB. This was done because the owner heard "people"
in the first version; a pitch tracker found no voiced speech in the recording (0.1% of frames, one blip near 30 s), but it
does contain repeated calls between 0.5 and 1.4 kHz that could not be identified from a spectrogram, and they are now gone.
The upper band is raised 5 dB; then +5 dB overall with a limiter at 0.9, a 0.5 s fade in and a 1 s fade out, 32 kHz mono,
MP3 at 48 kbit/s. Filters: four cascaded 2-pole sections each side (`ffmpeg` 6.1 `lowpass` / `highpass`).

Nobody had listened to the result when this was written.

## Removed, and why

| Was | Source | Why it went |
|---|---|---|
| `step1.mp3` to `step10.mp3`, footsteps | *Panketal, Germany: Walking* (radio aporee `aporee_58394_66995`) | A recording of a person walking where "people pass by"; played on every stride it put people into the mix. Footsteps are now silent |
| `click1.mp3` to `click4.mp3`, handling clicks | *Rifle, M16A1, Part 2: Field Expedients*, US Army, 1968 | From a narrated film; could not be shown to be free of the narrator. Reload sounds are now synthesised |
| `rifle1.mp3` to `rifle8.mp3`, `burst1.mp3` to `burst4.mp3` | *Rifle 5.56mm, XM16E1, Operation and Cycle of Functioning*, US Army, 1966 | Slowed M16 shots from an optical film track; the owner found the gunfire wrong. Weapons are now synthesised |

## Not present

- Footsteps, kit movement, wheat or water: silent.
- Voices: none, on purpose.

Size of the audio in the page: 0.79 MB.
