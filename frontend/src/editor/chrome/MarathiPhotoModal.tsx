import { useEffect, useRef, useState } from 'react'
import { Focus, Sparkles, Upload, X } from 'lucide-react'
import { resolveBaseUrl } from '@/lib/api/offline'
import styles from './MarathiPhotoModal.module.css'

export interface MarathiFrameItem {
  id: string
  name: string
  mask: 'circle' | 'rounded'
  innerRatio: number
  src: string
}

let framesPromise: Promise<MarathiFrameItem[]> | null = null

export function loadMarathiFrames(): Promise<MarathiFrameItem[]> {
  framesPromise ??= Promise.all(
    [0, 1, 2, 3].map((i) =>
      fetch(resolveBaseUrl(`offline-data/marathi-frame-${i}.json`))
        .then((r) => (r.ok ? (r.json() as Promise<MarathiFrameItem>) : null))
        .catch(() => null),
    ),
  ).then((list) => list.filter((x): x is MarathiFrameItem => Boolean(x)))
  return framesPromise
}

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

/**
 * Interactive Marathi Photo-in-Frame Studio Modal:
 * - Upload custom photo from gallery
 * - Drag photo left/right/up/down inside the frame
 * - Zoom & Brightness sliders + 1-tap Face-Center + Studio Golden Glow
 * - Live preview with transparent Marathi decorative frames
 */
export function MarathiPhotoModal({ initialPhotoSrc, initialFrameId = null, onClose, onApply }: Props) {
  const [frames, setFrames] = useState<MarathiFrameItem[]>([])
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(initialFrameId)
  const [photoSrc, setPhotoSrc] = useState<string>(initialPhotoSrc)
  const [zoom, setZoom] = useState<number>(1.15)
  const [brightness, setBrightness] = useState<number>(105)
  const [studioGlow, setStudioGlow] = useState<boolean>(false)
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 12 })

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

  useEffect(() => {
    void loadMarathiFrames().then(setFrames)
  }, [])

  const activeFrame = frames.find((f) => f.id === selectedFrameId) ?? null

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

  const renderToCanvas = (
    ctx: CanvasRenderingContext2D,
    size: number,
    includeFrameOverlay: boolean,
  ) => {
    ctx.clearRect(0, 0, size, size)
    const cx = size / 2
    const cy = size / 2
    const ratio = includeFrameOverlay && activeFrame ? activeFrame.innerRatio : 0.94
    const clipR = (size * ratio) / 2

    ctx.save()
    ctx.beginPath()
    if (activeFrame?.mask === 'rounded') {
      const w = size * 0.56
      const h = size * 0.64
      const x = (size - w) / 2
      const y = size * 0.22
      ctx.roundRect(x, y, w, h, w * 0.14)
    } else {
      ctx.arc(cx, cy, clipR, 0, Math.PI * 2)
    }
    ctx.closePath()
    ctx.clip()

    // Optional warm golden-saffron studio makeover backdrop
    if (studioGlow) {
      const grad = ctx.createRadialGradient(cx, cy * 0.85, clipR * 0.1, cx, cy, clipR * 1.1)
      grad.addColorStop(0, '#ffe484')
      grad.addColorStop(0.55, '#d97706')
      grad.addColorStop(1, '#5c0b16')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, size, size)
    } else {
      ctx.fillStyle = '#2b0912'
      ctx.fillRect(0, 0, size, size)
    }

    const pImg = photoImgRef.current
    if (pImg && pImg.naturalWidth > 0) {
      const coverScale = Math.max(size / pImg.naturalWidth, size / pImg.naturalHeight) * zoom
      const dw = pImg.naturalWidth * coverScale
      const dh = pImg.naturalHeight * coverScale
      const scaleFactor = size / 240
      const dx = cx - dw / 2 + offset.x * scaleFactor
      const dy = cy - dh / 2 + offset.y * scaleFactor
      ctx.filter = `brightness(${brightness}%) contrast(${studioGlow ? 108 : 102}%)`
      ctx.drawImage(pImg, dx, dy, dw, dh)
      ctx.filter = 'none'
    }
    ctx.restore()

    if (includeFrameOverlay) {
      const fImg = frameImgRef.current
      if (fImg && fImg.naturalWidth > 0) {
        ctx.drawImage(fImg, 0, 0, size, size)
      } else {
        ctx.beginPath()
        ctx.arc(cx, cy, clipR, 0, Math.PI * 2)
        ctx.lineWidth = Math.max(4, size * 0.025)
        ctx.strokeStyle = '#f5b942'
        ctx.stroke()
      }
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderToCanvas(ctx, 480, true)
  }, [zoom, brightness, studioGlow, offset, activeFrame, imgTick])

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
        setZoom(1.18)
        setOffset({ x: 0, y: 16 })
      }
    }
    reader.readAsDataURL(file)
  }

  const handleAutoFaceCenter = () => {
    setZoom(1.22)
    setOffset({ x: 0, y: 18 })
  }

  const handleApply = () => {
    const outCanvas = document.createElement('canvas')
    outCanvas.width = 512
    outCanvas.height = 512
    const ctx = outCanvas.getContext('2d')
    if (!ctx) return
    // Export cropped photo (without frame overlay when swapping into separate frame layer,
    // or clean circular portrait so frame layer sits crisply above it)
    renderToCanvas(ctx, 512, false)
    const photoDataUrl = outCanvas.toDataURL('image/png')
    onApply({ photoDataUrl, selectedFrame: activeFrame })
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>📷 फोटो व फ्रेम अ‍ॅडजस्ट करा</h2>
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
          <span className={styles.dragHint}>👆 फोटोवर बोट ठेवून इकडे-तिकडे / वर-खाली सरकवा</span>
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
            <Upload size={16} aria-hidden="true" />
            <span>नवीन फोटो घ्या</span>
          </button>
          <button type="button" className={styles.quickBtn} onClick={handleAutoFaceCenter}>
            <Focus size={16} aria-hidden="true" />
            <span>चेहरा मध्यभागी</span>
          </button>
          <button
            type="button"
            className={`${styles.quickBtn} ${studioGlow ? styles.quickBtnActive : ''}`}
            onClick={() => setStudioGlow((v) => !v)}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span>स्टुडिओ लूक</span>
          </button>
        </div>

        <div className={styles.sliders}>
          <label className={styles.sliderRow}>
            <span className={styles.sliderLabel}>🔍 झूम / क्रॉप</span>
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
            <span className={styles.sliderLabel}>☀️ उजळपणा</span>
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

        <p className={styles.sectionTitle}>🖼️ पारदर्शक मराठी फ्रेम निवडा:</p>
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
