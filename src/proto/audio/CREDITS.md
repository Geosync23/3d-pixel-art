# Audio credits: WWII combat prototype

Every sound here is a real recording that is in the public domain. Nothing is synthesised. Each file below was cut from one
of four sources; the excerpt and the processing are given so it can be redone. Files were chosen by looking at the picture and
at the waveform and spectrogram, not by ear: nobody had listened to them when this was written.

## Sources

| Source | What it is | Author | Licence | Page |
|---|---|---|---|---|
| A | *Rifle 5.56mm, XM16E1, Operation and Cycle of Functioning* (TF 9-3663), 1966 | US Army | Public domain: work of the US federal government (`PD-USGov-Military-Army`) | Wikimedia Commons, `File:Rifle 5.56mm, XM16E1, Operation and Cycle of Functioning TF9-3663.webm` |
| B | *Rifle, M16A1, Part 2: Field Expedients* (TF 21-3908), 1968 | US Army Pictorial Center | Public domain: work of the US federal government (`PD-USGov-Military-Army`) | Wikimedia Commons, `File:TF 21-3908 - 1968 - Rifle, M16A1 Part 2 Field Expedients.webm` |
| C | *Gunfire at Kootwijk*: artillery on an army range, recorded in a forest full of chaffinches, 4 June 2002 | stuartfisher60 (radio aporee) | Public Domain Mark 1.0, set by the recordist | Internet Archive, item `aporee_66300_76660` |
| D | *Panketal, Germany: Walking*: a walk through Hobrechtsfelde with binaural microphones, 15 May 2022 | oprescu.simina (radio aporee) | Public Domain Mark 1.0, set by the recordist | Internet Archive, item `aporee_58394_66995` |

Sources A and B were taken from the 240p WebM transcodes that Commons serves; their soundtracks are optical film sound, so
they have little above about 5 kHz. Licences were read on each file's own page on 16 December 2026.

## Files

| File | Source | Excerpt (seconds into the source) | What is heard |
|---|---|---|---|
| `rifle1.mp3` to `rifle8.mp3` | A | 72.84, 74.05, 100.03, 101.02, 102.15, 382.30, 383.90, 1116.46; 0.62 s each | One rifle shot outdoors on a range, with silence before it. The rifle is an M16, not a rifle of the 1940s; the game plays these at 0.68 to 0.84 speed to bring them down toward a .30 rifle |
| `burst1.mp3` to `burst4.mp3` | A | 108.94 (0.95 s), 1161.38, 1163.50, 1164.79 (0.85 s each) | A three- or four-round automatic burst from the same rifle. Used, slowed, for the machine gun |
| `click1.mp3` to `click4.mp3` | B | 361.87, 468.79, 469.80, 481.98; 0.07 s each | Small metallic clicks while a soldier strips and assembles a rifle. Used for reloading and kit |
| `step1.mp3` to `step10.mp3` | D | 11.43, 12.05, 12.71, 13.97, 14.56, 15.12, 18.75, 19.39, 20.00, 20.59; 0.27 s each | Single footsteps on a path. Only the steps were taken; no voices |
| `field.mp3` | C | The whole recording, 136 s | Birdsong with artillery in the distance. Cross-faded into itself in the game, so it has no loop point |

## Processing

- Shots, bursts and clicks: mono; cut to start 3 to 4 ms before the first sample above 12% of the peak; 2 ms fade in, squared
  fade out over the last 0.25 to 0.3 s (0.04 s for clicks); normalised to a peak of 0.9 (0.7 for clicks); high-pass at 60 Hz
  (200 Hz for clicks); MP3 at 96 kbit/s, 44.1 kHz.
- Footsteps: the two channels summed to mono; 70 ms before and 200 ms after each step's peak; 30 ms fade in, 60 ms fade out;
  normalised to a peak of 0.7; high-pass at 90 Hz; MP3 at 96 kbit/s.
- `field.mp3`: summed to mono; high-pass at 45 Hz; +3 dB with a limiter at 0.9; 32 kHz; MP3 at 48 kbit/s.

Commands used were `ffmpeg` 6.1 and a short Python script (cut points as listed above).

## Derived at play time, not separate recordings

The game makes three more sounds by cutting and filtering the files above as it plays them (`src/proto/ww2-sound.js`):
the crack of a near miss (the first 70 ms of a rifle shot, above 1.8 kHz, played fast), a round going into earth (a rifle
shot below 520 Hz, played at half speed, 140 ms), and the knock of being hit (a rifle shot below 320 Hz, slower still).

## Silent, because no acceptable recording was found

- The ping of the clip leaving the rifle on the eighth round.
- Ricochets, and rounds striking metal as distinct from stone.
- A rifle or machine gun of the period. Period training films with them exist in the public domain on the Internet Archive
  (for example *Rifle Marksmanship with the M1 Rifle*, US War Department, 1942) but could not be downloaded from the build
  environment used here. They are the first thing to fetch when they can be reached.
- Bullets passing as a recorded sound (the crack is derived, as above).
- Voices: none are used, on purpose.

Total size of the audio: about 0.98 MB.
