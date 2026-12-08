# Music / Human Engineering — Ultra-Luxury Kinetic Web Experience

A single-page editorial exhibition built from the 19-slide deck `MFM3.pptx`.
All copy, stills, audio and video come from the original `.pptx` media; nothing was
recreated or substituted.

## Run locally

```powershell
python serve.py 8000
```

Then open <http://127.0.0.1:8000/index.html>.

The site opens in **presentation mode** by default — a full-screen, one-slide-at-a-time
deck. To start the server so other devices on your Wi-Fi can open it:

```powershell
python serve.py 8000 0.0.0.0
```

Then use your PC's LAN address, e.g. <http://192.168.1.10:8000/index.html>.

`serve.py` is a tiny static server **with HTTP Range support**. This matters: Python's
default `http.server` ignores `Range` headers, so the browser cannot seek the large
MP4s to their PowerPoint trim points.

You can also open `index.html` directly, but range/seek behaviour depends on the browser.

## One-file version (send to a device)

`MFM3-presentation-standalone.html` (~6 MB) is a **single self-contained file**: all
CSS, JavaScript, GSAP, images, audio and video are embedded, and the large films are
pre-trimmed and compressed. Send that one file to a phone/tablet and open it in a
browser — no server, no Wi-Fi, no internet needed.

Rebuild it after editing the site with:

```powershell
python build_standalone.py
```

(Requires `pip install pillow imageio-ffmpeg`.)

> Tip: some chat apps open `.html` attachments in a text viewer. Choose **Open with
> Chrome / Safari** (or save to Files first, then open) to get the real presentation.

## Presentation mode (default)

The exhibition is a **13-slide kiosk deck**. Nothing scrolls: each press of **Space**
runs a different, layered GSAP transition to the next full-screen slide.

| Control | Action |
|---|---|
| `Space` / `→` / `↓` / `PageDown` | next slide |
| `Shift+Space` / `←` / `↑` / `PageUp` | previous slide |
| `Home` / `End` | first / last slide |
| `F` | toggle fullscreen |
| swipe left/right, or tap the left/right edge | next / previous on touch devices |
| on-screen `←` `⛶` `→` buttons | previous / fullscreen / next |

The first Space press also requests fullscreen (browser permission permitting).
Seven transition variants rotate through the deck: a diagonal gold clip-path sweep,
an iris reveal with a light bloom, a six-slice vertical wipe, a 3D `rotateY` flip,
a clip-path curtain wipe, a zoom-blur flash, and a circular tunnel reveal. Each slide
has its own choreographed entrance, and the two kinetic interstitials animate their
letterforms, grid and light sweep. Only the active slide's video/audio plays.

The header **SCROLL MODE** button switches back to the original scroll-driven editorial
site (persisted in `localStorage` as `exhibition-mode`). Click **PRESENT MODE** to return.

## Stack

- HTML5 + modern CSS (custom properties, Grid/Flexbox, CSS 3D transforms)
- Vanilla JS with GSAP 3.12.5, ScrollTrigger, Flip and CustomEase (CDN)
- Web Audio API for the reactive vinyl/waveform players
- No build step, no npm install

If the GSAP CDN is unavailable, the page still renders and remains fully readable;
the intro simply skips and scroll/Web Audio interactions continue to work.

## Media / trim fidelity

PowerPoint stores `p14:trim st` and `p14:trim end` as **amounts removed from the start
and end** of the source (milliseconds), not as absolute in/out points. The JS converts
them to real playback windows at `loadedmetadata`, using the actual video duration:

| Slide | Source | Trim in PPTX | Playback window |
|---|---|---|---|
| 7 | `media2.mp4` | none | full clip, looping |
| 10 | `media5.mp4` | `st=35858`, `end=154646.2708` | 35.858s → 52.088s |
| 11 | `media6.mp4` | `st=20908`, `end=119642.3541` | 20.908s → 37.169s |
| 14 | `media7.mp4` | `st=183282`, `end=162849` | 183.282s → 219.003s |

Videos load lazily via `IntersectionObserver`, play muted within their trim window,
wrap back to the trim-in point, pause when off-screen, and expose a play/pause control.
The heavy files (media5–7) are only fetched when their section approaches the viewport.

## Structure

- `index.html` — all 19 slides mapped to scenes, interstitials and credits
- `styles.css` — editorial design system, responsive layout, reduced-motion support
- `main.js` — preloader, scroll timelines, trimmed-video controller, audio widgets, Flip toggle
- `presentation.js` — full-screen deck controller: keyboard/swipe navigation, seven
  complex GSAP transitions, per-slide entrances, particle field, fullscreen and mode switching
- `assets/media/` — all 31 media parts extracted from the deck
- `deck_report.txt`, `deck_text_full.txt` — extracted text/media inventory for reference

`assets/media/model3d1.glb` is preserved from the source deck but is not displayed
(the site uses advanced CSS 3D transforms instead of a 3D viewer).

## Verification

Checked in Chromium: no console errors; Lighthouse 100/100 for accessibility,
best practices and SEO; trim loops, Flip layout switch, chapter navigation and
both audio decks exercised successfully.

Presentation mode was verified across all 13 slides: exactly one slide visible at a
time, progress/counter synced, Space / Shift+Space navigation, both kinetic
interstitials, scroll-mode round trips, and short-viewport layout fit.
