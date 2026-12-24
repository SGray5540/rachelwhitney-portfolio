/**
 * The edit bar and photo dialog, as HTML. The edit middleware adds this to the end of every page
 * in edit mode (see middleware.ts), so the public site's build never contains it.
 * The behaviour is in client/ (editor.ts for the bar and text, photos.ts for the dialog).
 */

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function editChrome(): string {
  const adminUrl = (process.env.CMS_ADMIN_URL || process.env.CMS_URL || '').replace(/\/+$/, '');
  const settingsUrl = escapeAttr(`${adminUrl}/admin/globals/site-settings`);
  return `
<div class="edit-bar" data-edit-bar role="region" aria-label="Editing">
  <p class="status" aria-live="polite">
    <span class="dot" data-dot></span>
    <span data-status>Click any text to edit it</span>
  </p>
  <div class="actions">
    <button type="button" class="ghost" data-new-project-open>+ New<span class="wide-only"> project</span></button>
    <button type="button" class="ghost" data-preview aria-pressed="false">Preview</button>
    <a class="ghost" href="${settingsUrl}" target="_blank" rel="noopener">Settings</a>
    <button type="button" class="ghost" data-logout>Log out</button>
    <button type="button" class="publish" data-publish disabled>Publish</button>
  </div>
</div>

<div class="rich-toolbar" data-rich-toolbar role="toolbar" aria-label="Text formatting" hidden>
  <button type="button" data-cmd="bold" aria-pressed="false" title="Bold (⌘B)"><b>B</b></button>
  <button type="button" data-cmd="italic" aria-pressed="false" title="Italic (⌘I)"><i>I</i></button>
  <span class="rt-sep" aria-hidden="true"></span>
  <button type="button" data-cmd="heading" aria-pressed="false" title="Make this line a subheading">Subheading</button>
  <button type="button" data-cmd="list" aria-pressed="false" title="Bulleted list">• List</button>
  <button type="button" data-cmd="link" aria-pressed="false" title="Link (⌘K)">Link</button>
  <div class="rt-link" data-rich-link-panel hidden>
    <input type="text" data-rich-link-input placeholder="Paste a link or email address" aria-label="Link address" />
    <button type="button" data-rich-link-apply>Apply</button>
    <button type="button" data-rich-link-remove>Remove</button>
  </div>
</div>

<div class="list-tools" data-list-tools role="toolbar" aria-label="Item" hidden>
  <button type="button" data-tool="up" title="Move up" aria-label="Move up">↑</button>
  <button type="button" data-tool="down" title="Move down" aria-label="Move down">↓</button>
  <button type="button" data-tool="add" aria-label="Add below">+</button>
  <button type="button" data-tool="span">Half width</button>
  <button type="button" data-tool="remove" aria-label="Remove">✕</button>
</div>

<dialog class="new-project" data-new-project aria-labelledby="np-heading">
  <form>
    <h2 id="np-heading">New project</h2>
    <label>
      <span class="np-label">Title</span>
      <input data-np-title maxlength="120" required autocomplete="off" placeholder="e.g. Channel Field Station" />
    </label>
    <p class="np-help">It starts as a draft that only you can see. Next you’ll add its main photo and fill in the page, then publish it when it’s ready.</p>
    <p class="np-error" data-np-error role="alert" hidden></p>
    <div class="np-actions">
      <button type="button" class="np-cancel" data-np-cancel>Cancel</button>
      <button type="submit" class="np-create" data-np-create>Create project</button>
    </div>
  </form>
</dialog>

<dialog class="photo-editor" data-photo-editor aria-labelledby="photo-editor-title">
  <form method="dialog" class="pe-shell">
    <header class="pe-head">
      <h2 id="photo-editor-title" data-pe-title>Update this photo?</h2>
      <button class="pe-close" value="cancel" aria-label="Close">×</button>
    </header>

    <!-- Step 1: ask -->
    <section class="pe-ask" data-pe-step="ask">
      <img class="pe-thumb" data-pe-thumb alt="" />
      <div class="pe-ask-text">
        <p data-pe-ask-text>Choose a new one from your photos, or change how this one is described and cropped.</p>
        <div class="pe-actions">
          <button type="button" class="pe-primary" data-pe-choose>Choose a new photo</button>
          <button type="button" class="pe-secondary" data-pe-adjust>Adjust this photo</button>
          <a class="pe-link" data-pe-follow hidden></a>
        </div>
      </div>
    </section>

    <!-- Step 2: describe and crop -->
    <section class="pe-detail" data-pe-step="detail" hidden>
      <div class="pe-stage">
        <div class="pe-frame" data-pe-frame>
          <img data-pe-image alt="" />
          <button type="button" class="pe-focus" data-pe-focus aria-label="Part to keep in view. Use the arrow keys to move it." hidden></button>
        </div>
        <p class="pe-hint" data-pe-focus-hint hidden>Tap the part of the photo that should always stay in view.</p>
      </div>

      <div class="pe-side">
        <div class="pe-crops" data-pe-crops hidden>
          <p class="pe-label">How it’s cropped on the site</p>
          <div class="pe-crop-row">
            <figure><div class="pe-crop" style="aspect-ratio: 7 / 10"><img data-pe-crop alt="" /></div><figcaption>Project page</figcaption></figure>
            <figure><div class="pe-crop" style="aspect-ratio: 1 / 1"><img data-pe-crop alt="" /></div><figcaption>Slideshow</figcaption></figure>
            <figure><div class="pe-crop" style="aspect-ratio: 4 / 5"><img data-pe-crop alt="" /></div><figcaption>Card</figcaption></figure>
            <figure><div class="pe-crop" style="aspect-ratio: 16 / 10"><img data-pe-crop alt="" /></div><figcaption>Wide card</figcaption></figure>
          </div>
        </div>

        <label class="pe-field">
          <span class="pe-label">Description</span>
          <textarea data-pe-alt rows="3" maxlength="300" placeholder="e.g. Physical model of the gridshell hub, seen from above."></textarea>
          <span class="pe-help">One sentence about what’s in the photo. It’s read aloud to people who can’t see it, and helps search engines.</span>
        </label>

        <p class="pe-error" role="alert" data-pe-error hidden></p>

        <div class="pe-actions pe-end">
          <button type="button" class="pe-secondary" data-pe-rechoose>Choose a different photo</button>
          <button type="button" class="pe-primary" data-pe-save>Save</button>
        </div>
      </div>
    </section>
  </form>
  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" data-pe-file hidden />
</dialog>

<div class="photo-hint" data-photo-hint aria-hidden="true" hidden>Click to change photo</div>

<style>
  /* Room for the bar, so it never hides the bottom of the page. */
  body {
    padding-bottom: 5.5rem;
  }

  /* Editable text: a faint outline on hover, a clear one while typing. */
  [data-edit] {
    border-radius: 2px;
    outline: 1px dashed transparent;
    outline-offset: 3px;
    cursor: text;
    transition: outline-color 0.15s;
  }
  [data-edit]:hover {
    outline-color: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  [data-edit]:focus {
    outline: 2px solid var(--accent);
    outline-offset: 3px;
  }
  /* On the charcoal header and footer, use the lighter accent so the outline shows. */
  .site-header [data-edit]:hover,
  footer [data-edit]:hover {
    outline-color: color-mix(in srgb, var(--accent-on-dark) 70%, transparent);
  }
  .site-header [data-edit]:focus,
  footer [data-edit]:focus {
    outline-color: var(--accent-on-dark);
  }
  /* An emptied field still needs something to click. */
  [data-edit]:empty::before {
    content: 'Empty';
    opacity: 0.4;
    font-style: italic;
  }
  [data-edit][data-placeholder]:empty::before {
    content: attr(data-placeholder);
  }
  /* Optional details (a résumé role, a caption) only show while pointing at their item. */
  [data-edit][data-hide-empty]:empty:not(:focus) {
    display: none;
  }
  [data-list-item]:hover [data-edit][data-hide-empty]:empty,
  [data-list-item]:focus-within [data-edit][data-hide-empty]:empty {
    display: revert;
  }

  /* Formatted text (write-ups, About). */
  [data-edit-rich] {
    min-height: 3em;
    border-radius: 2px;
    outline: 1px dashed transparent;
    outline-offset: 6px;
    cursor: text;
    transition: outline-color 0.15s;
  }
  [data-edit-rich]:hover {
    outline-color: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  [data-edit-rich]:focus {
    outline: 2px solid var(--accent);
    outline-offset: 6px;
  }
  [data-edit-rich]:empty::before {
    content: attr(data-placeholder);
    display: block;
    opacity: 0.45;
    font-style: italic;
  }
  .rich-toolbar,
  .list-tools {
    position: fixed;
    z-index: 950;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-radius: 8px;
    background: var(--band);
    color: var(--band-ink);
    box-shadow: 0 6px 20px #00000047;
    font-size: 0.8rem;
  }
  .rich-toolbar[hidden],
  .list-tools[hidden],
  .rich-toolbar [hidden],
  .list-tools [hidden] {
    display: none;
  }
  .rich-toolbar {
    flex-wrap: wrap;
    max-width: min(34rem, calc(100vw - 16px));
  }
  .rich-toolbar button,
  .list-tools button {
    font: inherit;
    min-width: 2rem;
    height: 2rem;
    padding: 0 0.6rem;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
  .rich-toolbar button:hover,
  .list-tools button:hover:not(:disabled) {
    background: #ffffff1f;
  }
  .rich-toolbar button[aria-pressed='true'] {
    background: #ffffff33;
  }
  .list-tools button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .list-tools [data-tool='remove']:hover {
    background: #c0392b;
  }
  .rich-toolbar .rt-sep {
    width: 1px;
    height: 1.2rem;
    margin: 0 4px;
    background: #ffffff33;
  }
  .rich-toolbar .rt-link {
    display: flex;
    flex-basis: 100%;
    gap: 4px;
    padding: 4px 2px 2px;
  }
  .rich-toolbar .rt-link[hidden] {
    display: none;
  }
  .rich-toolbar .rt-link input {
    flex: 1;
    min-width: 12rem;
    font: inherit;
    padding: 0.4rem 0.6rem;
    border: 0;
    border-radius: 6px;
  }

  /* The list item whose controls are showing. */
  .edit-list-current,
  [data-edit].edit-list-current {
    outline: 1px dashed color-mix(in srgb, var(--accent) 60%, transparent);
    outline-offset: 6px;
    border-radius: 2px;
  }
  /* "+ Add …" under each list. */
  .edit-list-add {
    /* inline-block: lines up with its surroundings (right-aligned on project pages). */
    display: inline-block;
    grid-column: 1 / -1;
    margin: 0.4rem 0 0.8rem;
    padding: 0.35rem 0.8rem;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 500;
    letter-spacing: 0.02em;
    text-transform: none;
    color: var(--muted);
    background: transparent;
    border: 1px dashed var(--rule);
    border-radius: 999px;
    cursor: pointer;
    justify-self: start;
  }
  .edit-list-add:hover {
    color: var(--ink);
    border-color: var(--accent);
  }
  /* Edit-only boxes: the project summary, "+ Add a feature image". */
  .edit-field {
    width: 100%;
    max-width: var(--measure);
    margin: 0 0 1.5rem;
    padding: 0.8rem 1rem;
    border: 1px dashed var(--rule);
    border-radius: 4px;
    color: var(--ink-soft);
    font-size: 0.92rem;
  }
  .edit-field .label {
    display: block;
    margin-bottom: 0.3rem;
  }
  .edit-add-photo {
    width: min(100%, 30rem);
    margin: 0 0 1.5rem;
    padding: 1.4rem 1rem;
    font: inherit;
    font-size: 0.85rem;
    color: var(--muted);
    background: var(--wash);
    border: 1px dashed var(--rule);
    border-radius: 4px;
    cursor: pointer;
  }
  .edit-add-photo:hover {
    color: var(--ink);
    border-color: var(--accent);
  }
  .edit-discard {
    max-width: 80rem;
    margin: 3rem auto 0;
    padding: 0 var(--gutter);
    text-align: right;
  }
  .edit-discard button {
    font: inherit;
    font-size: 0.8rem;
    padding: 0.5rem 0.9rem;
    color: #a3302f;
    background: transparent;
    border: 1px solid color-mix(in srgb, #a3302f 40%, transparent);
    border-radius: 999px;
    cursor: pointer;
  }
  .edit-discard button:hover {
    background: #a3302f;
    color: #fff;
  }
  /* Preview hides everything that's only there for editing. */
  .edit-preview .edit-only,
  .edit-preview .edit-list-add,
  .edit-preview [data-edit]:empty,
  .edit-preview [data-edit-rich]:empty {
    display: none !important;
  }

  /* New project dialog. */
  .new-project {
    width: min(28rem, calc(100vw - 2rem));
    padding: 1.5rem;
    border: 0;
    border-radius: 10px;
    background: var(--paper, #fff);
    color: var(--ink);
    box-shadow: 0 24px 60px #00000059;
  }
  .new-project::backdrop {
    background: #15171bb3;
  }
  .new-project h2 {
    margin: 0 0 1rem;
    font-size: 1.1rem;
  }
  .new-project label {
    display: grid;
    gap: 0.35rem;
  }
  .new-project .np-label {
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .new-project input {
    font: inherit;
    font-size: 1rem;
    padding: 0.7rem 0.8rem;
    border: 1px solid var(--rule);
    border-radius: 4px;
  }
  .new-project input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .new-project .np-help {
    margin: 0.8rem 0 0;
    font-size: 0.85rem;
    line-height: 1.45;
    color: var(--muted);
  }
  .new-project .np-error {
    margin: 0.8rem 0 0;
    color: #a3302f;
    font-size: 0.88rem;
  }
  .new-project .np-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.6rem;
    margin-top: 1.3rem;
  }
  .new-project .np-actions button {
    font: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 0.7rem 1.1rem;
    border-radius: 999px;
    cursor: pointer;
  }
  .new-project .np-cancel {
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--ink);
  }
  .new-project .np-create {
    border: 0;
    background: var(--band);
    color: var(--band-ink);
  }
  .new-project .np-create:disabled {
    opacity: 0.6;
  }
  [data-edit].edit-error {
    outline: 2px solid #c0392b;
  }
  /* Preview: the page exactly as visitors will see it. */
  .edit-preview [data-edit] {
    outline: none !important;
    cursor: inherit;
  }
  .edit-bar {
    position: fixed;
    left: 50%;
    bottom: 1rem;
    z-index: 1000;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 1rem;
    width: max-content;
    max-width: calc(100vw - 1.5rem);
    padding: 0.45rem 0.5rem 0.45rem 1rem;
    background: var(--band);
    color: var(--band-ink);
    border-radius: 999px;
    box-shadow: 0 10px 30px #0000003d;
    font-size: 0.82rem;
  }
  .edit-bar .status {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin: 0;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--band-muted);
  }
  .edit-bar .dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: #6f737a;
  }
  .edit-bar .dot[data-state='saving'] {
    background: #d9b44a;
  }
  .edit-bar .dot[data-state='saved'] {
    background: #5fae7b;
  }
  .edit-bar .dot[data-state='pending'] {
    background: var(--accent-on-dark);
  }
  .edit-bar .dot[data-state='error'] {
    background: #e0574f;
  }
  .edit-bar .actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    flex: none;
  }
  .edit-bar .actions > * {
    font: inherit;
    border: 0;
    border-radius: 999px;
    padding: 0.5rem 0.85rem;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
  }
  .edit-bar .ghost {
    background: transparent;
    color: var(--band-ink);
  }
  .edit-bar .ghost:hover {
    background: #ffffff1a;
  }
  .edit-bar .publish {
    background: var(--accent-on-dark);
    color: #fff;
    font-weight: 600;
  }
  .edit-bar .publish:disabled {
    background: #ffffff1f;
    color: var(--band-muted);
    cursor: default;
  }
  @media (max-width: 40rem) {
    .edit-bar {
      left: 0.75rem;
      right: 0.75rem;
      transform: none;
      width: auto;
      border-radius: 14px;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .edit-bar .status {
      flex-basis: 100%;
    }
    /* Narrow phones: tighter buttons, and wrap rather than push Publish off the screen. */
    .edit-bar .actions {
      flex-wrap: wrap;
      flex: 1;
      justify-content: space-between;
      gap: 0.1rem;
    }
    .edit-bar .actions > * {
      padding: 0.5rem 0.55rem;
      font-size: 0.8rem;
    }
    .edit-bar .wide-only {
      display: none;
    }
  }
  [data-edit-photo] {
    cursor: pointer;
    transition: outline-color 0.15s, filter 0.15s;
    outline: 2px dashed transparent;
    outline-offset: -8px;
  }
  [data-edit-photo]:hover {
    outline-color: #ffffffd9;
    filter: brightness(0.92);
  }
  .edit-preview [data-edit-photo] {
    cursor: inherit;
    outline: none;
    filter: none;
  }
  .photo-hint {
    position: fixed;
    z-index: 900;
    transform: translateX(-100%);
    padding: 0.4rem 0.7rem;
    border-radius: 999px;
    background: var(--band);
    color: var(--band-ink);
    font-size: 0.75rem;
    pointer-events: none;
    box-shadow: 0 4px 14px #0000003d;
  }

  .photo-editor {
    width: min(64rem, calc(100vw - 2rem));
    max-height: calc(100svh - 2rem);
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: var(--paper, #fff);
    color: var(--ink);
    box-shadow: 0 24px 60px #00000059;
  }
  /* The first step is just a question: keep it compact. */
  .photo-editor:has(.pe-ask:not([hidden])) {
    width: min(40rem, calc(100vw - 2rem));
  }
  .photo-editor::backdrop {
    background: #15171bb3;
  }
  .photo-editor .pe-shell {
    margin: 0;
  }
  .photo-editor .pe-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--rule);
  }
  .photo-editor h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .photo-editor .pe-close {
    font: inherit;
    font-size: 1.5rem;
    line-height: 1;
    width: 2.2rem;
    height: 2.2rem;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }
  .photo-editor .pe-close:hover {
    background: var(--wash);
  }
  .photo-editor .pe-ask {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    padding: 1.5rem 1.25rem;
  }
  .photo-editor .pe-thumb {
    width: 12rem;
    max-height: 14rem;
    object-fit: cover;
    border-radius: 4px;
    background: var(--wash);
  }
  .photo-editor .pe-ask-text p {
    margin: 0 0 1.1rem;
    max-width: 30rem;
    line-height: 1.5;
  }
  .photo-editor .pe-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
  }
  .photo-editor .pe-end {
    justify-content: flex-end;
    margin-top: auto;
  }
  .photo-editor .pe-primary,
  .photo-editor .pe-secondary {
    font: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 0.7rem 1.1rem;
    border-radius: 999px;
    cursor: pointer;
  }
  .photo-editor .pe-primary {
    border: 0;
    background: var(--band);
    color: var(--band-ink);
  }
  .photo-editor .pe-secondary {
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--ink);
  }
  .photo-editor .pe-primary:disabled,
  .photo-editor .pe-secondary:disabled {
    opacity: 0.55;
    cursor: default;
  }
  .photo-editor .pe-link {
    font-size: 0.85rem;
    color: var(--muted);
    margin-left: 0.4rem;
  }
  .photo-editor .pe-detail {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(16rem, 1fr);
    gap: 1.5rem;
    padding: 1.25rem;
  }
  .photo-editor .pe-detail[hidden],
  .photo-editor .pe-ask[hidden] {
    display: none;
  }
  .photo-editor .pe-stage {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 0.6rem;
    background: var(--wash);
    border-radius: 6px;
    padding: 0.75rem;
  }
  .photo-editor .pe-frame {
    position: relative;
    line-height: 0;
    touch-action: none;
  }
  .photo-editor .pe-frame img {
    max-width: 100%;
    max-height: 58svh;
    border-radius: 2px;
    user-select: none;
    -webkit-user-drag: none;
  }
  .photo-editor .pe-can-focus {
    cursor: crosshair;
  }
  .photo-editor .pe-focus {
    position: absolute;
    width: 2rem;
    height: 2rem;
    transform: translate(-50%, -50%);
    border: 2px solid #fff;
    border-radius: 50%;
    background: #ffffff33;
    box-shadow: 0 0 0 2px #0000008c, 0 2px 8px #00000066;
    cursor: grab;
    padding: 0;
  }
  .photo-editor .pe-focus::after {
    content: '';
    position: absolute;
    inset: 50% auto auto 50%;
    width: 0.35rem;
    height: 0.35rem;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: #fff;
  }
  .photo-editor .pe-focus:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .photo-editor .pe-hint {
    margin: 0;
    font-size: 0.8rem;
    color: var(--muted);
    line-height: 1.4;
  }
  .photo-editor .pe-side {
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
  }
  .photo-editor .pe-label {
    display: block;
    margin: 0 0 0.45rem;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .photo-editor .pe-crop-row {
    display: grid;
    grid-template-columns: 0.7fr 1fr 0.8fr 1.6fr;
    gap: 0.5rem;
    align-items: end;
  }
  .photo-editor .pe-crop-row figure {
    margin: 0;
  }
  .photo-editor .pe-crop {
    overflow: hidden;
    border-radius: 2px;
    background: var(--wash);
  }
  .photo-editor .pe-crop img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .photo-editor .pe-crop-row figcaption {
    margin-top: 0.3rem;
    font-size: 0.68rem;
    color: var(--muted);
  }
  .photo-editor .pe-field {
    display: block;
  }
  .photo-editor textarea {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    font-size: 0.95rem;
    line-height: 1.45;
    padding: 0.65rem 0.75rem;
    border: 1px solid var(--rule);
    border-radius: 4px;
    resize: vertical;
  }
  .photo-editor textarea:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .photo-editor .pe-help {
    display: block;
    margin-top: 0.35rem;
    font-size: 0.78rem;
    color: var(--muted);
    line-height: 1.4;
  }
  .photo-editor .pe-error {
    margin: 0;
    color: #a3302f;
    font-size: 0.88rem;
  }
  @media (max-width: 44rem) {
    .photo-editor .pe-ask {
      flex-direction: column;
      align-items: stretch;
    }
    .photo-editor .pe-thumb {
      width: 100%;
      max-height: 40svh;
    }
    .photo-editor .pe-detail {
      grid-template-columns: 1fr;
    }
    .photo-editor .pe-frame img {
      max-height: 40svh;
    }
  }
</style>
`;
}
