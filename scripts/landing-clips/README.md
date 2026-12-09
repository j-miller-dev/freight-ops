# Landing page clips

`record.mjs` re-makes the clips in `public/landing/` by driving the real app
with Playwright, from fictional demo data only.

1. Use a throwaway database (the `e2e` one is fine), then:
   `php artisan migrate:fresh --seed && php artisan demo:refresh`
2. Serve it: `FREIGHT_SIMULATE_SCANS=true php artisan serve --port=8770`
   (same DB env vars), with `npm run build` done.
3. `PW_CHROMIUM_PATH=/usr/bin/chromium node scripts/landing-clips/record.mjs [clip ...]`

Needs `ffmpeg`. Playwright wants its own ffmpeg at
`~/.cache/ms-playwright/ffmpeg-*/ffmpeg-linux`; a symlink to the system one works.
Clip steps live in `clips.mjs`; edit them and re-run one clip by name.

## What comes out

MP4s at the recorded 1280x720, so text stays readable on a big monitor. They
are much smaller than GIFs and respect a visitor's "reduce motion" setting.

`preview.jpg` is the picture a shared link shows (1200x630). It was made from a
frame of `dg.mp4` on a teal background with ImageMagick; remake it the same way if
the look of the app changes much.
