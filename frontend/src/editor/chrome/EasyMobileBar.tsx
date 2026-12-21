import { useEffect, useState } from 'react'
import { FabricImage, FabricObject } from 'fabric'
import {
  Check,
  Crop,
  Download,
  Frame,
  HelpCircle,
  Image as ImageIcon,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react'
import type { SlotSpec } from '@/types/document'
import { useEditor, useEditorState, useSelection } from '../context'
import { asDory } from '../engine/objects/dory'
import { applySlotClip } from '../engine/objects/masks'
import { useOpenTool } from './ChromeContext'
import {
  loadMarathiFrames,
  MarathiPhotoModal,
  type MarathiFrameItem,
  type MarathiPhotoModalResult,
} from './MarathiPhotoModal'
import styles from './EasyMobileBar.module.css'

interface LinkedSnapshot {
  frame: FabricObject
  img: FabricObject
  fLeft: number
  fTop: number
  fScaleX: number
  fScaleY: number
  iLeft: number
  iTop: number
  iScaleX: number
  iScaleY: number
  slot: SlotSpec | null
  dirty: boolean
}

interface PhotoModalTarget {
  imgId: string
  frameId: string | null
  baseId: string
  initialSrc: string
  initialFrameId: string | null
}

/**
 * Phase 1 Marathi Patrika Studio Assistant:
 * - Double-click / double-tap any photo or frame -> interactive Crop / Drag / Zoom / Studio Glow + Marathi Frames modal
 * - Dedicated Transparent Marathi Frames Gallery (1-click insert or swap)
 * - Smart Linked Frame <-> Image movement & scaling (Desktop + Mobile)
 * - Mobile touch-scroll & pinch-zoom lock + 1-tap Undo, Resize, Delete
 */
export function EasyMobileBar() {
  const editor = useEditor()
  const sel = useSelection()
  const { toggle } = useOpenTool()
  const activePageId = useEditorState((s) => s.activePageId)
  const pageObjects = useEditorState((s) => s.doc.pages.find((p) => p.id === s.activePageId)?.objects ?? [])

  const [showGuidePill, setShowGuidePill] = useState(true)
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [showFramesModal, setShowFramesModal] = useState(false)
  const [framesList, setFramesList] = useState<MarathiFrameItem[]>([])
  const [photoModal, setPhotoModal] = useState<PhotoModalTarget | null>(null)

  const selectedObj = sel.objects[0]
  const selectedId = typeof selectedObj?.id === 'string' ? selectedObj.id : ''
  const isImageSelected = sel.kinds.length === 1 && sel.kinds[0] === 'image'
  const isTextSelected = sel.kinds.length === 1 && sel.kinds[0] === 'text'
  const isFrameSelected = selectedId.endsWith('_frame') || selectedId.endsWith('_halo')

  useEffect(() => {
    void loadMarathiFrames().then(setFramesList)
  }, [])

  const openPhotoModalForObject = (target: FabricObject, allObjects: FabricObject[]) => {
    const id = asDory(target).id ?? ''
    let imgObj: FabricImage | null = null
    let frameObj: FabricObject | null = null
    let baseId = ''

    if (id.endsWith('_img') && target instanceof FabricImage) {
      imgObj = target
      baseId = id.slice(0, -4)
      frameObj =
        allObjects.find((o) => {
          const oid = asDory(o).id ?? ''
          return oid === `${baseId}_frame` || oid === `${baseId}_halo`
        }) ?? null
    } else if (id.endsWith('_frame') || id.endsWith('_halo')) {
      frameObj = target
      baseId = id.replace(/_(frame|halo)$/, '')
      const foundImg = allObjects.find((o) => asDory(o).id === `${baseId}_img`)
      if (foundImg instanceof FabricImage) imgObj = foundImg
    } else if (target instanceof FabricImage) {
      imgObj = target
      baseId = id || `photo_${Date.now()}`
    }

    if (!imgObj) return
    const currentSrc = asDory(imgObj).docSrc || imgObj.getSrc() || ''
    setPhotoModal({
      imgId: asDory(imgObj).id ?? '',
      frameId: frameObj ? (asDory(frameObj).id ?? null) : null,
      baseId,
      initialSrc: currentSrc,
      initialFrameId: null,
    })
  }

  useEffect(() => {
    if (!activePageId) return
    let cancelled = false
    const cleanups: Array<() => void> = []

    void editor.whenView(activePageId).then((view) => {
      if (cancelled) return
      const canvas = view.canvas
      ;(FabricObject.ownDefaults as Record<string, unknown>).touchCornerSize = 44
      ;(FabricObject.prototype as unknown as { touchCornerSize?: number }).touchCornerSize = 44

      const syncTouchLock = () => {
        const hasSelection = Boolean(canvas.getActiveObject())
        canvas.allowTouchScrolling = !hasSelection
        if (canvas.upperCanvasEl) {
          canvas.upperCanvasEl.style.touchAction = hasSelection ? 'none' : ''
        }
      }
      syncTouchLock()

      const upperEl = canvas.upperCanvasEl
      const activePointers = new Set<number>()
      const onPointerDown = (e: PointerEvent) => {
        activePointers.add(e.pointerId)
        if (activePointers.size >= 2 && canvas.getActiveObject()) {
          e.stopPropagation()
        }
      }
      const onPointerEnd = (e: PointerEvent) => {
        activePointers.delete(e.pointerId)
      }
      if (upperEl) {
        upperEl.addEventListener('pointerdown', onPointerDown)
        upperEl.addEventListener('pointerup', onPointerEnd)
        upperEl.addEventListener('pointercancel', onPointerEnd)
        cleanups.push(() => {
          upperEl.removeEventListener('pointerdown', onPointerDown)
          upperEl.removeEventListener('pointerup', onPointerEnd)
          upperEl.removeEventListener('pointercancel', onPointerEnd)
        })
      }

      // Smart Linked Frame <-> Image transform sync
      let snap: LinkedSnapshot | null = null

      const captureLink = (target?: FabricObject | null) => {
        snap = null
        if (!target) return
        const id = asDory(target).id ?? ''
        if (!id.endsWith('_frame') && !id.endsWith('_halo')) return
        const base = id.replace(/_(frame|halo)$/, '')
        const img = canvas.getObjects().find((o) => asDory(o).id === `${base}_img`)
        if (!img) return
        const curSlot = asDory(img).slot
        snap = {
          frame: target,
          img,
          fLeft: target.left ?? 0,
          fTop: target.top ?? 0,
          fScaleX: target.scaleX || 1,
          fScaleY: target.scaleY || 1,
          iLeft: img.left ?? 0,
          iTop: img.top ?? 0,
          iScaleX: img.scaleX || 1,
          iScaleY: img.scaleY || 1,
          slot: curSlot ? { ...curSlot } : null,
          dirty: false,
        }
      }

      const applyLink = (target?: FabricObject | null) => {
        if (!snap || !target || target !== snap.frame) return
        const dx = (target.left ?? 0) - snap.fLeft
        const dy = (target.top ?? 0) - snap.fTop
        const rx = (target.scaleX || 1) / (snap.fScaleX || 1)
        const ry = (target.scaleY || 1) / (snap.fScaleY || 1)

        const { img } = snap
        img.set({
          left: snap.iLeft + dx,
          top: snap.iTop + dy,
          scaleX: snap.iScaleX * rx,
          scaleY: snap.iScaleY * ry,
        })
        if (snap.slot) {
          asDory(img).slot = {
            ...snap.slot,
            cx: snap.slot.cx + dx,
            cy: snap.slot.cy + dy,
            width: snap.slot.width * rx,
            height: snap.slot.height * ry,
          }
          applySlotClip(img)
        }
        img.setCoords()
        snap.dirty = true
        canvas.requestRenderAll()
      }

      const offs: Array<() => void> = [
        canvas.on('selection:created', syncTouchLock),
        canvas.on('selection:updated', syncTouchLock),
        canvas.on('selection:cleared', syncTouchLock),
        canvas.on('mouse:dblclick', (opt) => {
          const target = opt.target
          if (!target) return
          const id = asDory(target).id ?? ''
          if (target instanceof FabricImage || id.endsWith('_frame') || id.endsWith('_halo')) {
            openPhotoModalForObject(target, canvas.getObjects())
          }
        }),
        canvas.on('before:transform', (opt) => {
          captureLink(opt.transform?.target)
        }),
        canvas.on('object:moving', (opt) => {
          applyLink(opt.target)
        }),
        canvas.on('object:scaling', (opt) => {
          applyLink(opt.target)
        }),
        canvas.on('mouse:up', () => {
          if (snap?.dirty) {
            snap = null
            editor.commit(activePageId, { label: 'फ्रेम आणि फोटो हलवले' })
          } else {
            snap = null
          }
        }),
      ]
      cleanups.push(...offs)
    })

    return () => {
      cancelled = true
      for (const fn of cleanups) fn()
    }
  }, [editor, activePageId])

  const pairedId = (() => {
    if (!selectedId) return null
    if (selectedId.endsWith('_img')) {
      const base = selectedId.slice(0, -4)
      const frame = pageObjects.find((o) => o.id === `${base}_frame` || o.id === `${base}_halo`)
      return frame?.id ?? null
    }
    if (selectedId.endsWith('_frame') || selectedId.endsWith('_halo')) {
      const base = selectedId.replace(/_(frame|halo)$/, '')
      const img = pageObjects.find((o) => o.id === `${base}_img`)
      return img?.id ?? null
    }
    return null
  })()

  const liveHint = (() => {
    if (sel.objects.length === 0) return '👆 फोटो किंवा नावावर २ वेळा टच करून बदला'
    if (isTextSelected) return '✏️ नाव बदलण्यासाठी मजकुरावर २ वेळा टच करा'
    if (isImageSelected || isFrameSelected) return '📷 क्रॉप/फोटो बदलण्यासाठी २ वेळा टच करा किंवा "क्रॉप" दाबा'
    return '✋ बोटाने सरकवा किंवा लहान/मोठे करा'
  })()

  const handleOpenPhotoModal = () => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      const active = view.canvas.getActiveObject()
      if (active) openPhotoModalForObject(active, view.canvas.getObjects())
    })
  }

  const handleApplyPhotoModal = async ({ photoDataUrl, selectedFrame }: MarathiPhotoModalResult) => {
    if (!photoModal || !activePageId) return
    const view = await editor.whenView(activePageId)
    const canvas = view.canvas
    const objects = canvas.getObjects()
    const imgObj = objects.find((o) => asDory(o).id === photoModal.imgId)

    if (imgObj instanceof FabricImage) {
      const curSlot = asDory(imgObj).slot
      const targetW = curSlot ? curSlot.width : (imgObj.width || 120) * (imgObj.scaleX || 1)
      const targetH = curSlot ? curSlot.height : (imgObj.height || 120) * (imgObj.scaleY || 1)
      const cx = curSlot ? curSlot.cx : imgObj.getCenterPoint().x
      const cy = curSlot ? curSlot.cy : imgObj.getCenterPoint().y

      await imgObj.setSrc(photoDataUrl, { crossOrigin: 'anonymous' })
      imgObj.set({
        originX: 'center',
        originY: 'center',
        left: cx,
        top: cy,
        scaleX: targetW / (imgObj.width || 512),
        scaleY: targetH / (imgObj.height || 512),
      })
      asDory(imgObj).docSrc = photoDataUrl
      if (curSlot) {
        asDory(imgObj).slot = { ...curSlot, src: photoDataUrl }
        applySlotClip(imgObj)
      }
      imgObj.setCoords()

      // If user picked one of our transparent Marathi decorative frames, place/swap it right on top!
      if (selectedFrame) {
        const oldFrame = photoModal.frameId
          ? canvas.getObjects().find((o) => asDory(o).id === photoModal.frameId)
          : null
        const deco = await FabricImage.fromURL(selectedFrame.src, { crossOrigin: 'anonymous' })
        const desiredOuter = Math.max(targetW, targetH) / (selectedFrame.innerRatio || 0.58)
        const scale = desiredOuter / (deco.width || 280)
        deco.set({
          originX: 'center',
          originY: 'center',
          left: cx,
          top: cy,
          scaleX: scale,
          scaleY: scale,
        })
        asDory(deco).id = `${photoModal.baseId}_frame`
        asDory(deco).name = selectedFrame.name
        asDory(deco).docSrc = selectedFrame.src

        if (oldFrame) {
          canvas.remove(oldFrame)
        }
        canvas.add(deco)
        deco.setCoords()
        canvas.setActiveObject(deco)
      }

      canvas.requestRenderAll()
      editor.commit(activePageId, { label: 'फोटो व मराठी फ्रेम अपडेट केली' })
    }
    setPhotoModal(null)
  }

  const handleInsertMarathiFrame = async (frame: MarathiFrameItem) => {
    if (!activePageId) return
    const view = await editor.whenView(activePageId)
    const canvas = view.canvas
    const pageW = canvas.getWidth() / (canvas.getZoom() || 1)
    const pageH = canvas.getHeight() / (canvas.getZoom() || 1)
    const cx = pageW / 2
    const cy = pageH / 2
    const uid = `mframe_${Date.now()}`

    // Create blank placeholder portrait + ornate frame pair
    const blankCanvas = document.createElement('canvas')
    blankCanvas.width = 512
    blankCanvas.height = 512
    const bctx = blankCanvas.getContext('2d')
    if (bctx) {
      const grad = bctx.createRadialGradient(256, 220, 30, 256, 256, 256)
      grad.addColorStop(0, '#5a1426')
      grad.addColorStop(1, '#22060d')
      bctx.fillStyle = grad
      bctx.fillRect(0, 0, 512, 512)
      bctx.fillStyle = '#ffe484'
      bctx.font = 'bold 38px Mukta, sans-serif'
      bctx.textAlign = 'center'
      bctx.fillText('फोटो टाकण्यासाठी', 256, 240)
      bctx.fillText('२ वेळा टच करा', 256, 292)
    }
    const blankUrl = blankCanvas.toDataURL('image/png')

    const outerSize = 280
    const innerSize = outerSize * (frame.innerRatio || 0.58)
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
    const scale = outerSize / (deco.width || 280)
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
    editor.commit(activePageId, { label: `${frame.name} जोडली` })
    setShowFramesModal(false)
  }

  const handleScaleSelected = (factor: number) => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      const target = view.canvas.getActiveObject()
      if (!target) return
      target.set({
        scaleX: (target.scaleX || 1) * factor,
        scaleY: (target.scaleY || 1) * factor,
      })
      target.setCoords()

      const id = asDory(target).id ?? ''
      if (id.endsWith('_frame') || id.endsWith('_halo')) {
        const base = id.replace(/_(frame|halo)$/, '')
        const img = view.canvas.getObjects().find((o) => asDory(o).id === `${base}_img`)
        if (img) {
          img.set({
            scaleX: (img.scaleX || 1) * factor,
            scaleY: (img.scaleY || 1) * factor,
          })
          const curSlot = asDory(img).slot
          if (curSlot) {
            asDory(img).slot = {
              ...curSlot,
              width: curSlot.width * factor,
              height: curSlot.height * factor,
            }
            applySlotClip(img)
          }
          img.setCoords()
        }
      }
      view.canvas.requestRenderAll()
      editor.commit(activePageId, { label: factor > 1 ? 'आकार मोठा केला' : 'आकार लहान केला' })
    })
  }

  const handleDeleteSelected = () => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      const items = view.canvas.getActiveObjects()
      if (items.length === 0) return
      for (const obj of items) {
        view.canvas.remove(obj)
      }
      view.clearSelection()
      view.canvas.requestRenderAll()
      editor.commit(activePageId, { label: 'काढून टाकले' })
    })
  }

  const handleDoneSelection = () => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      view.clearSelection()
    })
  }

  const handleUndoAction = () => {
    void editor.undo()
  }

  const handlePhotoAction = () => {
    if (isImageSelected || isFrameSelected) {
      handleOpenPhotoModal()
    } else {
      toggle('image')
    }
  }

  const handleToggleFrameImage = () => {
    if (pairedId) {
      editor.arrange.selectLayer(pairedId, false)
    } else {
      setShowFramesModal(true)
    }
  }

  const handleTextAction = () => {
    toggle('text')
  }

  const handleDownloadAction = () => {
    editor.openDialog('download')
  }

  return (
    <>
      {/* Smart Live Marathi Guide Pill + 1-Tap मराठी फ्रेम्स (Desktop & Mobile) */}
      {showGuidePill ? (
        <div className={styles.guidePill} role="status" aria-live="polite">
          <span className={styles.guideText}>{liveHint}</span>
          {(isImageSelected || isFrameSelected) && (
            <button type="button" className={styles.guideFramesBtn} onClick={handleOpenPhotoModal}>
              <Crop size={13} aria-hidden="true" />
              <span>क्रॉप / फोटो</span>
            </button>
          )}
          <button type="button" className={styles.guideFramesBtn} onClick={() => setShowFramesModal(true)}>
            <Frame size={13} aria-hidden="true" />
            <span>मराठी फ्रेम्स</span>
          </button>
          <button type="button" className={styles.guideHelpBtn} onClick={() => setShowHelpModal(true)}>
            <HelpCircle size={13} aria-hidden="true" />
            <span>मदत</span>
          </button>
          <button
            type="button"
            className={styles.guideCloseBtn}
            aria-label="सूचना बंद करा"
            onClick={() => setShowGuidePill(false)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className={styles.fabStack}>
          <button type="button" className={styles.helpFab} onClick={() => setShowFramesModal(true)}>
            <Frame size={14} aria-hidden="true" />
            <span>मराठी फ्रेम्स</span>
          </button>
          <button type="button" className={styles.helpFab} onClick={() => setShowHelpModal(true)}>
            <HelpCircle size={14} aria-hidden="true" />
            <span>मदत</span>
          </button>
        </div>
      )}

      {/* Interactive Photo-in-Frame Studio Modal */}
      {photoModal && (
        <MarathiPhotoModal
          initialPhotoSrc={photoModal.initialSrc}
          initialFrameId={photoModal.initialFrameId}
          onClose={() => setPhotoModal(null)}
          onApply={(res) => {
            void handleApplyPhotoModal(res)
          }}
        />
      )}

      {/* Transparent Marathi Decorative Frames Gallery Modal */}
      {showFramesModal && (
        <div className={styles.helpBackdrop} onClick={() => setShowFramesModal(false)}>
          <div className={styles.helpCard} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={styles.helpHeader}>
              <h2 className={styles.helpTitle}>🖼️ पारदर्शक मराठी फ्रेम्स</h2>
              <button
                type="button"
                className={styles.guideCloseBtn}
                aria-label="बंद करा"
                onClick={() => setShowFramesModal(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className={styles.framesGalleryGrid}>
              {framesList.map((fr) => (
                <button
                  key={fr.id}
                  type="button"
                  className={styles.frameGalleryCard}
                  onClick={() => {
                    void handleInsertMarathiFrame(fr)
                  }}
                >
                  <img src={fr.src} alt={fr.name} className={styles.frameGalleryImg} />
                  <span>{fr.name}</span>
                </button>
              ))}
            </div>
            <button type="button" className={styles.helpDoneBtn} onClick={() => setShowFramesModal(false)}>
              बंद करा
            </button>
          </div>
        </div>
      )}

      {/* 4-Step Visual Marathi Quick Guide Modal */}
      {showHelpModal && (
        <div className={styles.helpBackdrop} onClick={() => setShowHelpModal(false)}>
          <div className={styles.helpCard} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={styles.helpHeader}>
              <h2 className={styles.helpTitle}>पोस्टर बनवण्याची सोपी पद्धत</h2>
              <button
                type="button"
                className={styles.guideCloseBtn}
                aria-label="बंद करा"
                onClick={() => setShowHelpModal(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <ol className={styles.helpSteps}>
              <li className={styles.helpStep}>
                <span className={styles.helpNum}>१</span>
                <div>
                  <div className={styles.helpStepTitle}>नाव किंवा तारीख बदला</div>
                  <div className={styles.helpStepDesc}>कोणत्याही नावावर २ वेळा टच करा आणि नवीन नाव टाईप करा.</div>
                </div>
              </li>
              <li className={styles.helpStep}>
                <span className={styles.helpNum}>२</span>
                <div>
                  <div className={styles.helpStepTitle}>फोटो बदला, क्रॉप व ड्रॅग करा</div>
                  <div className={styles.helpStepDesc}>कोणत्याही फोटो किंवा फ्रेमवर <b>२ वेळा टच</b> करा — नवीन फोटो घ्या, बोटाने वर-खाली सरकवा, झूम करा आणि मराठी फ्रेम निवडा.</div>
                </div>
              </li>
              <li className={styles.helpStep}>
                <span className={styles.helpNum}>३</span>
                <div>
                  <div className={styles.helpStepTitle}>लहान-मोठे करा किंवा हलवा</div>
                  <div className={styles.helpStepDesc}>फ्रेम हलवल्यावर फोटोसोबतच हलते. काही चूक झाली तर <b>“मागे जा”</b> दाबा.</div>
                </div>
              </li>
              <li className={styles.helpStep}>
                <span className={styles.helpNum}>४</span>
                <div>
                  <div className={styles.helpStepTitle}>सेव्ह व WhatsApp वर पाठवा</div>
                  <div className={styles.helpStepDesc}><b>“सेव्ह / PDF”</b> दाबा → WhatsApp साठी <b>PNG</b> किंवा प्रिंटसाठी <b>PDF</b> निवडा.</div>
                </div>
              </li>
            </ol>
            <button type="button" className={styles.helpDoneBtn} onClick={() => setShowHelpModal(false)}>
              समजले, सुरू करा ✓
            </button>
          </div>
        </div>
      )}

      {/* Mobile Floating Selection Controls */}
      {sel.objects.length > 0 && (
        <div className={styles.selBar} role="toolbar" aria-label="आकार बदला">
          {(isImageSelected || isFrameSelected) && (
            <button type="button" className={`${styles.selBtn} ${styles.selGold}`} onClick={handleOpenPhotoModal}>
              <Crop size={13} aria-hidden="true" />
              <span>क्रॉप</span>
            </button>
          )}
          <button type="button" className={styles.selBtn} onClick={() => handleScaleSelected(0.9)}>
            <Minus size={14} aria-hidden="true" />
            <span>लहान</span>
          </button>
          <button type="button" className={styles.selBtn} onClick={() => handleScaleSelected(1.1)}>
            <Plus size={14} aria-hidden="true" />
            <span>मोठे</span>
          </button>
          <button type="button" className={`${styles.selBtn} ${styles.selDanger}`} onClick={handleDeleteSelected}>
            <Trash2 size={14} aria-hidden="true" />
            <span>काढा</span>
          </button>
          <button type="button" className={`${styles.selBtn} ${styles.selDone}`} onClick={handleDoneSelection}>
            <Check size={14} aria-hidden="true" />
            <span>झाले</span>
          </button>
        </div>
      )}

      {/* Easy Mobile Bottom Bar */}
      <nav className={styles.bar} aria-label="सोपे मोबाईल टूल्स">
        <button type="button" className={styles.btn} onClick={handlePhotoAction}>
          <ImageIcon size={20} aria-hidden="true" />
          <span>{isImageSelected || isFrameSelected ? 'फोटो/क्रॉप' : 'फोटो'}</span>
        </button>

        <button
          type="button"
          className={`${styles.btn} ${pairedId ? styles.highlight : ''}`}
          onClick={handleToggleFrameImage}
        >
          <RefreshCw size={20} aria-hidden="true" />
          <span>
            {pairedId
              ? selectedId.endsWith('_img')
                ? 'फ्रेम निवडा'
                : 'फोटो निवडा'
              : 'मराठी फ्रेम्स'}
          </span>
        </button>

        <button type="button" className={styles.btn} onClick={handleTextAction}>
          <Type size={20} aria-hidden="true" />
          <span>मजकूर</span>
        </button>

        <button type="button" className={styles.btn} onClick={handleUndoAction}>
          <Undo2 size={20} aria-hidden="true" />
          <span>मागे जा</span>
        </button>

        <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={handleDownloadAction}>
          <Download size={20} aria-hidden="true" />
          <span>सेव्ह / PDF</span>
        </button>
      </nav>
    </>
  )
}
