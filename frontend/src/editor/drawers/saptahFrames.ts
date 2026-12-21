import { FabricImage, type FabricObject, Point } from 'fabric'
import type { MaskShape, SlotSpec } from '@/types/document'
import type { EditorEngine } from '../engine/editor'
import { asDory } from '../engine/objects/dory'
import { applySlotClip } from '../engine/objects/masks'
import { coverSlotTransform } from '../engine/objects/slot'

export type SaptahHoleMask = 'circle' | 'rounded' | 'octagon' | 'arch'

export interface SaptahFrameHole {
  /** Normalized hole center X (0..1 of outer frame width). */
  cx: number
  /** Normalized hole center Y (0..1 of outer frame height). */
  cy: number
  /** Normalized hole width (0..1 of outer frame width). */
  w: number
  /** Normalized hole height (0..1 of outer frame height). */
  h: number
  mask: SaptahHoleMask
  radius?: number
}

export interface SaptahPhotoFrame {
  id: string
  name: string
  hole: SaptahFrameHole
  /** Legacy compatibility ratio (min of hole.w, hole.h). */
  innerRatio: number
  svg: string
  src: string
}

export interface SaptahBadgeItem {
  id: string
  name: string
  width: number
  height: number
  svg: string
  previewSrc: string
}

export const ARCH_MASK_PATH =
  'M 0 100 L 0 36 C 0 18 14 14 24 10 C 35 6 43 4 50 0 C 57 4 65 6 76 10 C 86 14 100 18 100 36 L 100 100 Z'

export const OCTAGON_MASK_PATH =
  'M 29.3 0 L 70.7 0 L 100 29.3 L 100 70.7 L 70.7 100 L 29.3 100 L 0 70.7 L 0 29.3 Z'

export function holeToMaskShape(hole: SaptahFrameHole): MaskShape {
  if (hole.mask === 'circle') return 'circle'
  if (hole.mask === 'rounded') return 'rounded'
  if (hole.mask === 'octagon') return { path: OCTAGON_MASK_PATH }
  return { path: ARCH_MASK_PATH }
}

const toSvgDataUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const pngCache = new Map<string, string>()

/**
 * Rasterizes an SVG string to a crisp transparent PNG data URL.
 * Avoids Fabric.js SVG <mask>/zero-dimension/canvas-taint bugs across desktop & mobile browsers.
 */
export async function svgToPngDataUrl(svg: string, width: number, height: number): Promise<string> {
  const key = `${width}x${height}:${svg.length}:${svg.slice(0, 120)}`
  const cached = pngCache.get(key)
  if (cached) return cached

  const url = toSvgDataUrl(svg)
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('SVG rasterize failed'))
    el.src = url
  })

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
  }
  const png = canvas.toDataURL('image/png')
  pngCache.set(key, png)
  return png
}

/** Generates a 16-lobe sinusoidal scalloped lotus path centered at (cx, cy). */
function buildScallopPath(cx: number, cy: number, outerR: number, innerR: number, lobes = 16, steps = 160): string {
  const pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const r = innerR + ((outerR - innerR) * (1 + Math.cos(lobes * a))) / 2
    const x = cx + r * Math.cos(a)
    const y = cy + r * Math.sin(a)
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
  }
  return `${pts.join(' ')} Z`
}

/** Generates a clockwise circular path (for evenodd transparent center cutouts — no <mask> needed). */
function buildCircleSubpath(cx: number, cy: number, r: number): string {
  return `M ${(cx + r).toFixed(1)},${cy.toFixed(1)} A ${r},${r} 0 1,0 ${(cx - r).toFixed(1)},${cy.toFixed(1)} A ${r},${r} 0 1,0 ${(cx + r).toFixed(1)},${cy.toFixed(1)} Z`
}

/** Generates an octagon path centered at (cx, cy) with half-size s. */
function buildOctagonPath(cx: number, cy: number, s: number): string {
  const k = s * 0.4142
  const pts = [
    [cx - k, cy - s],
    [cx + k, cy - s],
    [cx + s, cy - k],
    [cx + s, cy + k],
    [cx + k, cy + s],
    [cx - k, cy + s],
    [cx - s, cy + k],
    [cx - s, cy - k],
  ]
  return `${pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} Z`
}

/** Generates filigree dots around a circle. */
function buildRingDots(cx: number, cy: number, r: number, count: number, dotR: number, fill: string): string {
  let out = ''
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const x = (cx + r * Math.cos(a)).toFixed(1)
    const y = (cy + r * Math.sin(a)).toFixed(1)
    out += `<circle cx="${x}" cy="${y}" r="${dotR}" fill="${fill}"/>`
  }
  return out
}

/** Generates sunburst rays around a hollow circular ring. */
function buildSunRays(cx: number, cy: number, innerR: number, outerR: number, count: number, fill: string): string {
  let out = ''
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const a1 = a - Math.PI / (count * 1.45)
    const a2 = a + Math.PI / (count * 1.45)
    const x1 = (cx + innerR * Math.cos(a1)).toFixed(1)
    const y1 = (cy + innerR * Math.sin(a1)).toFixed(1)
    const xt = (cx + outerR * Math.cos(a)).toFixed(1)
    const yt = (cy + outerR * Math.sin(a)).toFixed(1)
    const x2 = (cx + innerR * Math.cos(a2)).toFixed(1)
    const y2 = (cy + innerR * Math.sin(a2)).toFixed(1)
    out += `<polygon points="${x1},${y1} ${xt},${yt} ${x2},${y2}" fill="${fill}"/>`
  }
  return out
}

/** Generates festive marigold blooms + mango leaves around a circular frame (center stays 100% transparent). */
function buildMarigoldRing(): string {
  let leaves = ''
  let blooms = ''
  const cx = 256
  const cy = 256
  for (let i = 0; i < 12; i++) {
    const deg = i * 30 + 15
    leaves += `<g transform="rotate(${deg} ${cx} ${cy})"><path d="M256,12 C272,34 272,58 256,74 C240,58 240,34 256,12 Z" fill="url(#mgLeaf)" stroke="#14532D" stroke-width="2"/><line x1="256" y1="20" x2="256" y2="70" stroke="#86EFAC" stroke-width="1.5" opacity="0.75"/></g>`
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const bx = (cx + 200 * Math.cos(a)).toFixed(1)
    const by = (cy + 200 * Math.sin(a)).toFixed(1)
    const isGold = i % 2 === 0
    const grad = isGold ? 'url(#mgYellow)' : 'url(#mgOrange)'
    const core = isGold ? '#B45309' : '#7C2D12'
    blooms += `<g transform="translate(${bx},${by})">
      <circle r="30" fill="${grad}" stroke="#7C2D12" stroke-width="1.6"/>
      <circle r="21" fill="none" stroke="#FEF08A" stroke-width="2.2" stroke-dasharray="4 3" opacity="0.88"/>
      <circle r="12" fill="none" stroke="${core}" stroke-width="2" stroke-dasharray="3 2" opacity="0.65"/>
      <circle r="5.5" fill="${core}"/>
    </g>`
  }
  return leaves + blooms
}

/** Generates sacred green tulsi leaves & pink/gold lotus buds around a circular ring. */
function buildTulsiWreath(): string {
  let out = ''
  const cx = 256
  const cy = 256
  for (let i = 0; i < 16; i++) {
    const deg = i * 22.5
    out += `<g transform="rotate(${deg} ${cx} ${cy})">
      <path d="M256,18 C274,40 270,66 256,82 C242,66 238,40 256,18 Z" fill="url(#twGreen)" stroke="#064E3B" stroke-width="1.8"/>
      <line x1="256" y1="26" x2="256" y2="78" stroke="#A7F3D0" stroke-width="1.2" opacity="0.7"/>
    </g>`
  }
  for (let i = 0; i < 8; i++) {
    const deg = i * 45 + 22.5
    out += `<g transform="rotate(${deg} ${cx} ${cy})">
      <path d="M256,28 C270,48 266,68 256,78 C246,68 242,48 256,28 Z" fill="url(#twLotus)" stroke="#881337" stroke-width="1.5"/>
      <circle cx="256" cy="58" r="4.5" fill="#FEF08A"/>
    </g>`
  }
  return out
}

// ============================================================================
// 12 AUTHENTIC MAHARASHTRA SAPTAH PHOTO FRAMES (100% MASK-FREE, CRISP EVENODD)
// ============================================================================

// 1. Mahagaon Pro Triple-Bevel Metallic Temple Gold Medallion
const GOLD_MEDALLION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="gmOuter" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="32%" stop-color="#E5B03B"/>
      <stop offset="68%" stop-color="#9A640E"/>
      <stop offset="100%" stop-color="#FFE484"/>
    </linearGradient>
    <linearGradient id="gmInner" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFE896"/>
      <stop offset="50%" stop-color="#B87A14"/>
      <stop offset="100%" stop-color="#FFF5C4"/>
    </linearGradient>
  </defs>
  <path d="${buildCircleSubpath(256, 256, 246)} ${buildCircleSubpath(256, 256, 186)}" fill="url(#gmOuter)" fill-rule="evenodd"/>
  <circle cx="256" cy="256" r="230" fill="none" stroke="#6B0F1A" stroke-width="11"/>
  <circle cx="256" cy="256" r="213" fill="none" stroke="url(#gmInner)" stroke-width="16"/>
  <circle cx="256" cy="256" r="196" fill="none" stroke="#52060E" stroke-width="6"/>
  <circle cx="256" cy="256" r="189" fill="none" stroke="#FFE484" stroke-width="4.5"/>
  ${buildRingDots(256, 256, 230, 32, 3.3, '#FFE896')}
  ${buildRingDots(256, 256, 204, 24, 2.2, '#FFF9D6')}
</svg>`

// 2. 16-Lobe Scalloped Crimson-Maroon & Gold Lotus Frame
const SCALLOPED_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="sfCrimson" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#B91C1C"/>
      <stop offset="70%" stop-color="#7F121D"/>
      <stop offset="100%" stop-color="#4A060D"/>
    </radialGradient>
    <linearGradient id="sfGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF0A8"/>
      <stop offset="45%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  <path d="${buildScallopPath(256, 256, 248, 224, 16)} ${buildCircleSubpath(256, 256, 174)}" fill="url(#sfGold)" fill-rule="evenodd"/>
  <path d="${buildScallopPath(256, 256, 238, 215, 16)} ${buildCircleSubpath(256, 256, 178)}" fill="url(#sfCrimson)" fill-rule="evenodd"/>
  <circle cx="256" cy="256" r="201" fill="none" stroke="#FFE484" stroke-width="2.5" stroke-dasharray="8 6" opacity="0.9"/>
  <circle cx="256" cy="256" r="184" fill="none" stroke="url(#sfGold)" stroke-width="14"/>
  <circle cx="256" cy="256" r="175" fill="none" stroke="#52060E" stroke-width="4"/>
</svg>`

// 3. Festive Marigold & Mango-Leaf Circular Garland Frame
const MARIGOLD_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="mgLeaf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
    <radialGradient id="mgOrange" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="45%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#C2410C"/>
    </radialGradient>
    <radialGradient id="mgYellow" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#FEF9C3"/>
      <stop offset="50%" stop-color="#FACC15"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </radialGradient>
    <linearGradient id="mgRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  ${buildMarigoldRing()}
  <circle cx="256" cy="256" r="173" fill="none" stroke="url(#mgRim)" stroke-width="18"/>
  <circle cx="256" cy="256" r="164" fill="none" stroke="#6B0F1A" stroke-width="4"/>
  <circle cx="256" cy="256" r="166" fill="none" stroke="#FFE484" stroke-width="2.5"/>
</svg>`

// 4. Traditional Maratha Temple Cusped Arch Frame + Kalash Crown
const TEMPLE_ARCH_HOLE =
  'M118,448 L118,224 C118,162 156,148 184,134 C214,120 236,112 256,98 C276,112 298,120 328,134 C356,148 394,162 394,224 L394,448 Z'

const TEMPLE_ARCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="taGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="35%" stop-color="#E0A834"/>
      <stop offset="70%" stop-color="#9A640E"/>
      <stop offset="100%" stop-color="#FFE484"/>
    </linearGradient>
    <linearGradient id="taMaroon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#8F111B"/>
      <stop offset="100%" stop-color="#4A060D"/>
    </linearGradient>
  </defs>
  <!-- Outer Gold Shrine with EvenOdd Cutout -->
  <path d="M72,474 L72,184 C72,144 114,116 154,96 C192,76 232,62 256,42 C280,62 320,76 358,96 C398,116 440,144 440,184 L440,474 Z ${TEMPLE_ARCH_HOLE}" fill="url(#taGold)" fill-rule="evenodd" stroke="#52060E" stroke-width="4.5"/>
  <!-- Mid Maroon Band with EvenOdd Cutout -->
  <path d="M90,462 L90,192 C90,158 128,132 166,112 C202,94 236,82 256,64 C276,82 310,94 346,112 C384,132 422,158 422,192 L422,462 Z ${TEMPLE_ARCH_HOLE}" fill="url(#taMaroon)" fill-rule="evenodd" stroke="#FFE484" stroke-width="2.5"/>
  <!-- Inner Carved Gold Trim -->
  <path d="${TEMPLE_ARCH_HOLE}" fill="none" stroke="url(#taGold)" stroke-width="11"/>
  <path d="${TEMPLE_ARCH_HOLE}" fill="none" stroke="#52060E" stroke-width="2.5"/>
  <!-- Side Pillars & Pedestal Base -->
  <rect x="64" y="206" width="38" height="256" rx="6" fill="url(#taGold)" stroke="#52060E" stroke-width="3"/>
  <rect x="410" y="206" width="38" height="256" rx="6" fill="url(#taGold)" stroke="#52060E" stroke-width="3"/>
  <rect x="52" y="452" width="408" height="34" rx="8" fill="url(#taGold)" stroke="#52060E" stroke-width="4"/>
  <rect x="74" y="462" width="364" height="14" rx="4" fill="url(#taMaroon)"/>
  <!-- Top Kalash Crown -->
  <ellipse cx="256" cy="40" rx="18" ry="12" fill="url(#taGold)" stroke="#52060E" stroke-width="2.5"/>
  <path d="M256,10 L264,30 L248,30 Z" fill="#FFE484" stroke="#52060E" stroke-width="2"/>
</svg>`

// 5. Royal Sindoor-Maroon Velvet & Pearl Filigree Circle
const ROYAL_MAROON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="rmGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF4BE"/>
      <stop offset="50%" stop-color="#D49A2A"/>
      <stop offset="100%" stop-color="#8A5608"/>
    </linearGradient>
    <radialGradient id="rmVelvet" cx="50%" cy="50%" r="50%">
      <stop offset="72%" stop-color="#991B1B"/>
      <stop offset="100%" stop-color="#450A0A"/>
    </radialGradient>
  </defs>
  <path d="${buildCircleSubpath(256, 256, 246)} ${buildCircleSubpath(256, 256, 186)}" fill="url(#rmVelvet)" fill-rule="evenodd"/>
  <circle cx="256" cy="256" r="244" fill="none" stroke="url(#rmGold)" stroke-width="8"/>
  <circle cx="256" cy="256" r="230" fill="none" stroke="#FFE484" stroke-width="2" stroke-dasharray="4 6"/>
  <circle cx="256" cy="256" r="190" fill="none" stroke="url(#rmGold)" stroke-width="11"/>
  ${buildRingDots(256, 256, 214, 24, 5.5, '#FFF2B2')}
  ${buildRingDots(256, 256, 214, 24, 2.5, '#9A640E')}
</svg>`

// 6. Bhagwa-Suvarna Sunburst Halo Frame (for Sant / Maharaj / Kirtankar)
const SAFFRON_SUN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="ssRay" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="55%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#C2410C"/>
    </linearGradient>
    <linearGradient id="ssGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF5C0"/>
      <stop offset="50%" stop-color="#E5B03B"/>
      <stop offset="100%" stop-color="#92400E"/>
    </linearGradient>
  </defs>
  ${buildSunRays(256, 256, 188, 250, 24, 'url(#ssRay)')}
  <circle cx="256" cy="256" r="196" fill="none" stroke="#7C2D12" stroke-width="18"/>
  <circle cx="256" cy="256" r="196" fill="none" stroke="url(#ssGold)" stroke-width="12"/>
  <circle cx="256" cy="256" r="184" fill="none" stroke="#FEF08A" stroke-width="3.5"/>
  ${buildRingDots(256, 256, 196, 24, 2.8, '#FFFBEB')}
</svg>`

// 7. 8-Sided Royal Octagon Rajmudra Gold Frame
const OCTAGON_RAJMUDRA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="orGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="45%" stop-color="#E0A834"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
    <linearGradient id="orMaroon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#991B1B"/>
      <stop offset="100%" stop-color="#4A060D"/>
    </linearGradient>
  </defs>
  <path d="${buildOctagonPath(256, 256, 240)} ${buildOctagonPath(256, 256, 178)}" fill="url(#orGold)" fill-rule="evenodd" stroke="#52060E" stroke-width="4"/>
  <path d="${buildOctagonPath(256, 256, 224)} ${buildOctagonPath(256, 256, 192)}" fill="url(#orMaroon)" fill-rule="evenodd" stroke="#FFE484" stroke-width="2.5"/>
  <path d="${buildOctagonPath(256, 256, 208)}" fill="none" stroke="#FFE484" stroke-width="2" stroke-dasharray="10 7"/>
  <path d="${buildOctagonPath(256, 256, 180)}" fill="none" stroke="#FFE484" stroke-width="4"/>
</svg>`

// 8. Classic Tall Oval Gold Portrait Frame (for Kirtankar / Sant)
const OVAL_SANT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="osGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="35%" stop-color="#E5B03B"/>
      <stop offset="70%" stop-color="#9A640E"/>
      <stop offset="100%" stop-color="#FFE484"/>
    </linearGradient>
  </defs>
  <ellipse cx="256" cy="256" rx="188" ry="228" fill="none" stroke="url(#osGold)" stroke-width="34"/>
  <ellipse cx="256" cy="256" rx="196" ry="236" fill="none" stroke="#52060E" stroke-width="5"/>
  <ellipse cx="256" cy="256" rx="188" ry="228" fill="none" stroke="#7F121D" stroke-width="11"/>
  <ellipse cx="256" cy="256" rx="188" ry="228" fill="none" stroke="#FFE896" stroke-width="3" stroke-dasharray="4 9"/>
  <ellipse cx="256" cy="256" rx="169" ry="209" fill="none" stroke="#52060E" stroke-width="4"/>
  <ellipse cx="256" cy="256" rx="166" ry="206" fill="none" stroke="#FFF2B2" stroke-width="3"/>
  <!-- Top & Bottom Crown Ornaments -->
  <polygon points="256,8 274,26 256,42 238,26" fill="url(#osGold)" stroke="#52060E" stroke-width="2.5"/>
  <polygon points="256,470 274,486 256,504 238,486" fill="url(#osGold)" stroke="#52060E" stroke-width="2.5"/>
</svg>`

// 9. Ornate Peacock-Teal & Temple Gold Arch Frame
const PEACOCK_ARCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="paGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
    <linearGradient id="paTeal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0F766E"/>
      <stop offset="100%" stop-color="#042F2E"/>
    </linearGradient>
  </defs>
  <path d="M72,474 L72,184 C72,144 114,116 154,96 C192,76 232,62 256,42 C280,62 320,76 358,96 C398,116 440,144 440,184 L440,474 Z ${TEMPLE_ARCH_HOLE}" fill="url(#paGold)" fill-rule="evenodd" stroke="#042F2E" stroke-width="4"/>
  <path d="M90,462 L90,192 C90,158 128,132 166,112 C202,94 236,82 256,64 C276,82 310,94 346,112 C384,132 422,158 422,192 L422,462 Z ${TEMPLE_ARCH_HOLE}" fill="url(#paTeal)" fill-rule="evenodd" stroke="#FFE484" stroke-width="2.5"/>
  <path d="${TEMPLE_ARCH_HOLE}" fill="none" stroke="url(#paGold)" stroke-width="11"/>
  <circle cx="256" cy="68" r="14" fill="#14B8A6" stroke="#FFE484" stroke-width="3"/>
  <circle cx="256" cy="68" r="5" fill="#FFF2B2"/>
  <rect x="54" y="452" width="404" height="32" rx="8" fill="url(#paGold)" stroke="#042F2E" stroke-width="3.5"/>
</svg>`

// 10. Double-Bevel Square Royal Gold + Corner Lotus Frame
const SQUARE_LOTUS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="slGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="35%" stop-color="#E5B03B"/>
      <stop offset="70%" stop-color="#9A640E"/>
      <stop offset="100%" stop-color="#FFE484"/>
    </linearGradient>
    <linearGradient id="slMaroon" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8F111B"/>
      <stop offset="100%" stop-color="#4A060D"/>
    </linearGradient>
  </defs>
  <path d="M26,26 H486 V486 H26 Z M76,76 H436 V436 H76 Z" fill="url(#slGold)" fill-rule="evenodd" stroke="#52060E" stroke-width="4"/>
  <path d="M40,40 H472 V472 H40 Z M66,66 H446 V446 H66 Z" fill="url(#slMaroon)" fill-rule="evenodd" stroke="#FFE484" stroke-width="2"/>
  <rect x="53" y="53" width="406" height="406" fill="none" stroke="#FFE484" stroke-width="2" stroke-dasharray="10 6"/>
  <!-- Corner Diamond Lotuses -->
  <polygon points="48,18 78,48 48,78 18,48" fill="url(#slGold)" stroke="#52060E" stroke-width="3"/>
  <polygon points="464,18 494,48 464,78 434,48" fill="url(#slGold)" stroke="#52060E" stroke-width="3"/>
  <polygon points="48,434 78,464 48,494 18,464" fill="url(#slGold)" stroke="#52060E" stroke-width="3"/>
  <polygon points="464,434 494,464 464,494 434,464" fill="url(#slGold)" stroke="#52060E" stroke-width="3"/>
  <circle cx="48" cy="48" r="8" fill="#8F111B"/>
  <circle cx="464" cy="48" r="8" fill="#8F111B"/>
  <circle cx="48" cy="464" r="8" fill="#8F111B"/>
  <circle cx="464" cy="464" r="8" fill="#8F111B"/>
</svg>`

// 11. Festival Toran Hanging Mango-Leaf Rectangular Frame
const TORAN_RECT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="trGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
    <linearGradient id="trLeaf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
  </defs>
  <path d="M34,34 H478 V478 H34 Z M74,74 H438 V438 H74 Z" fill="url(#trGold)" fill-rule="evenodd" stroke="#6B0F1A" stroke-width="4"/>
  <path d="M46,46 H466 V466 H46 Z M66,66 H446 V446 H66 Z" fill="#7F121D" fill-rule="evenodd"/>
  <!-- Top Hanging Mango Leaves + Marigold Beads -->
  <path d="M96,46 C112,72 110,98 96,114 C82,98 80,72 96,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M160,46 C176,72 174,98 160,114 C146,98 144,72 160,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M224,46 C240,72 238,98 224,114 C210,98 208,72 224,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M288,46 C304,72 302,98 288,114 C274,98 272,72 288,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M352,46 C368,72 366,98 352,114 C338,98 336,72 352,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M416,46 C432,72 430,98 416,114 C402,98 400,72 416,46 Z" fill="url(#trLeaf)" stroke="#14532D" stroke-width="2"/>
  <circle cx="128" cy="60" r="18" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="192" cy="60" r="18" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <circle cx="256" cy="64" r="22" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="320" cy="60" r="18" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <circle cx="384" cy="60" r="18" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="256" cy="64" r="8" fill="#FEF08A"/>
</svg>`

// 12. Sacred Tulsi-Lotus Circular Wreath Frame
const TULSI_WREATH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="twGreen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#34D399"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
    <linearGradient id="twLotus" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDA4AF"/>
      <stop offset="60%" stop-color="#E11D48"/>
      <stop offset="100%" stop-color="#881337"/>
    </linearGradient>
    <linearGradient id="twGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  ${buildTulsiWreath()}
  <circle cx="256" cy="256" r="176" fill="none" stroke="url(#twGold)" stroke-width="18"/>
  <circle cx="256" cy="256" r="167" fill="none" stroke="#064E3B" stroke-width="4"/>
  <circle cx="256" cy="256" r="170" fill="none" stroke="#FFE484" stroke-width="2.5"/>
</svg>`

// ============================================================================
// 8 AUTHENTIC SAPTAH SEALS, RIBBONS, PLAQUES & BORDERS
// ============================================================================

const SCALLOPED_SEAL_BADGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
  <defs>
    <radialGradient id="sbFill" cx="50%" cy="42%" r="58%">
      <stop offset="0%" stop-color="#B91C1C"/>
      <stop offset="68%" stop-color="#7F121D"/>
      <stop offset="100%" stop-color="#4A060D"/>
    </radialGradient>
    <linearGradient id="sbGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  <path d="${buildScallopPath(160, 160, 154, 136, 16)}" fill="url(#sbGold)"/>
  <path d="${buildScallopPath(160, 160, 146, 129, 16)}" fill="url(#sbFill)"/>
  <circle cx="160" cy="160" r="118" fill="none" stroke="#FFE484" stroke-width="2.5" stroke-dasharray="6 5" opacity="0.9"/>
  <circle cx="160" cy="160" r="108" fill="none" stroke="#D9A434" stroke-width="1.2" opacity="0.6"/>
</svg>`

const NOTCHED_PLAQUE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 120" width="560" height="120">
  <defs>
    <linearGradient id="npGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#9A640E"/>
    </linearGradient>
    <linearGradient id="npBg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#52060E"/>
      <stop offset="50%" stop-color="#8F111B"/>
      <stop offset="100%" stop-color="#52060E"/>
    </linearGradient>
  </defs>
  <polygon points="32,6 528,6 554,32 554,88 528,114 32,114 6,88 6,32" fill="url(#npGold)"/>
  <polygon points="36,13 524,13 546,35 546,85 524,107 36,107 14,85 14,35" fill="url(#npBg)"/>
  <polygon points="41,20 519,20 538,39 538,81 519,100 41,100 22,81 22,39" fill="none" stroke="#FFE484" stroke-width="1.5" opacity="0.7"/>
  <polygon points="44,60 54,50 64,60 54,70" fill="#FFE484"/>
  <polygon points="496,60 506,50 516,60 506,70" fill="#FFE484"/>
</svg>`

const KIRTANKAR_RIBBON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 160" width="540" height="160">
  <defs>
    <linearGradient id="krSilk" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFDF7"/>
      <stop offset="55%" stop-color="#FFF3D4"/>
      <stop offset="100%" stop-color="#F7DC9C"/>
    </linearGradient>
    <linearGradient id="krSaffron" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B91C1C"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
    <linearGradient id="krGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  <path d="M72,34 L488,34 C512,34 528,58 528,86 C528,114 512,138 488,138 L72,138 Z" fill="url(#krSilk)" stroke="#8F111B" stroke-width="3.5"/>
  <path d="M72,131 L486,131 C506,131 520,112 522,94 L522,102 C520,122 506,138 486,138 L72,138 Z" fill="#8F111B"/>
  <rect x="148" y="16" width="240" height="32" rx="16" fill="url(#krSaffron)" stroke="#FFE484" stroke-width="2"/>
  <circle cx="80" cy="84" r="64" fill="url(#krGold)" stroke="#52060E" stroke-width="3"/>
  <circle cx="80" cy="84" r="53" fill="#FFF9EB" stroke="#8F111B" stroke-width="3"/>
</svg>`

const SCROLL_BANNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 130" width="600" height="130">
  <defs>
    <linearGradient id="scGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
    <linearGradient id="scRed" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#52060E"/>
      <stop offset="50%" stop-color="#991B1B"/>
      <stop offset="100%" stop-color="#52060E"/>
    </linearGradient>
  </defs>
  <polygon points="8,36 96,36 96,116 8,116 34,76" fill="#52060E" stroke="url(#scGold)" stroke-width="3"/>
  <polygon points="592,36 504,36 504,116 592,116 566,76" fill="#52060E" stroke="url(#scGold)" stroke-width="3"/>
  <rect x="68" y="16" width="464" height="84" rx="14" fill="url(#scGold)"/>
  <rect x="74" y="22" width="452" height="72" rx="10" fill="url(#scRed)"/>
  <rect x="82" y="30" width="436" height="56" rx="7" fill="none" stroke="#FFE484" stroke-width="1.5" opacity="0.75"/>
</svg>`

const DATE_PILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 90" width="420" height="90">
  <defs>
    <linearGradient id="dpSaffron" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B91C1C"/>
      <stop offset="50%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
    <linearGradient id="dpGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="100%" stop-color="#D9A434"/>
    </linearGradient>
  </defs>
  <rect x="8" y="10" width="404" height="70" rx="35" fill="url(#dpSaffron)" stroke="url(#dpGold)" stroke-width="5"/>
  <rect x="18" y="20" width="384" height="50" rx="25" fill="none" stroke="#FEF08A" stroke-width="1.6" opacity="0.8"/>
  <circle cx="42" cy="45" r="7" fill="#FEF08A"/>
  <circle cx="378" cy="45" r="7" fill="#FEF08A"/>
</svg>`

const TOP_TORAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 140" width="640" height="140">
  <defs>
    <linearGradient id="ttLeaf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
  </defs>
  <path d="M10,20 Q160,64 320,24 Q480,64 630,20" fill="none" stroke="#D97706" stroke-width="6"/>
  <path d="M70,34 C86,66 84,96 70,116 C56,96 54,66 70,34 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M140,42 C156,74 154,104 140,124 C126,104 124,74 140,42 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M210,38 C226,70 224,100 210,120 C196,100 194,70 210,38 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M280,28 C296,60 294,90 280,110 C266,90 264,60 280,28 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M360,28 C376,60 374,90 360,110 C346,90 344,60 360,28 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M430,38 C446,70 444,100 430,120 C416,100 414,70 430,38 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M500,42 C516,74 514,104 500,124 C486,104 484,74 500,42 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <path d="M570,34 C586,66 584,96 570,116 C556,96 554,66 570,34 Z" fill="url(#ttLeaf)" stroke="#14532D" stroke-width="2"/>
  <circle cx="105" cy="40" r="20" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="175" cy="44" r="20" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <circle cx="245" cy="36" r="20" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="320" cy="34" r="24" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <circle cx="395" cy="36" r="20" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="465" cy="44" r="20" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  <circle cx="535" cy="40" r="20" fill="#F97316" stroke="#7C2D12" stroke-width="2"/>
  <circle cx="320" cy="34" r="8" fill="#B45309"/>
</svg>`

const CORNER_FILIGREE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="cfGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="100%" stop-color="#8F5B08"/>
    </linearGradient>
  </defs>
  <path d="M18,222 L18,18 L222,18" fill="none" stroke="url(#cfGold)" stroke-width="14" stroke-linecap="round"/>
  <path d="M36,204 L36,36 L204,36" fill="none" stroke="#7F121D" stroke-width="5"/>
  <path d="M48,180 C48,100 100,48 180,48" fill="none" stroke="url(#cfGold)" stroke-width="6"/>
  <polygon points="48,18 78,48 48,78 18,48" fill="url(#cfGold)" stroke="#52060E" stroke-width="3"/>
  <circle cx="48" cy="48" r="9" fill="#8F111B"/>
  <circle cx="110" cy="70" r="6" fill="#FFE484"/>
  <circle cx="70" cy="110" r="6" fill="#FFE484"/>
</svg>`

const KALASH_DIVIDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 90" width="560" height="90">
  <defs>
    <linearGradient id="kdGold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#D9A434" stop-opacity="0"/>
      <stop offset="25%" stop-color="#FFE484"/>
      <stop offset="50%" stop-color="#D9A434"/>
      <stop offset="75%" stop-color="#FFE484"/>
      <stop offset="100%" stop-color="#D9A434" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <line x1="20" y1="45" x2="230" y2="45" stroke="url(#kdGold)" stroke-width="5"/>
  <line x1="330" y1="45" x2="540" y2="45" stroke="url(#kdGold)" stroke-width="5"/>
  <circle cx="280" cy="45" r="24" fill="#7F121D" stroke="#FFE484" stroke-width="4"/>
  <path d="M280,26 C289,37 289,51 280,62 C271,51 271,37 280,26 Z" fill="#FFE484"/>
  <polygon points="222,45 234,35 246,45 234,55" fill="#FFE484"/>
  <polygon points="314,45 326,35 338,45 326,55" fill="#FFE484"/>
</svg>`

export const SAPTAH_PHOTO_FRAMES: SaptahPhotoFrame[] = [
  {
    id: 'saptah_gold_medallion',
    name: 'सुवर्ण मेडलियन',
    hole: { cx: 0.5, cy: 0.5, w: 0.72, h: 0.72, mask: 'circle' },
    innerRatio: 0.72,
    svg: GOLD_MEDALLION_SVG,
    src: toSvgDataUrl(GOLD_MEDALLION_SVG),
  },
  {
    id: 'saptah_scalloped_frame',
    name: '१६-पाकळ्या कमळ',
    hole: { cx: 0.5, cy: 0.5, w: 0.68, h: 0.68, mask: 'circle' },
    innerRatio: 0.68,
    svg: SCALLOPED_FRAME_SVG,
    src: toSvgDataUrl(SCALLOPED_FRAME_SVG),
  },
  {
    id: 'saptah_marigold_toran',
    name: 'झेंडू तोरण फ्रेम',
    hole: { cx: 0.5, cy: 0.5, w: 0.64, h: 0.64, mask: 'circle' },
    innerRatio: 0.64,
    svg: MARIGOLD_FRAME_SVG,
    src: toSvgDataUrl(MARIGOLD_FRAME_SVG),
  },
  {
    id: 'saptah_temple_arch',
    name: 'मंदिर कमान फ्रेम',
    hole: { cx: 0.5, cy: 0.533, w: 0.54, h: 0.684, mask: 'arch' },
    innerRatio: 0.54,
    svg: TEMPLE_ARCH_SVG,
    src: toSvgDataUrl(TEMPLE_ARCH_SVG),
  },
  {
    id: 'saptah_royal_maroon',
    name: 'राजेशाही मरून रिंग',
    hole: { cx: 0.5, cy: 0.5, w: 0.72, h: 0.72, mask: 'circle' },
    innerRatio: 0.72,
    svg: ROYAL_MAROON_SVG,
    src: toSvgDataUrl(ROYAL_MAROON_SVG),
  },
  {
    id: 'saptah_saffron_sun',
    name: 'भगवा सूर्यचक्र',
    hole: { cx: 0.5, cy: 0.5, w: 0.72, h: 0.72, mask: 'circle' },
    innerRatio: 0.72,
    svg: SAFFRON_SUN_SVG,
    src: toSvgDataUrl(SAFFRON_SUN_SVG),
  },
  {
    id: 'saptah_octagon_rajmudra',
    name: 'अष्टकोनी राजमुद्रा',
    hole: { cx: 0.5, cy: 0.5, w: 0.70, h: 0.70, mask: 'octagon' },
    innerRatio: 0.70,
    svg: OCTAGON_RAJMUDRA_SVG,
    src: toSvgDataUrl(OCTAGON_RAJMUDRA_SVG),
  },
  {
    id: 'saptah_oval_sant',
    name: 'अंडाकृती संत फ्रेम',
    hole: { cx: 0.5, cy: 0.5, w: 0.65, h: 0.80, mask: 'circle' },
    innerRatio: 0.65,
    svg: OVAL_SANT_SVG,
    src: toSvgDataUrl(OVAL_SANT_SVG),
  },
  {
    id: 'saptah_peacock_arch',
    name: 'मोराची कमान',
    hole: { cx: 0.5, cy: 0.533, w: 0.54, h: 0.684, mask: 'arch' },
    innerRatio: 0.54,
    svg: PEACOCK_ARCH_SVG,
    src: toSvgDataUrl(PEACOCK_ARCH_SVG),
  },
  {
    id: 'saptah_square_lotus',
    name: 'चौकोनी सुवर्ण चौकट',
    hole: { cx: 0.5, cy: 0.5, w: 0.70, h: 0.70, mask: 'rounded', radius: 0.04 },
    innerRatio: 0.70,
    svg: SQUARE_LOTUS_SVG,
    src: toSvgDataUrl(SQUARE_LOTUS_SVG),
  },
  {
    id: 'saptah_toran_rect',
    name: 'तोरण चौकट फ्रेम',
    hole: { cx: 0.5, cy: 0.5, w: 0.71, h: 0.71, mask: 'rounded', radius: 0.04 },
    innerRatio: 0.71,
    svg: TORAN_RECT_SVG,
    src: toSvgDataUrl(TORAN_RECT_SVG),
  },
  {
    id: 'saptah_tulsi_wreath',
    name: 'तुळस-कमळ वलय',
    hole: { cx: 0.5, cy: 0.5, w: 0.65, h: 0.65, mask: 'circle' },
    innerRatio: 0.65,
    svg: TULSI_WREATH_SVG,
    src: toSvgDataUrl(TULSI_WREATH_SVG),
  },
]

export const SAPTAH_BADGES: SaptahBadgeItem[] = [
  {
    id: 'saptah_scalloped_seal',
    name: '१६-पाकळ्या सील',
    width: 320,
    height: 320,
    svg: SCALLOPED_SEAL_BADGE_SVG,
    previewSrc: toSvgDataUrl(SCALLOPED_SEAL_BADGE_SVG),
  },
  {
    id: 'saptah_notched_plaque',
    name: '८-कोनी सुवर्ण प्लाक',
    width: 560,
    height: 120,
    svg: NOTCHED_PLAQUE_SVG,
    previewSrc: toSvgDataUrl(NOTCHED_PLAQUE_SVG),
  },
  {
    id: 'saptah_kirtankar_ribbon',
    name: 'कीर्तनकार रिबन',
    width: 540,
    height: 160,
    svg: KIRTANKAR_RIBBON_SVG,
    previewSrc: toSvgDataUrl(KIRTANKAR_RIBBON_SVG),
  },
  {
    id: 'saptah_scroll_banner',
    name: 'सुवर्ण स्क्रोल बॅनर',
    width: 600,
    height: 130,
    svg: SCROLL_BANNER_SVG,
    previewSrc: toSvgDataUrl(SCROLL_BANNER_SVG),
  },
  {
    id: 'saptah_date_pill',
    name: 'भगवा तारीख पट्टी',
    width: 420,
    height: 90,
    svg: DATE_PILL_SVG,
    previewSrc: toSvgDataUrl(DATE_PILL_SVG),
  },
  {
    id: 'saptah_top_toran',
    name: 'मंदिर तोरण पट्टी',
    width: 640,
    height: 140,
    svg: TOP_TORAN_SVG,
    previewSrc: toSvgDataUrl(TOP_TORAN_SVG),
  },
  {
    id: 'saptah_corner_filigree',
    name: 'सुवर्ण कोपरा नक्षी',
    width: 240,
    height: 240,
    svg: CORNER_FILIGREE_SVG,
    previewSrc: toSvgDataUrl(CORNER_FILIGREE_SVG),
  },
  {
    id: 'saptah_kalash_divider',
    name: 'कलश-दीप विभाजक',
    width: 560,
    height: 90,
    svg: KALASH_DIVIDER_SVG,
    previewSrc: toSvgDataUrl(KALASH_DIVIDER_SVG),
  },
]

export function findSaptahFrameById(id?: string | null): SaptahPhotoFrame | null {
  if (!id) return null
  return SAPTAH_PHOTO_FRAMES.find((f) => f.id === id) ?? null
}

/**
 * Computes the exact inner slot rectangle (cx, cy, width, height) for a frame placed at (frameCx, frameCy, outerSize).
 */
export function computeFrameHoleSlot(
  frame: SaptahPhotoFrame,
  frameCx: number,
  frameCy: number,
  outerW: number,
  outerH: number,
  angle = 0,
  src?: string,
): SlotSpec {
  const rad = (angle * Math.PI) / 180
  const localDx = (frame.hole.cx - 0.5) * outerW
  const localDy = (frame.hole.cy - 0.5) * outerH
  const rotDx = localDx * Math.cos(rad) - localDy * Math.sin(rad)
  const rotDy = localDx * Math.sin(rad) + localDy * Math.cos(rad)

  const slot: SlotSpec = {
    cx: frameCx + rotDx,
    cy: frameCy + rotDy,
    width: outerW * frame.hole.w,
    height: outerH * frame.hole.h,
    angle,
    mask: holeToMaskShape(frame.hole),
  }
  if (frame.hole.radius !== undefined) slot.radius = frame.hole.radius
  if (src) slot.src = src
  return slot
}

/**
 * Applies a frame's slot mask & cover fit cleanly onto a FabricImage (fixing origin, scale, clip, and link IDs).
 */
export function fitImageIntoFrameHole(
  imgObj: FabricImage,
  frame: SaptahPhotoFrame,
  frameCx: number,
  frameCy: number,
  outerW: number,
  outerH: number,
  angle = 0,
): void {
  const src = asDory(imgObj).docSrc || imgObj.getSrc() || undefined
  const slot = computeFrameHoleSlot(frame, frameCx, frameCy, outerW, outerH, angle, src)
  const natW = imgObj.width || 512
  const natH = imgObj.height || 512
  const cover = coverSlotTransform(slot, natW, natH)

  imgObj.set({
    originX: 'center',
    originY: 'center',
    scaleX: cover.scale,
    scaleY: cover.scale,
    angle,
  })
  imgObj.setPositionByOrigin(new Point(cover.cx, cover.cy), 'center', 'center')
  asDory(imgObj).slot = slot
  asDory(imgObj).maskShape = undefined
  applySlotClip(imgObj)
  imgObj.setCoords()
}

/**
 * Inserts a Saptah badge/ribbon/ornament as a crisp 2x transparent PNG FabricImage so gradients never break.
 */
export async function insertSaptahBadge(editor: EditorEngine, badge: SaptahBadgeItem): Promise<void> {
  const pageId = editor.state.activePageId
  if (!pageId) return
  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const page = editor.pageSizeOf(pageId)

  const pngUrl = await svgToPngDataUrl(badge.svg, badge.width * 2, badge.height * 2)
  const obj = await FabricImage.fromURL(pngUrl, { crossOrigin: 'anonymous' })
  const maxW = Math.round(page.width * 0.52)
  const maxH = Math.round(page.height * 0.34)
  const fitScale = Math.min(maxW / (obj.width || badge.width * 2), maxH / (obj.height || badge.height * 2))

  obj.set({
    originX: 'center',
    originY: 'center',
    left: Math.round(page.width / 2),
    top: Math.round(page.height / 2),
    scaleX: fitScale,
    scaleY: fitScale,
  })
  asDory(obj).id = `${badge.id}_${Date.now()}`
  asDory(obj).name = badge.name
  asDory(obj).elementId = badge.id
  asDory(obj).docSrc = pngUrl

  canvas.add(obj)
  obj.setCoords()
  canvas.setActiveObject(obj)
  canvas.requestRenderAll()
  editor.commit(pageId, { label: `${badge.name} जोडले` })
}

/**
 * Inserts or swaps an authentic Saptah photo frame on the active page:
 * - Works cleanly on template photos, regular uploaded photos, OR existing framed photos.
 * - Always normalizes IDs (`${base}_img` + `${base}_frame`), center origins, hole clipPaths, and z-order.
 */
export async function insertSaptahPhotoFrame(editor: EditorEngine, frame: SaptahPhotoFrame): Promise<void> {
  const pageId = editor.state.activePageId
  if (!pageId) return
  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const active = canvas.getActiveObject()

  const pngUrl = await svgToPngDataUrl(frame.svg, 640, 640)

  if (active) {
    const id = asDory(active).id ?? ''
    const isFrame = id.endsWith('_frame') || id.endsWith('_halo')
    const isPhoto = id.endsWith('_img') || (!isFrame && active instanceof FabricImage)

    if (isPhoto || isFrame) {
      const base = id ? id.replace(/_(img|frame|halo)$/, '') : `saptah_${Date.now()}`
      const objs = canvas.getObjects()

      let imgObj: FabricImage | null = null
      let oldFrame: FabricObject | null = null

      if (isFrame) {
        oldFrame = active
        const found = objs.find((o) => asDory(o).id === `${base}_img`)
        if (found instanceof FabricImage) imgObj = found
      } else if (active instanceof FabricImage) {
        imgObj = active
        oldFrame =
          objs.find((o) => {
            const oid = asDory(o).id ?? ''
            return oid === `${base}_frame` || oid === `${base}_halo`
          }) ?? null
      }

      if (imgObj) {
        // Normalize photo ID so frame <-> photo linking ALWAYS works, even for freshly uploaded photos!
        asDory(imgObj).id = `${base}_img`

        const anchor = oldFrame ?? imgObj
        const center = anchor.getCenterPoint()
        const angle = anchor.angle || 0

        const outerSize = oldFrame
          ? Math.max(oldFrame.getScaledWidth(), oldFrame.getScaledHeight(), 180)
          : Math.max(
              imgObj.getScaledWidth() / frame.hole.w,
              imgObj.getScaledHeight() / frame.hole.h,
              220,
            )

        // Fit & clip photo cleanly into the new frame's exact hole geometry
        fitImageIntoFrameHole(imgObj, frame, center.x, center.y, outerSize, outerSize, angle)

        const deco = await FabricImage.fromURL(pngUrl, { crossOrigin: 'anonymous' })
        const scale = outerSize / (deco.width || 640)
        deco.set({
          originX: 'center',
          originY: 'center',
          scaleX: scale,
          scaleY: scale,
          angle,
        })
        deco.setPositionByOrigin(new Point(center.x, center.y), 'center', 'center')
        asDory(deco).id = `${base}_frame`
        asDory(deco).name = frame.name
        asDory(deco).elementId = frame.id
        asDory(deco).docSrc = pngUrl

        if (oldFrame) canvas.remove(oldFrame)
        const imgIdx = canvas.getObjects().indexOf(imgObj)
        if (imgIdx >= 0) {
          canvas.insertAt(imgIdx + 1, deco)
        } else {
          canvas.add(deco)
        }
        deco.setCoords()
        canvas.setActiveObject(deco)
        canvas.requestRenderAll()
        editor.commit(pageId, { label: `${frame.name} लावली` })
        return
      }
    }
  }

  // Insert a fresh linked placeholder + authentic Saptah frame pair at canvas center
  const page = editor.pageSizeOf(pageId)
  const cx = Math.round(page.width / 2)
  const cy = Math.round(page.height / 2)
  const uid = `saptah_${Date.now()}`

  const blank = document.createElement('canvas')
  blank.width = 512
  blank.height = 512
  const bctx = blank.getContext('2d')
  if (bctx) {
    const grad = bctx.createRadialGradient(256, 220, 30, 256, 256, 256)
    grad.addColorStop(0, '#FFF8E7')
    grad.addColorStop(1, '#F3DEC0')
    bctx.fillStyle = grad
    bctx.fillRect(0, 0, 512, 512)
    bctx.fillStyle = '#7F121D'
    bctx.font = 'bold 34px sans-serif'
    bctx.textAlign = 'center'
    bctx.fillText('फोटोसाठी २ वेळा', 256, 244)
    bctx.fillText('टच / क्लिक करा', 256, 290)
  }
  const blankUrl = blank.toDataURL('image/png')

  const outerSize = Math.round(Math.min(page.width, page.height) * 0.36)
  const imgObj = await FabricImage.fromURL(blankUrl, { crossOrigin: 'anonymous' })
  asDory(imgObj).id = `${uid}_img`
  asDory(imgObj).name = `${frame.name} फोटो`
  asDory(imgObj).docSrc = blankUrl
  fitImageIntoFrameHole(imgObj, frame, cx, cy, outerSize, outerSize, 0)

  const deco = await FabricImage.fromURL(pngUrl, { crossOrigin: 'anonymous' })
  const scale = outerSize / (deco.width || 640)
  deco.set({
    originX: 'center',
    originY: 'center',
    scaleX: scale,
    scaleY: scale,
  })
  deco.setPositionByOrigin(new Point(cx, cy), 'center', 'center')
  asDory(deco).id = `${uid}_frame`
  asDory(deco).name = frame.name
  asDory(deco).elementId = frame.id
  asDory(deco).docSrc = pngUrl

  canvas.add(imgObj)
  canvas.add(deco)
  deco.setCoords()
  canvas.setActiveObject(deco)
  canvas.requestRenderAll()
  editor.commit(pageId, { label: `${frame.name} जोडली` })
}
