/**
 * Adds edit mode's extra pieces to the site, only when it runs with EDIT_MODE=1:
 * the login page, the small API the editor talks to, and the login check on every request.
 */
export function editMode() {
  return {
    name: 'edit-mode',
    hooks: {
      'astro:config:setup': ({ injectRoute, addMiddleware, injectScript }) => {
        // Absolute file locations, resolved from this file, so they work wherever Astro runs from.
        const file = (path) => new URL(path, import.meta.url);
        injectRoute({ pattern: '/login', entrypoint: file('./routes/login.astro') });
        injectRoute({ pattern: '/edit-api/[action]', entrypoint: file('./routes/api.ts') });
        addMiddleware({ entrypoint: file('./middleware.ts'), order: 'pre' });
        // The editing code for the browser, on every page. (The middleware adds the bar's HTML.)
        injectScript('page', `import '/src/edit/client/index.ts';`);
      },
    },
  };
}
