# Kiosk background library

Each picture needs two files, listed in `src/config/receptionBackgrounds.ts`.

| Full picture (1920x1080) | Thumbnail (480x270) |
| --- | --- |
| `reception-lobby.webp` | `reception-lobby.thumb.webp` |
| `marble-wall.webp` | `marble-wall.thumb.webp` |
| `frosted-office.webp` | `frosted-office.thumb.webp` |
| `blue-corridor.webp` | `blue-corridor.thumb.webp` |
| `garden-atrium.webp` | `garden-atrium.thumb.webp` |
| `charcoal-gold.webp` (Dark Elegant's default) | `charcoal-gold.thumb.webp` |
| `navy-lounge.webp` (Executive's default) | `navy-lounge.thumb.webp` |

- 16:9, WebP, at most about 300 KB for the full picture.
- Keep the centre clear: the receptionist stands there.
- Only add pictures licensed for commercial use. Record the source and licence
  in the entry's `license` field in the manifest.

To add a picture, add both files here and one `entry(...)` line to the manifest.
Set `tone` to `light` or `dark` to match the picture.
