import { useEffect, useState } from 'react'
import { FabricImage, FabricObject, Point } from 'fabric'
import {
  Check,
  Crop,
  Download,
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
import { coverSlotTransform } from '../engine/objects/slot'
import {
  findSaptahFrameById,
  fitImageIntoFrameHole,
  svgToPngDataUrl,
} from '../drawers/saptahFrames'
import { useOpenTool } from './ChromeContext'
import {
  MarathiPhotoModal,
  type MarathiPhotoModalResult,
} from './MarathiPhotoModal'
import styles from './EasyMobileBar.module.css'

interface LinkedSnapshot {
  leader: FabricObject
  partner: FabricObject
  partnerIsImg: boolean
  lCenter: Point
  lScaleX: number
  lScaleY: number
  lAngle: number
  /** Partner center relative to leader center in leader's unrotated frame. */
  relX: number
  relY: number
  pScaleX: number
  pScaleY: number
  pAngle: number
  /** Slot center relative to leader center in leader's unrotated frame. */
  slotRelX: number
  slotRelY: number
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

function rotateVec(x: number, y: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

/**
 * Marathi Patrika Studio Assistant:
 * - Double-click / double-tap any photo or frame -> interactive Crop / Drag / Zoom / Studio Glow + 12 Authentic Saptah Frames
 * - Bi-directional center-locked Frame <-> Image movement, scaling & rotation (zero drift on corner resize!)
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
  const [photoModal, setPhotoModal] = useState<PhotoModalTarget | null>(null)

  const selectedObj = sel.objects[0]
  const selectedId = typeof selectedObj?.id === 'string' ? selectedObj.id : ''
  const isImageSelected = sel.kinds.length === 1 && sel.kinds[0] === 'image'
  const isTextSelected = sel.kinds.length === 1 && sel.kinds[0] === 'text'
  const isFrameSelected = selectedId.endsWith('_frame') || selectedId.endsWith('_halo')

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
      // Ignore decorative badges/ribbons that aren't photos
      const elemId = asDory(target).elementId ?? ''
      if (elemId.startsWith('saptah_') && !findSaptahFrameById(elemId)) return
      imgObj = target
      baseId = id || `photo_${Date.now()}`
    }

    if (!imgObj) return
    const currentSrc = asDory(imgObj).docSrc || imgObj.getSrc() || ''
    const existingFrameElemId = frameObj ? asDory(frameObj).elementId ?? null : null
    const matchedFrameId = findSaptahFrameById(existingFrameElemId)?.id ?? null

    setPhotoModal({
      imgId: asDory(imgObj).id ?? '',
      frameId: frameObj ? (asDory(frameObj).id ?? null) : null,
      baseId,
      initialSrc: currentSrc,
      initialFrameId: matchedFrameId,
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

      // Bi-directional center-locked Frame <-> Image transform sync (Move + Scale + Rotate)
      let snap: LinkedSnapshot | null = null

      const captureLink = (target?: FabricObject | null) => {
        snap = null
        if (!target) return
        const id = asDory(target).id ?? ''
        const objs = canvas.getObjects()
        let partner: FabricObject | undefined
        let partnerIsImg = false

        if (id.endsWith('_frame') || id.endsWith('_halo')) {
          const base = id.replace(/_(frame|halo)$/, '')
          partner = objs.find((o) => asDory(o).id === `${base}_img`)
          partnerIsImg = true
        } else if (id.endsWith('_img')) {
          const base = id.slice(0, -4)
          partner = objs.find((o) => {
            const oid = asDory(o).id ?? ''
            return oid === `${base}_frame` || oid === `${base}_halo`
          })
          partnerIsImg = false
        }

        if (!partner) return
        const lCenter = target.getCenterPoint()
        const pCenter = partner.getCenterPoint()
        const lAngle = target.angle || 0
        const rel = rotateVec(pCenter.x - lCenter.x, pCenter.y - lCenter.y, -lAngle)

        const imgObj = partnerIsImg ? partner : target
        const curSlot = asDory(imgObj).slot
        const slotRel = curSlot
          ? rotateVec(curSlot.cx - lCenter.x, curSlot.cy - lCenter.y, -lAngle)
          : { x: 0, y: 0 }

        snap = {
          leader: target,
          partner,
          partnerIsImg,
          lCenter,
          lScaleX: target.scaleX || 1,
          lScaleY: target.scaleY || 1,
          lAngle,
          relX: rel.x,
          relY: rel.y,
          pScaleX: partner.scaleX || 1,
          pScaleY: partner.scaleY || 1,
          pAngle: partner.angle || 0,
          slotRelX: slotRel.x,
          slotRelY: slotRel.y,
          slot: curSlot ? { ...curSlot } : null,
          dirty: false,
        }
      }

      const applyLink = (target?: FabricObject | null) => {
        if (!snap || !target || target !== snap.leader) return
        const curCenter = target.getCenterPoint()
        const curAngle = target.angle || 0
        const dAngle = curAngle - snap.lAngle
        const rx = (target.scaleX || 1) / (snap.lScaleX || 1)
        const ry = (target.scaleY || 1) / (snap.lScaleY || 1)

        const scaledRel = rotateVec(snap.relX * rx, snap.relY * ry, curAngle)
        const nextPCenter = new Point(curCenter.x + scaledRel.x, curCenter.y + scaledRel.y)

        const { partner } = snap
        partner.set({
          scaleX: snap.pScaleX * rx,
          scaleY: snap.pScaleY * ry,
          angle: snap.pAngle + dAngle,
        })
        partner.setPositionByOrigin(nextPCenter, 'center', 'center')
        partner.setCoords()

        const imgObj = snap.partnerIsImg ? partner : target
        if (snap.slot) {
          const scaledSlotRel = rotateVec(snap.slotRelX * rx, snap.slotRelY * ry, curAngle)
          asDory(imgObj).slot = {
            ...snap.slot,
            cx: curCenter.x + scaledSlotRel.x,
            cy: curCenter.y + scaledSlotRel.y,
            width: snap.slot.width * Math.abs(rx),
            height: snap.slot.height * Math.abs(ry),
            angle: (snap.slot.angle || 0) + dAngle,
          }
          applySlotClip(imgObj)
        }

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
        canvas.on('object:rotating', (opt) => {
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
      const oldFrame = photoModal.frameId
        ? objects.find((o) => asDory(o).id === photoModal.frameId) ?? null
        : null

      const anchor = oldFrame ?? imgObj
      const center = anchor.getCenterPoint()
      const angle = anchor.angle || 0
      const curSlot = asDory(imgObj).slot

      await imgObj.setSrc(photoDataUrl, { crossOrigin: 'anonymous' })
      asDory(imgObj).docSrc = photoDataUrl

      if (selectedFrame) {
        // Normalize IDs so future drag/scale/rotate/dblclick ALWAYS stay linked
        asDory(imgObj).id = `${photoModal.baseId}_img`

        const outerSize = oldFrame
          ? Math.max(oldFrame.getScaledWidth(), oldFrame.getScaledHeight(), 180)
          : Math.max(
              (curSlot ? curSlot.width : imgObj.getScaledWidth()) / selectedFrame.hole.w,
              (curSlot ? curSlot.height : imgObj.getScaledHeight()) / selectedFrame.hole.h,
              220,
            )

        fitImageIntoFrameHole(imgObj, selectedFrame, center.x, center.y, outerSize, outerSize, angle)

        const pngUrl = await svgToPngDataUrl(selectedFrame.svg, 640, 640)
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
        asDory(deco).id = `${photoModal.baseId}_frame`
        asDory(deco).name = selectedFrame.name
        asDory(deco).elementId = selectedFrame.id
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
      } else {
        // Plain circle selected: remove old decorative frame cleanly and keep crisp circular photo
        const size = curSlot
          ? Math.max(curSlot.width, curSlot.height)
          : Math.max(imgObj.getScaledWidth(), imgObj.getScaledHeight(), 180)
        const plainSlot: SlotSpec = {
          cx: center.x,
          cy: center.y,
          width: size,
          height: size,
          angle,
          mask: 'circle',
          src: photoDataUrl,
        }
        const cover = coverSlotTransform(plainSlot, imgObj.width || 512, imgObj.height || 512)
        imgObj.set({
          originX: 'center',
          originY: 'center',
          scaleX: cover.scale,
          scaleY: cover.scale,
          angle,
        })
        imgObj.setPositionByOrigin(new Point(cover.cx, cover.cy), 'center', 'center')
        asDory(imgObj).slot = plainSlot
        applySlotClip(imgObj)
        imgObj.setCoords()

        if (oldFrame) canvas.remove(oldFrame)
        canvas.setActiveObject(imgObj)
      }

      canvas.requestRenderAll()
      editor.commit(activePageId, { label: 'फोटो व मराठी फ्रेम अपडेट केली' })
    }
    setPhotoModal(null)
  }

  const handleScaleSelected = (factor: number) => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      const canvas = view.canvas
      const target = canvas.getActiveObject()
      if (!target) return
      const center = target.getCenterPoint()
      target.set({
        scaleX: (target.scaleX || 1) * factor,
        scaleY: (target.scaleY || 1) * factor,
      })
      target.setPositionByOrigin(center, 'center', 'center')
      target.setCoords()

      const id = asDory(target).id ?? ''
      let partner: FabricObject | undefined
      let imgObj: FabricObject | undefined

      if (id.endsWith('_frame') || id.endsWith('_halo')) {
        const base = id.replace(/_(frame|halo)$/, '')
        partner = canvas.getObjects().find((o) => asDory(o).id === `${base}_img`)
        imgObj = partner
      } else if (id.endsWith('_img')) {
        const base = id.slice(0, -4)
        partner = canvas.getObjects().find((o) => {
          const oid = asDory(o).id ?? ''
          return oid === `${base}_frame` || oid === `${base}_halo`
        })
        imgObj = target
      }

      if (partner) {
        const pCenter = partner.getCenterPoint()
        const newPCenter = new Point(
          center.x + (pCenter.x - center.x) * factor,
          center.y + (pCenter.y - center.y) * factor,
        )
        partner.set({
          scaleX: (partner.scaleX || 1) * factor,
          scaleY: (partner.scaleY || 1) * factor,
        })
        partner.setPositionByOrigin(newPCenter, 'center', 'center')
        partner.setCoords()
      }

      if (imgObj) {
        const curSlot = asDory(imgObj).slot
        if (curSlot) {
          asDory(imgObj).slot = {
            ...curSlot,
            cx: center.x + (curSlot.cx - center.x) * factor,
            cy: center.y + (curSlot.cy - center.y) * factor,
            width: curSlot.width * factor,
            height: curSlot.height * factor,
          }
          applySlotClip(imgObj)
        }
      }

      canvas.requestRenderAll()
      editor.commit(activePageId, { label: factor > 1 ? 'आकार मोठा केला' : 'आकार लहान केला' })
    })
  }

  const handleDeleteSelected = () => {
    if (!activePageId) return
    void editor.whenView(activePageId).then((view) => {
      const canvas = view.canvas
      const items = canvas.getActiveObjects()
      if (items.length === 0) return
      const toRemove = new Set<FabricObject>(items)
      for (const obj of items) {
        const id = asDory(obj).id ?? ''
        if (id.endsWith('_frame') || id.endsWith('_halo')) {
          const base = id.replace(/_(frame|halo)$/, '')
          const pairedImg = canvas.getObjects().find((o) => asDory(o).id === `${base}_img`)
          if (pairedImg) toRemove.add(pairedImg)
        } else if (id.endsWith('_img')) {
          const base = id.slice(0, -4)
          const pairedFrame = canvas.getObjects().find((o) => {
            const oid = asDory(o).id ?? ''
            return oid === `${base}_frame` || oid === `${base}_halo`
          })
          if (pairedFrame) toRemove.add(pairedFrame)
        }
      }
      for (const obj of toRemove) {
        canvas.remove(obj)
      }
      view.clearSelection()
      canvas.requestRenderAll()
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
      toggle('shapes')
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
      {/* Smart Live Marathi Guide Pill (Desktop & Mobile) */}
      {showGuidePill ? (
        <div className={styles.guidePill} role="status" aria-live="polite">
          <span className={styles.guideText}>{liveHint}</span>
          {(isImageSelected || isFrameSelected) && (
            <button type="button" className={styles.guideFramesBtn} onClick={handleOpenPhotoModal}>
              <Crop size={13} aria-hidden="true" />
              <span>क्रॉप / फोटो</span>
            </button>
          )}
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
              : 'आकार व फ्रेम'}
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
