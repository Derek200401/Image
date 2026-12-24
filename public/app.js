const gallery = document.getElementById('gallery');
const count = document.getElementById('count');
const player = document.getElementById('player');
const playerBody = document.getElementById('playerBody');
const playerName = document.getElementById('playerName');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function formatSize(b) {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}

function openPlayer(file) {
  const media = file.type === 'video'
    ? el('video', { src: file.url, controls: true, playsInline: true })
    : el('img', { src: file.url, alt: file.name });
  playerName.textContent = file.name;
  playerBody.replaceChildren(media);
  player.showModal();
  // Galing sa click ng user, kaya puwedeng tumugtog nang may tunog
  if (file.type === 'video') media.play().catch(() => {});
}

document.getElementById('close').onclick = () => player.close();
player.onclick = (e) => { if (e.target === player) player.close(); };
player.onclose = () => playerBody.replaceChildren();

function card(file) {
  const isVideo = file.type === 'video';
  // #t=0.1 para may lumabas na unang frame bilang thumbnail
  const thumbMedia = isVideo
    ? el('video', { src: file.url + '#t=0.1', preload: 'metadata', muted: true, playsInline: true, tabIndex: -1 })
    : el('img', { src: file.url, alt: '', loading: 'lazy' });

  const thumb = el('button', { type: 'button', className: 'thumb', ariaLabel: 'Buksan ang ' + file.name }, thumbMedia);
  if (isVideo) thumb.append(el('span', { className: 'play' }));
  thumb.onclick = () => openPlayer(file);

  const viewUrl = `${location.origin}/view/${encodeURIComponent(file.name)}`;
  const copy = el('button', { type: 'button', className: 'btn filled' }, 'Kopyahin ang link');
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(viewUrl);
      copy.textContent = 'Nakopya na';
      setTimeout(() => { copy.textContent = 'Kopyahin ang link'; }, 1500);
    } catch {
      prompt('Kopyahin ang link:', viewUrl);
    }
  };

  const kind = file.isGif ? 'GIF' : isVideo ? 'Video' : 'Larawan';
  return el('article', { className: 'card' },
    thumb,
    el('div', { className: 'info' },
      el('div', { className: 'name', title: file.name }, file.name),
      el('div', { className: 'meta' }, `${kind} · ${formatSize(file.size)}`),
      el('div', { className: 'actions' },
        copy,
        el('a', { className: 'btn', href: file.url, download: file.name }, 'I-download'))));
}

async function load() {
  try {
    const res = await fetch('/api/files');
    if (!res.ok) throw new Error(res.status);
    const files = await res.json();
    count.textContent = `${files.length} file`;
    gallery.replaceChildren(...(files.length
      ? files.map(card)
      : [el('p', { className: 'empty' }, 'Wala pang laman. Maglagay ng file sa media folder sa GitHub.')]));
  } catch {
    gallery.replaceChildren(el('p', { className: 'empty' }, 'Hindi ma-load ang mga file. I-refresh ang page.'));
  }
}

load();
