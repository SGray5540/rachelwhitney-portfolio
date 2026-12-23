# rachelannwhitney.com

Portfolio site for Rachel Whitney, built with [Astro](https://docs.astro.build). It's a fully static site:
the build outputs plain HTML, CSS and images, which get hosted on Cloudflare Pages.

## Run it locally

```sh
cd site
npm install        # first time only
npm run dev        # live-reloading dev server at http://localhost:4321
npm run build      # production build into dist/
npm run preview    # serve the production build
```

## Where things live

| What | Where |
|---|---|
| Projects (one markdown file each) | `src/content/work/*.md` |
| Project images | `src/assets/work/` |
| Name, email, bio, résumé, skills | `src/data/site.ts` |
| Fields every project can use | `src/content.config.ts` |
| Page templates | `src/pages/` (`work/[id].astro` is the project page) |
| Header, footer, cards | `src/components/` |
| Colors, fonts, type styles | `src/styles/global.css` |

## Add a project

1. Put its images in `src/assets/work/` (a tall image for the left strip, plus any drawings/boards).
2. Copy an existing file in `src/content/work/`, rename it (the filename becomes the URL:
   `my-project.md` → `/work/my-project/`).
3. Edit the fields between the `---` lines and write the description below them.
   Use `**bold**` for emphasis and `### Heading` for sub-sections.
4. `category: project` lists it under Projects; `category: making` under Making. `order` sets the position.

If a field is wrong (a typo in an image path, for example), `npm run dev` and `npm run build` print an error naming the file and field.

## Privacy rules

- **No phone number anywhere on the site.** The contact address is `rachel@rachelannwhitney.com`, which forwards
  to her personal inbox via Cloudflare Email Routing.
- PDFs are git-ignored except `public/rachel-whitney-resume.pdf`, which must be a version without the phone number.
- `indexable: false` in `src/data/site.ts` keeps search engines away during the preview. Flip it to `true` at launch.

## Images

The current images were cropped from the PDF portfolio as placeholders. Replace them with the original
high-resolution files, keeping the same filenames, and they'll be resized and compressed automatically at build time.
