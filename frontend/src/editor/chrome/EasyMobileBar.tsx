import { Download, Image as ImageIcon, Layers, RefreshCw, Type } from 'lucide-react'
import { useEditor, useEditorState, useSelection } from '../context'
import { useOpenTool } from './ChromeContext'
import styles from './EasyMobileBar.module.css'

/**
 * Easy Mobile Marathi Bar (< 768px only; hidden on Desktop).
 * Large, high-contrast Marathi buttons designed for effortless phone editing.
 */
export function EasyMobileBar() {
  const editor = useEditor()
  const sel = useSelection()
  const { toggle } = useOpenTool()
  const pageObjects = useEditorState((s) => s.doc.pages.find((p) => p.id === s.activePageId)?.objects ?? [])

  const selectedObj = sel.objects[0]
  const selectedId = typeof selectedObj?.id === 'string' ? selectedObj.id : ''
  const isImageSelected = sel.kinds.length === 1 && sel.kinds[0] === 'image'

  // Find paired Frame <-> Image layer (e.g. kirtan_l1_img <-> kirtan_l1_frame or hero_1_halo)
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

  const handleLayersAction = () => {
    toggle('layers')
  }

  const handleDownloadAction = () => {
    editor.openDialog('download')
  }

  return (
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

      <button type="button" className={styles.btn} onClick={handleLayersAction}>
        <Layers size={20} aria-hidden="true" />
        <span>लेयर्स</span>
      </button>

      <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={handleDownloadAction}>
        <Download size={20} aria-hidden="true" />
        <span>सेव्ह / PDF</span>
      </button>
    </nav>
  )
}
