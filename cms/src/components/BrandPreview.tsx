'use client'
/* eslint-disable @next/next/no-img-element -- previews are data: URLs, which next/image can't optimise */

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { defaultLogo, resolveAccent } from '../lib/brand'
import { logoImage } from '../lib/logo-image'
import { stage, stages } from './preview-styles'

const CHARCOAL = '#1d1f23'

/**
 * Site settings → Brand: a live preview of the chosen logo and colour, updating as Rachel
 * changes the fields (before saving), with the exact accent colours the site will use.
 */
export function BrandPreview() {
  const logoId = useFormFields(([fields]) => fields.logo?.value)
  const colour = useFormFields(([fields]) => fields.colour?.value) as string | undefined
  const customColour = useFormFields(([fields]) => fields.customColour?.value) as string | undefined
  const strength = useFormFields(([fields]) => fields.strength?.value) as number | undefined

  const id = typeof logoId === 'object' && logoId ? (logoId as { id?: unknown }).id : logoId
  const key = id === undefined || id === null || id === '' ? null : String(id)

  // The last logo fetched, remembered with its id so a stale answer is never shown for a new pick.
  const [fetched, setFetched] = useState<{
    key: string
    logo: ReturnType<typeof defaultLogo>
  } | null>(null)

  useEffect(() => {
    if (key === null) return
    const controller = new AbortController()
    fetch(`/api/logos/${encodeURIComponent(key)}?depth=0`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((doc: { slug: string; name: string; svg: string }) =>
        setFetched({ key, logo: { slug: doc.slug, name: doc.name, svg: doc.svg } }),
      )
      .catch(() => {})
    return () => controller.abort()
  }, [key])

  const logo = key !== null && fetched?.key === key ? fetched.logo : defaultLogo()

  const { accent } = resolveAccent({ colour, customColour, strength })

  return (
    <div>
      <div style={stages}>
        <div style={stage('#ffffff')}>
          <img
            src={logoImage(logo.svg, '#141414', accent.light)}
            alt={`${logo.name} on white`}
            style={{ height: 84, maxWidth: '100%' }}
          />
        </div>
        <div style={stage(CHARCOAL)}>
          <img
            src={logoImage(logo.svg, '#f2efea', accent.dark)}
            alt={`${logo.name} on charcoal`}
            style={{ height: 84, maxWidth: '100%' }}
          />
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 20,
          alignItems: 'center',
          margin: '-8px 0 28px',
          fontSize: 13,
        }}
      >
        <Swatch hex={accent.light} label="On white" />
        <Swatch hex={accent.dark} label="On charcoal" />
        <span style={{ color: 'var(--theme-elevation-500)' }}>
          {logo.name}. The site, favicon and link preview update the next time the site is
          published.
        </span>
      </div>
    </div>
  )
}

function Swatch({ hex, label }: { hex: string; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <i
        style={{
          width: 22,
          height: 22,
          borderRadius: 3,
          background: hex,
          border: '1px solid var(--theme-elevation-200)',
        }}
      />
      <span>
        {label} <code>{hex}</code>
      </span>
    </span>
  )
}
