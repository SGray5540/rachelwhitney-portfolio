/**
 * Edit mode's photo dialog (markup in chrome.ts).
 */
const dialog = document.querySelector<HTMLDialogElement>('[data-photo-editor]')!;
const $ = <T extends Element>(sel: string) => dialog.querySelector<T>(sel)!;
const title = $<HTMLElement>('[data-pe-title]');
const askStep = $<HTMLElement>('[data-pe-step="ask"]');
const detailStep = $<HTMLElement>('[data-pe-step="detail"]');
const thumb = $<HTMLImageElement>('[data-pe-thumb]');
const askText = $<HTMLElement>('[data-pe-ask-text]');
const adjustBtn = $<HTMLButtonElement>('[data-pe-adjust]');
const followLink = $<HTMLAnchorElement>('[data-pe-follow]');
const frame = $<HTMLElement>('[data-pe-frame]');
const image = $<HTMLImageElement>('[data-pe-image]');
const focusDot = $<HTMLButtonElement>('[data-pe-focus]');
const focusHint = $<HTMLElement>('[data-pe-focus-hint]');
const crops = $<HTMLElement>('[data-pe-crops]');
const cropImgs = [...dialog.querySelectorAll<HTMLImageElement>('[data-pe-crop]')];
const altField = $<HTMLTextAreaElement>('[data-pe-alt]');
const errorBox = $<HTMLElement>('[data-pe-error]');
const saveBtn = $<HTMLButtonElement>('[data-pe-save]');
const fileInput = $<HTMLInputElement>('[data-pe-file]');
const hint = document.querySelector<HTMLElement>('[data-photo-hint]')!;

type Photo = { src: string; srcset: string; width: number; height: number; alt: string; focalX: number; focalY: number; focus: string };

/** What the dialog is working on. */
// `el` is the photo on the page: an <img>, a "+ Add a feature image" button, or null when
// adding a new gallery photo (path "gallery.+").
let target: { el: HTMLElement | null; key: string; doc: string; path: string; crop: boolean } | null = null;
let current: Photo | null = null; // the photo there now (null if none yet)
let upload: { blob: Blob; name: string; url: string } | null = null; // a newly chosen photo
let focal = { x: 50, y: 50 };
let busy = false;

const status = (text: string, state: string) =>
  document.dispatchEvent(new CustomEvent('edit:status', { detail: { text, state } }));
const showError = (text: string) => {
  errorBox.textContent = text;
  errorBox.hidden = !text;
};

// ─── Opening ─────────────────────────────────────────────────────────────────────────────

async function open(el: HTMLElement) {
  const [doc, path] = el.dataset.editPhoto!.split('|');
  target = { el, key: el.dataset.editPhoto!, doc, path, crop: el.hasAttribute('data-edit-photo-crop') };
  upload = null;
  showError('');
  title.textContent = 'Update this photo?';
  thumb.hidden = !(el instanceof HTMLImageElement);
  if (el instanceof HTMLImageElement) thumb.src = el.currentSrc || el.src;
  askStep.hidden = false;
  detailStep.hidden = true;
  adjustBtn.textContent = target.crop ? 'Adjust crop & description' : 'Edit description';
  adjustBtn.disabled = true;

  // The photo sits inside a link (a project card, a full-size gallery link): offer the link too,
  // since clicking the photo now opens this dialog instead.
  const link = el.closest('a');
  followLink.hidden = !link;
  if (link) {
    followLink.href = link.href;
    followLink.textContent = link.pathname.startsWith('/work/') && !link.pathname.match(/\.\w+$/) ? 'Go to the project →' : 'View full size →';
    followLink.target = link.target;
  }
  dialog.showModal();

  const res = await fetch(`/edit-api/photo?doc=${encodeURIComponent(doc)}&path=${encodeURIComponent(path)}`).catch(() => null);
  const body = res?.ok ? await res.json() : null;
  if (res?.status === 401) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
  current = body?.photo ?? null;
  adjustBtn.disabled = !current;
  adjustBtn.hidden = !current;
  askText.textContent = current
    ? 'Choose a new one from your photos, or change how this one is described and cropped.'
    : 'Choose a photo for this spot from your photos.';
}

// Photos open the dialog instead of following links (cards, gallery links). Preview mode is
// the site exactly as visitors see it, so clicks behave normally there.
document.addEventListener(
  'click',
  (e) => {
    if (document.documentElement.classList.contains('edit-preview')) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-photo]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    open(el);
  },
  true,
);

// A small "Click to change photo" label over whichever photo the pointer is on.
document.addEventListener('pointerover', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-photo]');
  if (!el || document.documentElement.classList.contains('edit-preview') || e.pointerType === 'touch') {
    hint.hidden = true;
    return;
  }
  const r = el.getBoundingClientRect();
  const top = Math.max(r.top, 0) + 12;
  hint.style.top = `${top}px`;
  hint.style.left = `${Math.min(r.right, innerWidth) - 12}px`;
  hint.hidden = false;
});
addEventListener('scroll', () => (hint.hidden = true), { passive: true });

// ─── Choosing a photo ────────────────────────────────────────────────────────────────────

const MAX_EDGE = 3200;

/**
 * Shrink the chosen photo before uploading: phone photos are often 12+ megapixels, far more
 * than the site needs. Redrawing it also drops its hidden metadata (location, camera), and
 * the CMS strips it again on arrival. HEIC (iPhone) works where the browser can open it (Safari).
 */
async function prepare(file: File): Promise<{ blob: Blob; name: string }> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('This photo couldn’t be opened here. Try a JPEG or PNG, or use Safari.');
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Drawings saved as PNG stay PNG (crisp lines, transparency); everything else becomes JPEG.
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  if (!blob) throw new Error('This photo couldn’t be prepared. Try another one.');
  const name = file.name.replace(/\.[^.]*$/, '') + (type === 'image/png' ? '.png' : '.jpg');
  return { blob, name };
}

const choose = () => {
  fileInput.value = '';
  fileInput.click();
};
$('[data-pe-choose]').addEventListener('click', choose);
$('[data-pe-rechoose]').addEventListener('click', choose);

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file || !target) return;
  showError('');
  try {
    const prepared = await prepare(file);
    if (upload) URL.revokeObjectURL(upload.url);
    upload = { ...prepared, url: URL.createObjectURL(prepared.blob) };
    focal = { x: 50, y: 50 };
    showDetail(upload.url, '', 'Your new photo');
    if (!dialog.open) dialog.showModal(); // adding a gallery photo goes straight to the picker
    altField.focus();
  } catch (err) {
    askStep.hidden ? showError((err as Error).message) : (askText.textContent = (err as Error).message);
  }
});

adjustBtn.addEventListener('click', () => {
  if (!current) return;
  focal = { x: current.focalX, y: current.focalY };
  showDetail(current.src, current.alt, target?.crop ? 'Adjust crop & description' : 'Edit description');
});

// ─── Describe and crop ───────────────────────────────────────────────────────────────────

function showDetail(src: string, alt: string, heading: string) {
  title.textContent = heading;
  askStep.hidden = true;
  detailStep.hidden = false;
  image.src = src;
  for (const c of cropImgs) c.src = src;
  altField.value = alt;
  const crop = target?.crop ?? false;
  crops.hidden = !crop;
  focusDot.hidden = !crop;
  focusHint.hidden = !crop;
  frame.classList.toggle('pe-can-focus', crop);
  saveBtn.textContent = upload ? 'Use this photo' : 'Save';
  placeFocus();
}

function placeFocus() {
  focusDot.style.left = `${focal.x}%`;
  focusDot.style.top = `${focal.y}%`;
  for (const c of cropImgs) c.style.objectPosition = `${focal.x}% ${focal.y}%`;
}

// Tap or drag on the photo to move the point; arrow keys move it too.
let dragging = false;
const setFromPointer = (e: PointerEvent) => {
  const r = image.getBoundingClientRect();
  focal = {
    x: Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))),
    y: Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))),
  };
  placeFocus();
};
frame.addEventListener('pointerdown', (e) => {
  if (!target?.crop) return;
  dragging = true;
  frame.setPointerCapture(e.pointerId);
  setFromPointer(e);
  e.preventDefault();
});
frame.addEventListener('pointermove', (e) => dragging && setFromPointer(e));
frame.addEventListener('pointerup', () => (dragging = false));
frame.addEventListener('pointercancel', () => (dragging = false));
focusDot.addEventListener('keydown', (e) => {
  const step = e.shiftKey ? 10 : 2;
  const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const m = moves[e.key];
  if (!m) return;
  e.preventDefault();
  focal = { x: Math.min(100, Math.max(0, focal.x + m[0])), y: Math.min(100, Math.max(0, focal.y + m[1])) };
  placeFocus();
});

// ─── Saving ──────────────────────────────────────────────────────────────────────────────

/** Show the saved photo everywhere it appears on this page (a strip is in the slideshow and a card). */
function applyToPage(key: string, photo: Photo) {
  for (const img of document.querySelectorAll<HTMLImageElement>(`[data-edit-photo="${CSS.escape(key)}"]`)) {
    img.srcset = photo.srcset;
    img.src = photo.src;
    img.width = photo.width;
    img.height = photo.height;
    img.alt = photo.alt;
    if (img.hasAttribute('data-edit-photo-crop')) img.style.objectPosition = photo.focus;
  }
}

saveBtn.addEventListener('click', async () => {
  if (!target || busy) return;
  const alt = altField.value.replace(/\s+/g, ' ').trim();
  if (!alt) {
    showError('Add a short description first.');
    altField.focus();
    return;
  }
  busy = true;
  saveBtn.disabled = true;
  showError('');
  const { doc, path, key } = target;
  status(upload ? 'Uploading photo…' : 'Saving…', 'saving');
  saveBtn.textContent = upload ? 'Uploading…' : 'Saving…';

  let res: Response | null;
  if (upload) {
    const form = new FormData();
    form.append('doc', doc);
    form.append('path', path);
    form.append('alt', alt);
    form.append('focalX', String(focal.x));
    form.append('focalY', String(focal.y));
    form.append('file', upload.blob, upload.name);
    res = await fetch('/edit-api/photo', { method: 'POST', body: form }).catch(() => null);
  } else {
    res = await fetch('/edit-api/photo-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doc, path, alt, ...(target.crop && { focalX: focal.x, focalY: focal.y }) }),
    }).catch(() => null);
  }
  const body = res ? await res.json().catch(() => ({})) : {};
  busy = false;
  saveBtn.disabled = false;
  saveBtn.textContent = upload ? 'Use this photo' : 'Save';

  if (res?.status === 401) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
  if (!res?.ok) {
    showError(body.error ?? 'Couldn’t reach the edit site. Check your connection and try again.');
    status('Photo not saved', 'error');
    return;
  }
  status(upload ? 'New photo saved as a draft' : 'Photo updated', 'saved');
  document.dispatchEvent(new CustomEvent('edit:changed'));
  // A photo in a spot that was empty (or a new gallery photo) changes the page's layout:
  // reload to show it properly. Otherwise swap it in where it is.
  const reload = body.added || !current || !(target.el instanceof HTMLImageElement);
  dialog.close();
  if (reload) location.reload();
  else applyToPage(key, body.photo);
});

// "+ Add photo" under a gallery: straight to the photo picker, then the description step.
document.addEventListener('edit:add-photo', (e) => {
  const { doc, path } = (e as CustomEvent<{ doc: string; path: string }>).detail;
  target = { el: null, key: `${doc}|${path}`, doc, path, crop: false };
  current = null;
  upload = null;
  showError('');
  choose();
});

dialog.addEventListener('close', () => {
  if (upload) URL.revokeObjectURL(upload.url);
  upload = null;
  target = null;
});
// Clicking the dim backdrop closes the dialog (unless an upload is running).
dialog.addEventListener('click', (e) => {
  if (e.target === dialog && !busy) dialog.close();
});
