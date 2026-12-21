import { useEffect, useState } from 'react'
import { FabricObject } from 'fabric'
import {
  Check,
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
import { useOpenTool } from './ChromeContext'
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

/**
 * Daily-Use Easy Marathi Assistant + Mobile Bar + Smart Linked Frame <-> Image Sync.
 * - Live context-aware Marathi hint pill & 4-step Quick Guide modal for non-technical users.
 * - Moving/scaling a *_frame or *_halo moves/scales its paired *_img + circular clipPath together.
 * - Mobile touch-scroll & pinch-zoom lock while an object is selected, plus 1-tap Undo & Resize.
 */
export function EasyMobileBar() {
  const editor = useEditor()
  const sel = useSelection()
  const { toggle } = useOpenTool()
  const activePageId = useEditorState((s) => s.activePageId)
  const pageObjects = useEditorState((s) => s.doc.pages.find((p) => p.id === s.activePageId)?.objects ?? [])

  const [showGuidePill, setShowGuidePill] = useState(true)
  const [showHelpModal, setShowHelpModal] = useState(false)

  const selectedObj = sel.objects[0]
  const selectedId = typeof selectedObj?.id === 'string' ? selectedObj.id : ''
  const isImageSelected = sel.kinds.length === 1 && sel.kinds[0] === 'image'
  const isTextSelected = sel.kinds.length === 1 && sel.kinds[0] === 'text'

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

  // Find paired Frame <-> Image layer (e.g. kirtan_1_img <-> kirtan_1_frame or hero_1_halo)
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

  // Context-aware Marathi guidance text for non-technical users
  const liveHint = (() => {
    if (sel.objects.length === 0) return '👆 बदलायच्या फोटो किंवा नावावर टच करा'
    if (isTextSelected) return '✏️ नाव बदलण्यासाठी मजकुरावर २ वेळा टच करा'
    if (selectedId.endsWith('_img')) return '📷 "फोटो बदला" दाबा किंवा फोटो बोटाने सरकवा'
    if (selectedId.endsWith('_frame') || selectedId.endsWith('_halo')) {
      return '⬜ फ्रेम व फोटो सोबत हलतील — लहान/मोठे करा'
    }
    return '✋ बोटाने सरकवा किंवा लहान/मोठे करा'
  })()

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
    if (isImageSelected) {
      void editor.insert.pickAndReplaceImage()
    } else {
      toggle('image')
    }
  }

  const handleToggleFrameImage = () => {
    if (pairedId) {
      editor.arrange.selectLayer(pairedId, false)
    } else if (isImageSelected && !selectedObj?.slot) {
      void editor.crop.start()
    } else {
      toggle('layers')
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
      {/* Smart Live Marathi Hint Pill (Desktop & Mobile) */}
      {showGuidePill ? (
        <div className={styles.guidePill} role="status" aria-live="polite">
          <span className={styles.guideText}>{liveHint}</span>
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
        <button type="button" className={styles.helpFab} onClick={() => setShowHelpModal(true)}>
          <HelpCircle size={15} aria-hidden="true" />
          <span>सोपी मदत</span>
        </button>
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
                  <div className={styles.helpStepTitle}>फोटो बदला</div>
                  <div className={styles.helpStepDesc}>फोटोवर टच करा → <b>“फोटो बदला”</b> दाबा → गॅलरीतून नवीन फोटो निवडा.</div>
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
          <span>{isImageSelected ? 'फोटो बदला' : 'फोटो'}</span>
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
              : 'फ्रेम/फोटो'}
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
