/**
 * Turns logo SVG code into an image URL with its colours filled in, for previews in the admin.
 *
 * Shown through <img>, an SVG is only a picture: browsers never run scripts or load links
 * inside it. So a preview is safe even before the code has been cleaned on save.
 * The trade-off is that the page's CSS doesn't reach inside an <img>, which is why the
 * colours (currentColor and --logo-accent) are written in here instead.
 */
export function logoImage(svg: string, ink: string, accent: string): string {
  const coloured = svg
    .replace(/var\(--logo-accent[^)]*\)/g, accent)
    .replace(/currentColor/g, ink)
    // An <img> SVG needs the namespace; some editors leave it out.
    .replace(/^<svg(?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg"')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(coloured)}`
}
