import type { CSSProperties } from 'react'

export const stages: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: 12,
  margin: '0 0 24px',
}

export const stage = (background: string): CSSProperties => ({
  background,
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  padding: '28px 24px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 130,
})
