# Brand: logos and colours

Starting points for Rachel's logo. She can pick one as it is, ask Claude for a variation of one,
or use them as ideas for a logo she draws herself.

- `logos/*.svg`: one file per logo, named after the logo.
- `logos.json`: the catalog. Each logo has a name, a family (Title block, Ligature or Monogram), a
  short description, `basedOn` (the logo it is a variation of), and sometimes a `note`. The order
  groups similar logos together, with the two main families first.
- `palette.json`: the colour options. Each has a colour for light backgrounds and a lighter one,
  with the same hue, for dark backgrounds.
- `defaults.json`: the logo, colour and strength the site uses until Rachel picks her own in the CMS.

The CMS keeps a copy of these files (`cms/src/brand/catalog.ts`), because its Docker image is built
from `cms/` alone. After changing anything here, run `npm run brand:sync` in `cms/`. A CMS test
fails if the copy is out of date.

## Colour strength

Any colour can be toned down with a strength setting from 0.3 to 1 (the default is 0.8). It
scales the colour's saturation (chroma in the OKLCH colour space) and keeps its hue and lightness,
so a toned-down oxblood is a greyer oxblood, not a lighter or browner one. The site works out the
final colour at build time from the chosen colour and strength.

## Pastels and custom colours

Pastels (`"group": "pastel"`) are too light to read as thin lines or text on white. They work as
fills and as backgrounds, with dark ink on top, and they show up well on the dark band.

Rachel will also be able to pick any colour with a colour wheel. For a custom colour, the dark
background version is worked out automatically: the same hue, lifted in lightness. Text on a
block of colour switches between white and dark ink, whichever is easier to read.

## How the SVGs take colour

The black parts use `currentColor`, so they follow the surrounding text colour. The coloured parts
read CSS variables with a fallback, so each file also looks right when opened on its own:

| Variable | Used for | Fallback |
|---|---|---|
| `--logo-accent` | the accent colour | teal `#0a7c76` |
| `--logo-on` | text sitting on a block of accent colour | white |
| `--logo-bg` | parts drawn in the background colour (knock-outs) | white |

Text is set in Jost, which the site loads. Before a logo is used as a file outside the site (a
favicon, a PDF, print), convert its text to outlines so it doesn't depend on the font.

Logos with a `note` were drawn early and have a known flaw to fix before using them as-is.
