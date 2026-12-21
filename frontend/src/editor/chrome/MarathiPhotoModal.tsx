import { useEffect, useRef, useState } from 'react'
import { Focus, Sparkles, Upload, X } from 'lucide-react'
import {
  SAPTAH_PHOTO_FRAMES,
  type SaptahFrameHole,
  type SaptahPhotoFrame,
} from '../drawers/saptahFrames'
import styles from './MarathiPhotoModal.module.css'

export type MarathiFrameItem = SaptahPhotoFrame

export interface MarathiPhotoModalResult {
  photoDataUrl: string
  selectedFrame: MarathiFrameItem | null
}

interface Props {
  initialPhotoSrc: string
  initialFrameId?: string | null
  onClose: () => void
  onApply: (result: MarathiPhotoModalResult) => void
}

const DEFAULT_PLAIN_HOLE: SaptahFrameHole = {
  cx: 0.5,
  cy: 0.5,
  w: 0.88,
  h: 0.88,
  mask: 'circle',
}

function traceHoleClip(ctx: CanvasRenderingContext2D, hole: SaptahFrameHole, size: number) {
  const cx = hole.cx * size
  const cy = hole.cy * size
  const w = hole.w * size
  const h = hole.h * size
  const x = cx - w / 2
  const y = cy - h / 2

  ctx.beginPath()
  if (hole.mask === 'circle') {
    ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2)
  } else if (hole.mask === 'rounded') {
    const r = Math.min(w, h) * (hole.radius ?? 0.08)
    ctx.roundRect(x, y, w, h, r)
  } else if (hole.mask === 'octagon') {
    const k = 0.293
    ctx.moveTo(x + w * k, y)
    ctx.lineTo(x + w * (1 - k), y)
    ctx.lineTo(x + w, y + h * k)
    ctx.lineTo(x + w, y + h * (1 - k))
    ctx.lineTo(x + w * (1 - k), y + h)
    ctx.lineTo(x + w * k, y + h)
    ctx.lineTo(x, y + h * (1 - k))
    ctx.lineTo(x, y + h * k)
    ctx.closePath()
  } else {
    // Cusped Maratha temple arch matching ARCH_MASK_PATH
    ctx.moveTo(x, y + h)
    ctx.lineTo(x, y + h * 0.36)
    ctx.bezierCurveTo(x, y + h * 0.18, x + w * 0.14, y + h * 0.14, x + w * 0.24, y + h * 0.1)
    ctx.bezierCurveTo(x + w * 0.35, y + h * 0.06, x + w * 0.43, y + h * 0.04, x + w * 0.5, y)
    ctx.bezierCurveTo(x + w * 0.57, y + h * 0.04, x + w * 0.65, y + h * 0.06, x + w * 0.76, y + h * 0.1)
    ctx.bezierCurveTo(x + w * 0.86, y + h * 0.14, x + w, y + h * 0.18, x + w, y + h * 0.36)
    ctx.lineTo(x + w, y + h)
    ctx.closePath()
  }
}

/**
 * Interactive Photo-in-Frame Crop / Drag / Zoom Studio Modal
 * - Preview shows exact hole geometry + frame overlay.
 * - Export outputs the exact unclipped hole region (no double-clipping or photo shrinkage!).
 */
export function MarathiPhotoModal({ initialPhotoSrc, initialFrameId = null, onClose, onApply }: Props) {
  const frames = SAPTAH_PHOTO_FRAMES
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(initialFrameId)
  const [photoSrc, setPhotoSrc] = useState<string>(initialPhotoSrc)
  const [zoom, setZoom] = useState<number>(1.08)
  const [brightness, setBrightness] = useState<number>(104)
  const [studioGlow, setStudioGlow] = useState<boolean>(false)
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const photoImgRef = useRef<HTMLImageElement | null>(null)
  const frameImgRef = useRef<HTMLImageElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })
  const [imgTick, setImgTick] = useState(0)

  const activeFrame = frames.find((f) => f.id === selectedFrameId) ?? null
  const activeHole = activeFrame ? activeFrame.hole : DEFAULT_PLAIN_HOLE

  useEffect(() => {
    if (!photoSrc) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      photoImgRef.current = img
      setImgTick((t) => t + 1)
    }
    img.src = photoSrc
  }, [photoSrc])

  useEffect(() => {
    if (!activeFrame) {
      frameImgRef.current = null
      setImgTick((t) => t + 1)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      frameImgRef.current = img
      setImgTick((t) => t + 1)
    }
    img.src = activeFrame.src
  }, [activeFrame])

  const drawPhotoInBox = (
    ctx: CanvasRenderingContext2D,
    boxX: number,
    boxY: number,
    boxW: number,
    boxH: number,
    stageScale: number,
  ) => {
    const cx = boxX + boxW / 2
    const cy = boxY + boxH / 2
    const maxR = Math.max(boxW, boxH) / 2

    if (studioGlow) {
      const grad = ctx.createRadialGradient(cx, cy - boxH * 0.08, maxR * 0.1, cx, cy, maxR * 1.15)
      grad.addColorStop(0, '#ffe484')
      grad.addColorStop(0.55, '#d97706')
      grad.addColorStop(1, '#5c0b16')
      ctx.fillStyle = grad
      ctx.fillRect(boxX, boxY, boxW, boxH)
    } else {
      ctx.fillStyle = '#2b0912'
      ctx.fillRect(boxX, boxY, boxW, boxH)
    }

    const pImg = photoImgRef.current
    if (pImg && pImg.naturalWidth > 0) {
      const coverScale = Math.max(boxW / pImg.naturalWidth, boxH / pImg.naturalHeight) * zoom
      const dw = pImg.naturalWidth * coverScale
      const dh = pImg.naturalHeight * coverScale
      const dx = cx - dw / 2 + offset.x * stageScale
      const dy = cy - dh / 2 + offset.y * stageScale
      ctx.filter = `brightness(${brightness}%) contrast(${studioGlow ? 108 : 102}%)`
      ctx.drawImage(pImg, dx, dy, dw, dh)
      ctx.filter = 'none'
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const size = 480
    ctx.clearRect(0, 0, size, size)

    const holeW = activeHole.w * size
    const holeH = activeHole.h * size
    const holeX = activeHole.cx * size - holeW / 2
    const holeY = activeHole.cy * size - holeH / 2

    ctx.save()
    traceHoleClip(ctx, activeHole, size)
    ctx.clip()
    drawPhotoInBox(ctx, holeX, holeY, holeW, holeH, size / 240)
    ctx.restore()

    const fImg = frameImgRef.current
    if (activeFrame && fImg && fImg.naturalWidth > 0) {
      ctx.drawImage(fImg, 0, 0, size, size)
    } else if (!activeFrame) {
      ctx.beginPath()
      ctx.ellipse(size / 2, size / 2, holeW / 2, holeH / 2, 0, 0, Math.PI * 2)
      ctx.lineWidth = 6
      ctx.strokeStyle = '#d9a434'
      ctx.stroke()
    }
  }, [zoom, brightness, studioGlow, offset, activeFrame, activeHole, imgTick])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setOffset({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy })
  }

  const handlePointerUp = () => {
    dragRef.current.active = false
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoSrc(reader.result)
        setZoom(1.1)
        setOffset({ x: 0, y: 8 })
      }
    }
    reader.readAsDataURL(file)
  }

  const handleAutoFaceCenter = () => {
    setZoom(1.15)
    setOffset({ x: 0, y: 12 })
  }

  const handleApply = () => {
    // Export ONLY the exact hole region at high resolution (unclipped, so Fabric SlotClip clips cleanly once!)
    const outW = Math.round(560 * (activeHole.w / Math.max(activeHole.w, activeHole.h)))
    const outH = Math.round(560 * (activeHole.h / Math.max(activeHole.w, activeHole.h)))
    const outCanvas = document.createElement('canvas')
    outCanvas.width = Math.max(320, outW)
    outCanvas.height = Math.max(320, outH)
    const ctx = outCanvas.getContext('2d')
    if (!ctx) return

    const previewHoleW = activeHole.w * 240
    const stageScale = outCanvas.width / Math.max(1, previewHoleW)
    drawPhotoInBox(ctx, 0, 0, outCanvas.width, outCanvas.height, stageScale)

    const photoDataUrl = outCanvas.toDataURL('image/png')
    onApply({ photoDataUrl, selectedFrame: activeFrame })
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>फोटो व फ्रेम अ‍ॅडजस्ट करा</h2>
          <button type="button" className={styles.closeBtn} aria-label="बंद करा" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.previewWrap}>
          <div
            className={styles.stage}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <canvas ref={canvasRef} width={480} height={480} className={styles.previewCanvas} />
          </div>
          <span className={styles.dragHint}>फोटोवर बोट किंवा माऊस ठेवून वर-खाली / इकडे-तिकडे सरकवा</span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        <div className={styles.quickRow}>
          <button type="button" className={styles.quickBtn} onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} aria-hidden="true" />
            <span>नवीन फोटो घ्या</span>
          </button>
          <button type="button" className={styles.quickBtn} onClick={handleAutoFaceCenter}>
            <Focus size={15} aria-hidden="true" />
            <span>चेहरा मध्यभागी</span>
          </button>
          <button
            type="button"
            className={`${styles.quickBtn} ${studioGlow ? styles.quickBtnActive : ''}`}
            onClick={() => setStudioGlow((v) => !v)}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>स्टुडिओ लूक</span>
          </button>
        </div>

        <div className={styles.sliders}>
          <label className={styles.sliderRow}>
            <span className={styles.sliderLabel}>झूम / क्रॉप</span>
            <input
              type="range"
              min={0.8}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className={styles.slider}
            />
          </label>
          <label className={styles.sliderRow}>
            <span className={styles.sliderLabel}>उजळपणा</span>
            <input
              type="range"
              min={75}
              max={150}
              step={1}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className={styles.slider}
            />
          </label>
        </div>

        <p className={styles.sectionTitle}>अस्सल सप्ताह फ्रेम निवडा ({frames.length}):</p>
        <div className={styles.frameGrid}>
          <button
            type="button"
            className={`${styles.frameCard} ${selectedFrameId === null ? styles.frameCardActive : ''}`}
            onClick={() => setSelectedFrameId(null)}
          >
            <span className={styles.plainRing} />
            <span>साधी गोल</span>
          </button>
          {frames.map((fr) => (
            <button
              key={fr.id}
              type="button"
              className={`${styles.frameCard} ${selectedFrameId === fr.id ? styles.frameCardActive : ''}`}
              onClick={() => setSelectedFrameId(fr.id)}
            >
              <img src={fr.src} alt={fr.name} className={styles.frameThumb} />
              <span>{fr.name.replace(' फ्रेम', '')}</span>
            </button>
          ))}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            रद्द करा
          </button>
          <button type="button" className={styles.applyBtn} onClick={handleApply}>
            पोस्टरवर लागू करा ✓
          </button>
        </div>
      </div>
    </div>
  )
}
