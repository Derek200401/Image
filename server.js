const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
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
        url: '/media/' + encodeURIComponent(f),
        type: VIDEO_EXT.includes(ext) ? 'video' : 'image',
        isGif: ext === '.gif',
        size: stat.size
      };
    });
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

// Upload endpoint
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, MEDIA_DIR),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^\w.\-]/g, '_');
    cb(null, safe);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 } // 500MB
});

app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Walang file' });
  const ext = path.extname(req.file.filename).toLowerCase();
  if (!ALL_EXT.includes(ext)) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Hindi supported ang file type' });
  }
  res.json({ ok: true, name: req.file.filename });
});

// ─────────────────────────────────────────────
// PREVIEW PAGE — ito yung link na ibabahagi mo
// Video/image lang ang makikita + OG meta tags
// ─────────────────────────────────────────────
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

  const body = isVideo
    ? `<video src="/media/${encodeURIComponent(filename)}" controls autoplay muted playsinline></video>`
    : `<img src="/media/${encodeURIComponent(filename)}" alt="${filename}" />`;

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${filename}</title>
  <meta property="og:title" content="${filename}" />
  <meta property="og:url" content="${viewUrl}" />
  ${ogMeta}
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{
      width:100%;height:100%;background:#000;
      display:flex;align-items:center;justify-content:center;
      overflow:hidden;
    }
    video,img{
      max-width:100%;max-height:100vh;display:block;
      object-fit:contain;
    }
  </style>
</head>
<body>
  ${body}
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