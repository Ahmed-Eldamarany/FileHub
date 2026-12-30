# FileHub

Interface prototype for a file converter web app. No actual file conversion is implemented yet.

## Features

- Full-screen drop zone (also clickable to browse).
- Accepts images (`PNG`, `JPG`, `WEBP`, `GIF`, `BMP`, `SVG`, etc.) and `PDF` files.
- Radial menu with four target format segments: `PNG`, `JPG`, `WEBP`, and `PDF` (excluding the source file's own format).
- Client-side conversion for both **Image ⇄ Image** and **Image ⇄ PDF** (`pdf-lib` and `pdfjs-dist`).
- Center hub showing the file name, file size, and `"Drop here to cancel"`.
- Flat, single-font, single-accent (`#FF4D00`) interface with no gradients or glow.

## How to Run

Requires Node.js.

```bash
npm install
npm start
```

Or directly:

```bash
node server.js
```

Then open [http://localhost:6660](http://localhost:6660) in your browser.

You can override the port with the `PORT` environment variable:

```bash
PORT=8080 node server.js
```
