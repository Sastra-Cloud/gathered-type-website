import { getSiteIdentity } from '@/lib/get-site-identity'
import { BrandMark } from './BrandIcon'

export async function BrandLogo() {
  const brand = await getSiteIdentity()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
      <BrandMark brand={brand} size="3.5rem" />
      <div style={{ textAlign: 'center', lineHeight: 1.3 }}>
        <div style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '0.01em' }}>{brand.adminName}</div>
        <div style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-500)' }}>
          Editorial CMS
        </div>
      </div>
    </div>
  )
}
