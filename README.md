# HNEDatasaver — YouTube Default Quality (MV3)

Forces a preferred default playback quality on YouTube (e.g., 360p data saver or 1080p HD).
- Popup to pick quality
- Badge shows chosen default (360/720/1080/4K/AUTO)
- Minimal permissions: storage + youtube.com host

## Load unpacked
chrome://extensions → Developer mode → Load unpacked → select this folder.

## Pack ZIP
zip -r dist/hnedatasaver-1.0.2.zip . -x ".git/*" "dist/*"
