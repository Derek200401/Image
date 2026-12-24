const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
// Para maging https ang mga link sa likod ng Railway proxy
app.set('trust proxy', true);
const MEDIA_DIR = path.join(__dirname, 'media');

// Siguraduhing existing ang folder
if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.mkv', '.m4v'];
const ALL_EXT = [...IMAGE_EXT, ...VIDEO_EXT];

// Helper: list lahat ng media files
function listMedia() {
  return fs.readdirSync(MEDIA_DIR)
    .filter(f => ALL_EXT.includes(path.extname(f).toLowerCase()))
    .map(f => {
      const ext = path.extname(f).toLowerCase();
      const stat = fs.statSync(path.join(MEDIA_DIR, f));
      return {
        name: f,
        // ?v= para hindi magamit ng browser ang lumang naka-cache na file
        url: `/media/${encodeURIComponent(f)}?v=${stat.size}`,
        type: VIDEO_EXT.includes(ext) ? 'video' : 'image',
        isGif: ext === '.gif',
        size: stat.size
      };
    });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

// Serve raw media (may Range support na ito for video streaming)
app.use('/media', express.static(MEDIA_DIR, {
  setHeaders: (res) => {
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
  }
}));

// API: list files
app.get('/api/files', (req, res) => {
  try {
    res.json(listMedia());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Preview page: ito yung link na ibabahagi mo
// (video/image lang ang makikita, may OG meta tags)
app.get('/view/:filename', (req, res) => {
  const filename = path.basename(req.params.filename); // iwas path traversal
  const fullPath = path.join(MEDIA_DIR, filename);

  if (!fs.existsSync(fullPath)) {
    return res.status(404).send('File not found');
  }

  const ext = path.extname(filename).toLowerCase();
  const isVideo = VIDEO_EXT.includes(ext);
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const mediaUrl = `${baseUrl}/media/${encodeURIComponent(filename)}`;
  const viewUrl  = `${baseUrl}/view/${encodeURIComponent(filename)}`;

  // OG tags para sa rich preview sa Discord / Telegram / Chrome
  const ogMeta = isVideo ? `
    <meta property="og:type" content="video.other" />
    <meta property="og:video" content="${mediaUrl}" />
    <meta property="og:video:secure_url" content="${mediaUrl}" />
    <meta property="og:video:type" content="video/${ext.replace('.', '')}" />
    <meta name="twitter:card" content="player" />
    <meta name="twitter:player" content="${viewUrl}" />
  ` : `
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${mediaUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${mediaUrl}" />
  `;

  const src = `/media/${encodeURIComponent(filename)}?v=${fs.statSync(fullPath).size}`;
  const title = escapeHtml(filename);
  // Walang "muted": may tunog ang video
  const body = isVideo
    ? `<video src="${src}" controls autoplay playsinline></video>`
    : `<img src="${src}" alt="${title}" />`;

  res.send(`<!DOCTYPE html>
<html lang="tl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} · Wanito Server</title>
  <meta property="og:site_name" content="Wanito Server" />
  <meta property="og:title" content="${title}" />
  <meta property="og:url" content="${viewUrl}" />
  ${ogMeta}
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap" />
  <link rel="stylesheet" href="/style.css" />
</head>
<body class="view">
  <header><a class="brand" href="/">Wanito Server</a><span class="count">${title}</span></header>
  <main class="stage">${body}</main>
</body>
</html>`);
});

// Gallery page
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});