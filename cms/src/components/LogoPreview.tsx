'use client'
/* eslint-disable @next/next/no-img-element -- previews are data: URLs, which next/image can't optimise */

import { useFormFields } from '@payloadcms/ui'

import { logoImage } from '../lib/logo-image'
import { stage, stages } from './preview-styles'

/** Logos → edit: shows the SVG code as it will look on white and on the charcoal band. */
export function LogoPreview() {
  const svg = useFormFields(([fields]) => fields.svg?.value)
  if (typeof svg !== 'string' || !svg.trim().startsWith('<svg')) {
    return (
      <p style={{ color: 'var(--theme-elevation-500)' }}>Paste SVG code below to see a preview.</p>
    )
  }
  return (
    <div style={stages}>
      <div style={stage('#ffffff')}>
        <img
          src={logoImage(svg, '#141414', '#663537')}
          alt="Logo on white"
          style={{ height: 72, maxWidth: '100%' }}
        />
      </div>
      <div style={stage('#1d1f23')}>
        <img
          src={logoImage(svg, '#f2efea', '#a45b5e')}
          alt="Logo on charcoal"
          style={{ height: 72, maxWidth: '100%' }}
        />
      </div>
    </div>
  )
}
