# autel-nano-portrait

Watches an input folder for drone footage and automatically crops it from landscape to portrait (9:16), optimized for Instagram Stories and Reels.

## Requirements

- Node.js 18+
- No FFmpeg installation needed — a binary is bundled via `ffmpeg-static`

## Setup

```bash
npm install
```

## Usage

```bash
npm start
```

Drop video files into the `input/` folder. Cropped files appear in `output/` named `<original>_reels.mp4`.

Files already in `input/` when the watcher starts are processed automatically.

## Source footage

Tested against **Autel Nano+** output. Supported formats:

| Extension | Codec |
|-----------|-------|
| `.mp4`    | H.264 / H.265 |
| `.mov`    | H.264 / H.265 |

Resolutions handled: 4K (3840×2160), 2.7K (2720×1530), 1080p (1920×1080).

## Output spec

| Property   | Value |
|------------|-------|
| Resolution | 1080×1920 |
| Aspect     | 9:16 |
| Codec      | H.264 (High profile) |
| Audio      | AAC 192k |
| Frame rate | 30 fps |
| Container  | MP4 (`faststart`) |

The crop is **center-weighted** — the left and right edges of the landscape frame are trimmed equally.

## Tuning

Edit `index.js` to adjust quality vs. file size:

```js
'-crf', '18',   // 18 = near-lossless, 23 = smaller file, 28 = noticeable quality loss
```
