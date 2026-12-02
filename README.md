# Cloudberry

A clean, minimalist **Snoopy White-to-Sky-Blue** music streaming application for **iOS**, **Android**, and **Web** built with **React Native**, **Expo SDK 58**, **Expo Router**, **Reanimated 4**, and **Expo Audio**.

## Features

- **Your Two Spotify Playlists Synced (82 Songs)**:
  - `✩ 🌊‧₊.  ๋𓂃 ⋆ ‧ 🫧` (58 tracks)
  - `Thought daughter` (24 tracks)
  - Includes official album art, synchronized LRCLIB karaoke lyrics, and an integrated **Official Spotify Full-Track Player** inside Now Playing & playlist views.
- **Minimalist Snoopy White-to-Sky-Blue Aesthetic**:
  - Soft `#FFFFFF → #DCF0FF → #8CC8FA` ombré canvas with classic Peanuts Snoopy artwork (`snoopy-sleep`, `snoopy-dance`, `snoopy-hug`, `snoopy-think`).
  - Smooth hover lift, cursor feedback, and spring press animations across Web, iOS, and Android.
- **Interactive Player & Audio Studio**:
  - Frosted-white **MiniPlayer** with horizontal swipe-to-skip and live sky-blue progress bar.
  - Drag-down **Now Playing** sheet with 3 visual modes (**Cover Art** with double-tap-to-like burst, **Spinning Vinyl + Visualizer**, and **Dancing Snoopy Stage**), tap/pan scrubbing, Audio Studio (speed, A-B loop, sleep timer, 5-band EQ), and Queue management.

## Running on iOS, Android & Web

```bash
npx expo start --clear
```

## Verification Commands

```bash
npx tsc --noEmit
npx expo lint
npx expo config --type public
```
