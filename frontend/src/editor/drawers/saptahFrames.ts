import { FabricImage } from 'fabric'
import type { EditorEngine } from '../engine/editor'
import { asDory } from '../engine/objects/dory'
import { applySlotClip } from '../engine/objects/masks'

export interface SaptahPhotoFrame {
  id: string
  name: string
  mask: 'circle' | 'rounded'
  innerRatio: number
  svg: string
  src: string
}

export interface SaptahBadgeItem {
  id: string
  name: string
  svg: string
  previewSrc: string
}

const toSvgDataUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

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

/** Generates festive marigold blooms + mango leaves around a circular frame. */
function buildMarigoldRing(): string {
  let leaves = ''
  let blooms = ''
  const cx = 256
  const cy = 256
  for (let i = 0; i < 12; i++) {
    const deg = i * 30 + 15
    leaves += `<g transform="rotate(${deg} ${cx} ${cy})"><path d="M256,14 C272,38 272,62 256,78 C240,62 240,38 256,14 Z" fill="url(#mgLeaf)" stroke="#14532D" stroke-width="2"/><line x1="256" y1="22" x2="256" y2="74" stroke="#86EFAC" stroke-width="1.5" opacity="0.7"/></g>`
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const bx = (cx + 196 * Math.cos(a)).toFixed(1)
    const by = (cy + 196 * Math.sin(a)).toFixed(1)
    const isGold = i % 2 === 0
    const grad = isGold ? 'url(#mgYellow)' : 'url(#mgOrange)'
    const core = isGold ? '#B45309' : '#7C2D12'
    blooms += `<g transform="translate(${bx},${by})">
      <circle r="31" fill="${grad}" stroke="#7C2D12" stroke-width="1.6"/>
      <circle r="22" fill="none" stroke="#FEF08A" stroke-width="2.2" stroke-dasharray="4 3" opacity="0.85"/>
      <circle r="13" fill="none" stroke="${core}" stroke-width="2" stroke-dasharray="3 2" opacity="0.65"/>
      <circle r="6" fill="${core}"/>
    </g>`
  }
  return leaves + blooms
}

// 1. Authentic Mahagaon Pro Triple-Bevel Metallic Temple Gold Medallion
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
    <mask id="gmHole">
      <rect width="512" height="512" fill="white"/>
      <circle cx="256" cy="256" r="186" fill="black"/>
    </mask>
  </defs>
  <g mask="url(#gmHole)">
    <circle cx="256" cy="256" r="244" fill="url(#gmOuter)"/>
    <circle cx="256" cy="256" r="230" fill="none" stroke="#6B0F1A" stroke-width="10"/>
    <circle cx="256" cy="256" r="214" fill="none" stroke="url(#gmInner)" stroke-width="16"/>
    <circle cx="256" cy="256" r="196" fill="none" stroke="#52060E" stroke-width="6"/>
    <circle cx="256" cy="256" r="189" fill="none" stroke="#FFE484" stroke-width="4"/>
    ${buildRingDots(256, 256, 230, 32, 3.2, '#FFE896')}
    ${buildRingDots(256, 256, 204, 24, 2.2, '#FFF9D6')}
  </g>
</svg>`

// 2. Authentic 16-Lobe Scalloped Crimson-Maroon & Gold Lotus Frame (from saptah-corosel research)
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
    <mask id="sfHole">
      <rect width="512" height="512" fill="white"/>
      <circle cx="256" cy="256" r="172" fill="black"/>
    </mask>
  </defs>
  <g mask="url(#sfHole)">
    <path d="${buildScallopPath(256, 256, 248, 224, 16)}" fill="url(#sfGold)"/>
    <path d="${buildScallopPath(256, 256, 238, 215, 16)}" fill="url(#sfCrimson)"/>
    <circle cx="256" cy="256" r="201" fill="none" stroke="#FFE484" stroke-width="2.5" stroke-dasharray="8 6" opacity="0.9"/>
    <circle cx="256" cy="256" r="184" fill="none" stroke="url(#sfGold)" stroke-width="14"/>
    <circle cx="256" cy="256" r="175" fill="none" stroke="#52060E" stroke-width="4"/>
  </g>
</svg>`

// 3. Authentic Festive Marigold & Mango-Leaf Circular Frame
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
    <mask id="mgHole">
      <rect width="512" height="512" fill="white"/>
      <circle cx="256" cy="256" r="162" fill="black"/>
    </mask>
  </defs>
  <g mask="url(#mgHole)">
    <circle cx="256" cy="256" r="176" fill="none" stroke="url(#mgRim)" stroke-width="18"/>
    ${buildMarigoldRing()}
    <circle cx="256" cy="256" r="166" fill="none" stroke="#FFE484" stroke-width="5"/>
  </g>
</svg>`

// 4. Authentic Traditional Maratha Temple Arch Frame (Cusped Arch + Kalash Crown)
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
    <mask id="taHole">
      <rect width="512" height="512" fill="white"/>
      <path d="M126,448 L126,214 C126,184 148,170 162,158 C176,144 188,128 214,124 C232,120 244,104 256,92 C268,104 280,120 298,124 C324,128 336,144 350,158 C364,170 386,184 386,214 L386,448 Z" fill="black"/>
    </mask>
  </defs>
  <g mask="url(#taHole)">
    <path d="M74,474 L74,178 C74,142 114,116 154,96 C192,76 232,62 256,42 C280,62 320,76 358,96 C398,116 438,142 438,178 L438,474 Z" fill="url(#taGold)" stroke="#52060E" stroke-width="5"/>
    <path d="M92,462 L92,188 C92,156 128,132 166,112 C202,94 236,82 256,64 C276,82 310,94 346,112 C384,132 420,156 420,188 L420,462 Z" fill="url(#taMaroon)" stroke="#FFE484" stroke-width="3"/>
    <path d="M114,454 L114,208 C114,176 140,160 156,146 C172,130 186,114 212,110 C230,106 244,92 256,78 C268,92 282,106 300,110 C326,114 340,130 356,146 C372,160 398,176 398,208 L398,454 Z" fill="url(#taGold)"/>
    <rect x="64" y="200" width="44" height="262" rx="6" fill="url(#taGold)" stroke="#52060E" stroke-width="3"/>
    <rect x="404" y="200" width="44" height="262" rx="6" fill="url(#taGold)" stroke="#52060E" stroke-width="3"/>
    <rect x="52" y="454" width="408" height="32" rx="8" fill="url(#taGold)" stroke="#52060E" stroke-width="4"/>
    <rect x="74" y="463" width="364" height="14" rx="4" fill="url(#taMaroon)"/>
  </g>
  <ellipse cx="256" cy="40" rx="18" ry="12" fill="url(#taGold)" stroke="#52060E" stroke-width="2.5"/>
  <path d="M256,10 L264,30 L248,30 Z" fill="#FFE484" stroke="#52060E" stroke-width="2"/>
</svg>`

// 5. Badge: 16-Lobe Scalloped Crimson-Gold Seal (सप्ताह प्रारंभ / सांगता / महाप्रसाद / स्थळ)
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

// 6. Badge: 8-Sided Concentric Gold & Maroon Notched Plaque (मौजे महागांव / साप्ताहिक कार्यक्रम)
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

// 7. Badge: Authentic Tapered Ivory-Gold Kirtankar Silk Ribbon + Warm Saffron Date Pill (Mode A)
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

// 8. Badge: Swallowtail Sindoor-Maroon & Gold Scroll Banner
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

export const SAPTAH_PHOTO_FRAMES: SaptahPhotoFrame[] = [
  {
    id: 'saptah_gold_medallion',
    name: 'सुवर्ण मेडलियन',
    mask: 'circle',
    innerRatio: 0.72,
    svg: GOLD_MEDALLION_SVG,
    src: toSvgDataUrl(GOLD_MEDALLION_SVG),
  },
  {
    id: 'saptah_scalloped_frame',
    name: '१६-पाकळ्या कमळ',
    mask: 'circle',
    innerRatio: 0.67,
    svg: SCALLOPED_FRAME_SVG,
    src: toSvgDataUrl(SCALLOPED_FRAME_SVG),
  },
  {
    id: 'saptah_marigold_toran',
    name: 'झेंडू तोरण फ्रेम',
    mask: 'circle',
    innerRatio: 0.63,
    svg: MARIGOLD_FRAME_SVG,
    src: toSvgDataUrl(MARIGOLD_FRAME_SVG),
  },
  {
    id: 'saptah_temple_arch',
    name: 'मंदिर कमान फ्रेम',
    mask: 'rounded',
    innerRatio: 0.56,
    svg: TEMPLE_ARCH_SVG,
    src: toSvgDataUrl(TEMPLE_ARCH_SVG),
  },
]

export const SAPTAH_BADGES: SaptahBadgeItem[] = [
  {
    id: 'saptah_scalloped_seal',
    name: '१६-पाकळ्या सील',
    svg: SCALLOPED_SEAL_BADGE_SVG,
    previewSrc: toSvgDataUrl(SCALLOPED_SEAL_BADGE_SVG),
  },
  {
    id: 'saptah_notched_plaque',
    name: '८-कोनी सुवर्ण प्लाक',
    svg: NOTCHED_PLAQUE_SVG,
    previewSrc: toSvgDataUrl(NOTCHED_PLAQUE_SVG),
  },
  {
    id: 'saptah_kirtankar_ribbon',
    name: 'कीर्तनकार रिबन',
    svg: KIRTANKAR_RIBBON_SVG,
    previewSrc: toSvgDataUrl(KIRTANKAR_RIBBON_SVG),
  },
  {
    id: 'saptah_scroll_banner',
    name: 'सुवर्ण स्क्रोल बॅनर',
    svg: SCROLL_BANNER_SVG,
    previewSrc: toSvgDataUrl(SCROLL_BANNER_SVG),
  },
]

/**
 * Inserts an authentic Saptah photo frame on the active page:
 * - If a photo or linked frame is selected, swaps/adds the frame cleanly around it.
 * - Otherwise inserts a ready linked photo placeholder + decorative frame pair at center.
 */
export async function insertSaptahPhotoFrame(editor: EditorEngine, frame: SaptahPhotoFrame): Promise<void> {
  const pageId = editor.state.activePageId
  if (!pageId) return
  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const active = canvas.getActiveObject()

  if (active) {
    const id = asDory(active).id ?? ''
    const isPhoto = id.endsWith('_img') || active instanceof FabricImage
    const isFrame = id.endsWith('_frame') || id.endsWith('_halo')
    if (isPhoto || isFrame) {
      const base = id.replace(/_(img|frame|halo)$/, '') || `saptah_${Date.now()}`
      const objs = canvas.getObjects()
      const imgObj = objs.find((o) => asDory(o).id === `${base}_img`) ?? (active instanceof FabricImage ? active : null)
      const oldFrame = objs.find((o) => {
        const oid = asDory(o).id ?? ''
        return oid === `${base}_frame` || oid === `${base}_halo`
      })

      if (imgObj) {
        const cx = oldFrame ? oldFrame.left ?? 300 : imgObj.left ?? 300
        const cy = oldFrame ? oldFrame.top ?? 300 : imgObj.top ?? 300
        const refSize = Math.max(
          oldFrame ? Math.max(oldFrame.getScaledWidth(), oldFrame.getScaledHeight()) : 0,
          Math.max(imgObj.getScaledWidth(), imgObj.getScaledHeight()) / (frame.innerRatio || 0.68),
          220,
        )
        const deco = await FabricImage.fromURL(frame.src, { crossOrigin: 'anonymous' })
        const scale = refSize / (deco.width || 512)
        deco.set({
          originX: 'center',
          originY: 'center',
          left: cx,
          top: cy,
          scaleX: scale,
          scaleY: scale,
        })
        asDory(deco).id = `${base}_frame`
        asDory(deco).name = frame.name
        asDory(deco).docSrc = frame.src

        if (oldFrame) canvas.remove(oldFrame)
        const imgIdx = canvas.getObjects().indexOf(imgObj)
        if (imgIdx >= 0) {
          canvas.insertAt(imgIdx + 1, deco)
        } else {
          canvas.add(deco)
        }
        canvas.setActiveObject(deco)
        canvas.requestRenderAll()
        editor.commit(pageId, { label: `${frame.name} लावली` })
        return
      }
    }
  }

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

  const outerSize = Math.round(Math.min(page.width, page.height) * 0.34)
  const innerSize = outerSize * frame.innerRatio
  const imgObj = await FabricImage.fromURL(blankUrl, { crossOrigin: 'anonymous' })
  imgObj.set({
    originX: 'center',
    originY: 'center',
    left: cx,
    top: cy,
    scaleX: innerSize / 512,
    scaleY: innerSize / 512,
  })
  asDory(imgObj).id = `${uid}_img`
  asDory(imgObj).name = `${frame.name} फोटो`
  asDory(imgObj).docSrc = blankUrl
  asDory(imgObj).slot = {
    cx,
    cy,
    width: innerSize,
    height: innerSize,
    angle: 0,
    mask: frame.mask,
    src: blankUrl,
  }
  applySlotClip(imgObj)

  const deco = await FabricImage.fromURL(frame.src, { crossOrigin: 'anonymous' })
  const scale = outerSize / (deco.width || 512)
  deco.set({
    originX: 'center',
    originY: 'center',
    left: cx,
    top: cy,
    scaleX: scale,
    scaleY: scale,
  })
  asDory(deco).id = `${uid}_frame`
  asDory(deco).name = frame.name
  asDory(deco).docSrc = frame.src

  canvas.add(imgObj)
  canvas.add(deco)
  canvas.setActiveObject(deco)
  canvas.requestRenderAll()
  editor.commit(pageId, { label: `${frame.name} जोडली` })
}
