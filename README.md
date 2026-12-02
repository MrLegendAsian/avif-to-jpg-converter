# PixelShift — AVIF to JPG Converter

A self-hostable bulk AVIF-to-JPG web converter built with Next.js, Sharp/libvips and JSZip.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally (Windows PowerShell)

```powershell
npm install
npm run dev
```

Open http://localhost:3000

## Production build

```powershell
npm run build
npm start
```

## Features

- Multi-file AVIF upload
- Drag-and-drop upload
- JPEG quality control
- ZIP download
- Server-side format validation
- File-count, file-size, total-size and pixel-count limits
- No intentional permanent image storage

## Current MVP limits

- 20 images per request
- 15 MB maximum per image
- 100 MB maximum combined upload
- 40 megapixels maximum per image

This MVP buffers uploads, converted outputs and the ZIP in server memory. It is suitable for a small initial deployment, not very large concurrent workloads. For high-volume production, move uploads/results to object storage and process jobs through a queue with bounded worker concurrency.

## Deploy from GitHub

GitHub is used to store and version the source code. It does not execute the Sharp conversion API through GitHub Pages.

Use a Node.js hosting provider that can deploy directly from your GitHub repository (for example, Render's Node web service). Configure:

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Runtime: Node.js 20.9+

Do not deploy this project as a static GitHub Pages site: `/api/convert` requires a Node.js server.

## Privacy

The application does not write uploaded images to a permanent application folder or database. Files are held in server memory while the request is processed. Hosting providers may have their own request logs and infrastructure policies; publish an appropriate privacy notice before making the site public.
