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

## After recording: turn the GIFs into MP4

The page plays `public/landing/*.mp4`, not GIFs: about a tenth of the size
(eight clips went from 9 MB to under 1 MB) and they respect a visitor's
"reduce motion" setting. `record.mjs` still writes GIFs, so convert and remove them:

```
cd public/landing
for f in *.gif; do
  ffmpeg -y -i "$f" -movflags +faststart -pix_fmt yuv420p \
    -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -crf 27 -preset slow -an "${f%.gif}.mp4"
done
rm -f *.gif
```

`preview.jpg` is the picture a shared link shows (1200x630). It was made from a
frame of `dg.mp4` on a teal background with ImageMagick; remake it the same way if
the look of the app changes much.
