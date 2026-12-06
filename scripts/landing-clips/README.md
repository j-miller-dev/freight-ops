# Landing page clips

`record.mjs` re-makes the GIFs in `public/landing/` by driving the real app
with Playwright, from fictional demo data only.

1. Use a throwaway database (the `e2e` one is fine), then:
   `php artisan migrate:fresh --seed && php artisan demo:refresh`
2. Serve it: `FREIGHT_SIMULATE_SCANS=true php artisan serve --port=8770`
   (same DB env vars), with `npm run build` done.
3. `PW_CHROMIUM_PATH=/usr/bin/chromium node scripts/landing-clips/record.mjs [clip ...]`

Needs `ffmpeg` and ImageMagick (`magick`). Playwright wants its own ffmpeg at
`~/.cache/ms-playwright/ffmpeg-*/ffmpeg-linux`; a symlink to the system one works.
Clip steps live in `clips.mjs`; edit them and re-run one clip by name.
