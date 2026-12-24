import { describe, expect, it } from 'vitest'

import { catalog } from '@/brand/catalog'
import { sanitizeSvg, SvgError } from '@/lib/svg'

const wrap = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${inner}</svg>`

describe('SVG cleaning', () => {
  it('keeps every default logo working: drawing, clip paths, colour variables and text survive', () => {
    for (const logo of catalog.logos) {
      const clean = sanitizeSvg(logo.svg)
      expect(clean, logo.slug).toContain('viewBox=')
      expect(
        clean.match(/<(path|rect|circle|line|polyline|polygon|text|textPath|tspan)[\s>]/g)?.length,
        logo.slug,
      ).toBe(
        logo.svg.match(/<(path|rect|circle|line|polyline|polygon|text|textPath|tspan)[\s>]/g)
          ?.length,
      )
      if (logo.svg.includes('clipPath')) expect(clean, logo.slug).toContain('<clipPath')
      if (logo.svg.includes('--logo-accent'))
        expect(clean, logo.slug).toContain('var(--logo-accent')
    }
  })

  it('removes scripts', () => {
    const clean = sanitizeSvg(wrap('<script>alert(1)</script><path d="M0 0L10 10"/>'))
    expect(clean).not.toMatch(/script|alert/)
    expect(clean).toContain('<path')
  })

  it('removes event handlers', () => {
    const clean = sanitizeSvg(
      '<svg viewBox="0 0 10 10" onload="alert(1)"><rect width="5" height="5" onclick="x()"/></svg>',
    )
    expect(clean).not.toMatch(/onload|onclick|alert/)
  })

  it('removes links, external images and embedded HTML', () => {
    const clean = sanitizeSvg(
      wrap(
        '<a href="https://evil.example"><path d="M0 0"/></a>' +
          '<image href="https://evil.example/x.png"/>' +
          '<use href="https://evil.example/s.svg#a"/>' +
          '<foreignObject><iframe src="https://evil.example"></iframe></foreignObject>',
      ),
    )
    expect(clean).not.toMatch(/evil|href|image|iframe|foreignObject|<use/)
  })

  it('keeps text on a curve only when it points inside the SVG', () => {
    expect(sanitizeSvg(wrap('<text><textPath href="#ring">RAW</textPath></text>'))).toContain(
      'href="#ring"',
    )
    const outside = sanitizeSvg(
      wrap('<text><textPath href="https://evil.example/r.svg#ring">RAW</textPath></text>'),
    )
    expect(outside).not.toContain('evil')
    expect(
      sanitizeSvg(wrap('<text><textPath href="javascript:alert(1)">RAW</textPath></text>')),
    ).not.toContain('javascript')
  })

  it('only allows clip paths that point inside the SVG', () => {
    expect(sanitizeSvg(wrap('<g clip-path="url(#c)"/>'))).toContain('url(#c)')
    expect(sanitizeSvg(wrap('<g clip-path="url(https://evil.example/x.svg#c)"/>'))).not.toContain(
      'evil',
    )
  })

  it('drops unsafe style values but keeps colours', () => {
    const clean = sanitizeSvg(
      wrap('<path style="fill:url(https://evil.example);stroke:var(--logo-accent,#0a7c76)"/>'),
    )
    expect(clean).not.toContain('evil')
    expect(clean).toContain('stroke:var(--logo-accent,#0a7c76)')
  })

  it('rejects things that are not SVGs', () => {
    expect(() => sanitizeSvg('<html><body>hi</body></html>')).toThrow(SvgError)
    expect(() => sanitizeSvg('just text')).toThrow(SvgError)
  })
})
