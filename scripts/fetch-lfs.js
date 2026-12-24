// Git LFS ang mga video sa repo, at maliit na "pointer" text lang ang dumarating
// sa Railway build. Dina-download nito ang totoong file kapalit ng pointer.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MEDIA_DIR = path.join(__dirname, '..', 'media');
const { RAILWAY_GIT_REPO_OWNER: owner, RAILWAY_GIT_REPO_NAME: name } = process.env;
const REPO = owner && name ? `${owner}/${name}` : 'Derek200401/Image';

function readPointer(file) {
  if (fs.statSync(file).size > 1024) return null;
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^version https:\/\/git-lfs[\s\S]*?oid sha256:([0-9a-f]{64})\s+size (\d+)/);
  return m && { oid: m[1], size: Number(m[2]) };
}

async function download(file, pointer) {
  const type = 'application/vnd.git-lfs+json';
  const batch = await fetch(`https://github.com/${REPO}.git/info/lfs/objects/batch`, {
    method: 'POST',
    headers: { Accept: type, 'Content-Type': type },
    body: JSON.stringify({ operation: 'download', transfers: ['basic'], objects: [pointer] })
  });
  if (!batch.ok) throw new Error(`GitHub LFS ${batch.status} para sa ${REPO}`);
  const object = (await batch.json()).objects[0];
  if (!object.actions) throw new Error(object.error?.message || 'walang download link');

  const { href, header } = object.actions.download;
  const res = await fetch(href, { headers: header });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (crypto.createHash('sha256').update(data).digest('hex') !== pointer.oid) {
    throw new Error('hindi tugma ang checksum');
  }
  fs.writeFileSync(file, data);
}

async function main() {
  if (!fs.existsSync(MEDIA_DIR)) return;
  for (const entry of fs.readdirSync(MEDIA_DIR)) {
    const file = path.join(MEDIA_DIR, entry);
    if (!fs.statSync(file).isFile()) continue;
    const pointer = readPointer(file);
    if (!pointer) continue;
    await download(file, pointer);
    console.log(`Na-download: ${entry} (${pointer.size} bytes)`);
  }
}

main().catch((e) => {
  console.error('Hindi ma-download ang LFS file:', e.message);
  process.exit(1);
});
