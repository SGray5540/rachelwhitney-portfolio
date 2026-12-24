/**
 * "+ New project" in the edit bar: asks for a title, creates a draft project, and opens its
 * page, where she adds the main photo and fills in the rest by clicking.
 */
import { api, whenIdle } from './shared';

const dialog = document.querySelector<HTMLDialogElement>('[data-new-project]')!;
const form = dialog.querySelector<HTMLFormElement>('form')!;
const input = dialog.querySelector<HTMLInputElement>('[data-np-title]')!;
const error = dialog.querySelector<HTMLElement>('[data-np-error]')!;
const create = dialog.querySelector<HTMLButtonElement>('[data-np-create]')!;

document.querySelector('[data-new-project-open]')!.addEventListener('click', () => {
  input.value = '';
  error.hidden = true;
  dialog.showModal();
  input.focus();
});

dialog.querySelector('[data-np-cancel]')!.addEventListener('click', () => dialog.close());

// "Discard this draft project" at the bottom of a never-published project's page.
document.querySelector<HTMLButtonElement>('[data-discard-project]')?.addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement;
  if (!confirm('Discard this project? It has never been published, and it will be deleted for good.')) return;
  button.disabled = true;
  try {
    await api('/edit-api/project-delete', { doc: button.dataset.discardProject });
    location.href = '/';
  } catch (err) {
    alert((err as Error).message);
    button.disabled = false;
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) return input.focus();
  create.disabled = true;
  create.textContent = 'Creating…';
  error.hidden = true;
  try {
    await whenIdle();
    const { slug } = await api<{ slug: string }>('/edit-api/project', { title });
    location.href = `/work/${slug}/`;
  } catch (err) {
    error.textContent = (err as Error).message;
    error.hidden = false;
    create.disabled = false;
    create.textContent = 'Create project';
  }
});
