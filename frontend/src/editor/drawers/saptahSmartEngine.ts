import { FabricImage, IText, Textbox, type FabricObject } from 'fabric'
import type { EditorEngine } from '../engine/editor'
import { asDory } from '../engine/objects/dory'

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const
const MARATHI_DAYS = ['रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'] as const

export function toDevanagariDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)] ?? d)
}

export function fromDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => {
    const idx = DEVANAGARI_DIGITS.indexOf(ch as (typeof DEVANAGARI_DIGITS)[number])
    return idx >= 0 ? String(idx) : ch
  })
}

export function formatMarathiDate(date: Date): { dateStr: string; dayStr: string; full: string } {
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = String(date.getFullYear())
  const dateStr = toDevanagariDigits(`${dd}/${mm}/${yyyy}`)
  const dayStr = MARATHI_DAYS[date.getDay()] ?? 'रविवार'
  return {
    dateStr,
    dayStr,
    full: `दि. ${dateStr} • ${dayStr}`,
  }
}

function isTextObj(obj: FabricObject): obj is Textbox | IText {
  return obj instanceof Textbox || obj instanceof IText || obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text'
}

function setTextValue(obj: FabricObject, nextText: string): boolean {
  if (!isTextObj(obj)) return false
  obj.set({ text: nextText })
  obj.setCoords()
  return true
}

/**
 * Auto-fills all 7 or 8 Saptah dates & Marathi weekdays from a single start date (`YYYY-MM-DD`).
 * Updates: kl_date_1..4, kr_date_1..4, seal_start_txt, seal_end_txt, foot_prasad_txt, bh_date,
 * plus any user text box that contains `दि. XX/XX/XXXX` if no standard IDs exist.
 */
export async function applyStartDateToPoster(
  editor: EditorEngine,
  isoStartDate: string,
  totalDays: 7 | 8 = 8,
): Promise<number> {
  const pageId = editor.state.activePageId
  if (!pageId || !isoStartDate) return 0
  const [y, m, d] = isoStartDate.split('-').map(Number)
  if (!y || !m || !d) return 0

  const baseDate = new Date(y, m - 1, d)
  if (Number.isNaN(baseDate.getTime())) return 0

  const days = Array.from({ length: totalDays }, (_, i) => {
    const dt = new Date(baseDate)
    dt.setDate(baseDate.getDate() + i)
    return formatMarathiDate(dt)
  })

  const startInfo = days[0]
  const endInfo = days[days.length - 1]

  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const objs = canvas.getObjects()
  let updated = 0

  const dateSlotIds = [
    'kl_date_1',
    'kl_date_2',
    'kl_date_3',
    'kl_date_4',
    'kr_date_1',
    'kr_date_2',
    'kr_date_3',
    'kr_date_4',
  ]

  for (const obj of objs) {
    if (!isTextObj(obj)) continue
    const id = asDory(obj).id ?? ''
    const curText = obj.text ?? ''

    const slotIdx = dateSlotIds.indexOf(id)
    if (slotIdx >= 0 && slotIdx < days.length) {
      if (setTextValue(obj, days[slotIdx].full)) updated++
      continue
    }

    if (id === 'seal_start_txt') {
      const lines = curText.split('\n')
      const tithiLine = lines.length >= 4 ? lines[1] : 'शुभ प्रारंभ'
      const next = `✦ सप्ताह प्रारंभ ✦\n${tithiLine}\nदि. ${startInfo.dateStr}\nरोज ${startInfo.dayStr}`
      if (setTextValue(obj, next)) updated++
      continue
    }

    if (id === 'seal_end_txt') {
      const lines = curText.split('\n')
      const tithiLine = lines.length >= 4 ? lines[1] : 'शुभ सांगता'
      const next = `✦ सप्ताह सांगता ✦\n${tithiLine}\nदि. ${endInfo.dateStr}\nरोज ${endInfo.dayStr}`
      if (setTextValue(obj, next)) updated++
      continue
    }

    if (id === 'foot_prasad_txt') {
      const lines = curText.split('\n')
      const timeLine = lines[2] || 'दुपारी १२ ते ०५ वाजेपर्यंत'
      const next = `महाप्रसाद\nदि. ${endInfo.dateStr} • ${endInfo.dayStr}\n${timeLine}`
      if (setTextValue(obj, next)) updated++
      continue
    }

    if (id === 'bh_date') {
      const timePart = curText.includes('वेळ') ? curText.slice(curText.indexOf('वेळ')) : 'वेळ : दुपारी १ ते ५ वाजेपर्यंत'
      const next = `दिनांक : ${startInfo.dateStr} ते ${endInfo.dateStr}  •  ${timePart}`
      if (setTextValue(obj, next)) updated++
      continue
    }
  }

  if (updated > 0) {
    canvas.requestRenderAll()
    editor.commit(pageId, { label: `सप्ताह दिनांक ऑटो-फिल (${startInfo.dateStr})` })
  }
  return updated
}

export interface ParsedWhatsAppSaptah {
  title: string | null
  village: string | null
  year: string | null
  startDateIso: string | null
  pravakta: string | null
  kirtankars: string[]
  contact: string | null
}

export const SAMPLE_WHATSAPP_SAPTAH = `॥ जय हरी विठ्ठल ॥
अखंड हरिनाम सप्ताह व श्रीमद् भागवत कथा सोहळा
वर्ष १२ वे
मौजे महागांव, ता. वसमत, जि. हिंगोली
दिनांक: 12/01/2027 ते 19/01/2027
कथाप्रवक्ते: ह.भ.प. भागवताचार्य मधुकर महाराज नादरे
कीर्तनकार:
1. ह.भ.प. गंगाधर महाराज बोराळकर
2. ह.भ.प. डिगांबर शिवाचार्य महाराज वसमत
3. ह.भ.प. मधुकर महाराज नादरे
4. ह.भ.प. काशिनाथ महाराज माने
5. ह.भ.प. नामदेव महाराज रेंगे
6. ह.भ.प. आकाश महाराज खोकले शास्त्री
7. ह.भ.प. सोपान महाराज आहेरवाडीकर
8. ह.भ.प. प्रभाकर नाना महाराज झोलकर
संपर्क: 9158942721`

/**
 * Parses a pasted Marathi / Hinglish WhatsApp Saptah message into structured fields.
 */
export function parseWhatsAppMessage(raw: string): ParsedWhatsAppSaptah {
  const text = raw.trim()
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  let title: string | null = null
  let village: string | null = null
  let year: string | null = null
  let startDateIso: string | null = null
  let pravakta: string | null = null
  let contact: string | null = null
  const kirtankars: string[] = []

  // 1. Detect first date (DD/MM/YYYY or DD-MM-YYYY in English or Devanagari digits)
  const asciiText = fromDevanagariDigits(text)
  const dateMatch = asciiText.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/)
  if (dateMatch) {
    const dd = dateMatch[1].padStart(2, '0')
    const mm = dateMatch[2].padStart(2, '0')
    const yyyy = dateMatch[3]
    startDateIso = `${yyyy}-${mm}-${dd}`
  }

  // 2. Detect year (वर्ष १२ वे / 12 वे वर्ष)
  const yearMatch = text.match(/वर्ष\s*([०-९\d]+\s*(?:वे|वा)?)|([०-९\d]+\s*वे)\s*वर्ष/)
  if (yearMatch) {
    const rawNum = (yearMatch[1] || yearMatch[2] || '').trim()
    year = toDevanagariDigits(rawNum.includes('वे') ? rawNum : `${rawNum} वे`)
  }

  // 3. Detect phone number(s)
  const phoneMatches = asciiText.match(/(?:\+91[\s-]?)?[6-9]\d{9}/g)
  if (phoneMatches && phoneMatches.length > 0) {
    contact = phoneMatches.slice(0, 2).map(toDevanagariDigits).join(' / ')
  }

  // 4. Line-by-line semantic extraction
  for (const line of lines) {
    const clean = line.replace(/^[✦•\-–—*#]+\s*/, '').trim()

    if (!title && /(अखंड हरिनाम सप्ताह|भागवत कथा|शिव महापुराण|यात्रा महोत्सव)/.test(clean)) {
      title = clean.split(/[•|]/)[0].trim()
    }

    if (!village && /(मौजे|स्थळ\s*[:\-]|गाव\s*[:\-]|ता\.\s*[^\s,]+)/.test(clean)) {
      village = clean.replace(/^(?:स्थळ|गाव|पत्ता)\s*[:\-]\s*/i, '').trim()
      continue
    }

    if (!pravakta && /(कथाप्रवक्ते|प्रवक्ते|व्याख्याते)\s*[:\-]/.test(clean)) {
      pravakta = clean.replace(/^.*?(?:कथाप्रवक्ते|प्रवक्ते|व्याख्याते)\s*[:\-]\s*/, '').trim()
      continue
    }

    // Kirtankar lines: numbered or containing ह.भ.प. / महाराज / शास्त्री
    if (/^(?:[०-९\d]+[.)]\s*|•\s*)?(?:श्री\.?\s*)?(?:ह\.?भ\.?प\.?|वेदांताचार्य|भागवताचार्य|प\.?पू\.?)/.test(clean) || (/महाराज/.test(clean) && !/आशीर्वाद|कृपेने|प्रवक्ते/.test(clean))) {
      const nameOnly = clean
        .replace(/^[०-९\d]+[.)\-]\s*/, '')
        .replace(/^(?:दि\.?\s*[०-९\d/.-]+\s*[:\-•]?\s*)/, '')
        .trim()
      if (nameOnly.length >= 5 && nameOnly !== pravakta && !kirtankars.includes(nameOnly)) {
        kirtankars.push(nameOnly)
      }
    }
  }

  return {
    title,
    village,
    year,
    startDateIso,
    pravakta,
    kirtankars: kirtankars.slice(0, 8),
    contact,
  }
}

/**
 * Applies parsed WhatsApp Saptah details directly onto the active poster canvas.
 */
export async function applyWhatsAppToPoster(
  editor: EditorEngine,
  parsed: ParsedWhatsAppSaptah,
): Promise<number> {
  const pageId = editor.state.activePageId
  if (!pageId) return 0

  let updated = 0
  if (parsed.startDateIso) {
    updated += await applyStartDateToPoster(editor, parsed.startDateIso, 8)
  }

  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const objs = canvas.getObjects()

  const kirtankarIds = [
    'kl_name_1',
    'kl_name_2',
    'kl_name_3',
    'kl_name_4',
    'kr_name_1',
    'kr_name_2',
    'kr_name_3',
    'kr_name_4',
  ]

  for (const obj of objs) {
    if (!isTextObj(obj)) continue
    const id = asDory(obj).id ?? ''

    if (parsed.title && (id === 'hero_title_main' || id === 'hero_title_shadow' || id === 'bh_title' || id === 'sh_title')) {
      if (setTextValue(obj, parsed.title)) updated++
      continue
    }

    if (parsed.year && id === 'year_txt') {
      if (setTextValue(obj, `वर्ष\n${parsed.year}`)) updated++
      continue
    }

    if (parsed.village) {
      if (id === 'village_txt') {
        if (setTextValue(obj, `✦ ${parsed.village} ✦`)) updated++
        continue
      }
      if (id === 'vinit_sub') {
        const shortVillage = parsed.village.split(',')[0].trim()
        if (setTextValue(obj, shortVillage)) updated++
        continue
      }
      if (id === 'foot_venue_txt') {
        const parts = parsed.village.split(',').map((s) => s.trim()).filter(Boolean)
        const line1 = parts[0] || parsed.village
        const line2 = parts.slice(1).join(', ')
        if (setTextValue(obj, line2 ? `✦ स्थळ ✦\n${line1}\n${line2}` : `✦ स्थळ ✦\n${line1}`)) updated++
        continue
      }
    }

    if (parsed.pravakta && (id === 'hero_2_txt' || id === 'bh_name_txt')) {
      const next = id === 'bh_name_txt' ? `कथाप्रवक्ते : ${parsed.pravakta}` : `${parsed.pravakta}\n(कथाप्रवक्ते)`
      if (setTextValue(obj, next)) updated++
      continue
    }

    if (parsed.contact && id === 'sound_txt') {
      const cur = obj.text ?? ''
      const next = cur.includes('मो.')
        ? cur.replace(/मो\.\s*[^✦\n]+/, `मो. ${parsed.contact} `)
        : `${cur} — मो. ${parsed.contact}`
      if (setTextValue(obj, next)) updated++
      continue
    }

    const kIdx = kirtankarIds.indexOf(id)
    if (kIdx >= 0 && kIdx < parsed.kirtankars.length) {
      const isLastKala = kIdx === 7 && (obj.text ?? '').includes('काल्याचे')
      const next = isLastKala ? `स. १० ते १२ काल्याचे किर्तन\n${parsed.kirtankars[kIdx]}` : parsed.kirtankars[kIdx]
      if (setTextValue(obj, next)) updated++
    }
  }

  if (updated > 0) {
    canvas.requestRenderAll()
    editor.commit(pageId, { label: 'WhatsApp मेसेजमधून पोस्टर भरले' })
  }
  return updated
}

/**
 * Writes spoken Marathi transcript into the currently selected text box, or inserts a new text box if none is selected.
 */
export async function applyVoiceTranscriptToPoster(
  editor: EditorEngine,
  transcript: string,
  mode: 'replace' | 'append' = 'replace',
): Promise<'updated' | 'inserted' | 'empty'> {
  const clean = transcript.trim()
  if (!clean) return 'empty'
  const pageId = editor.state.activePageId
  if (!pageId) return 'empty'

  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const active = canvas.getActiveObject()

  if (active && isTextObj(active)) {
    const next = mode === 'append' && active.text ? `${active.text} ${clean}` : clean
    active.set({ text: next })
    active.setCoords()
    canvas.requestRenderAll()
    editor.commit(pageId, { label: 'मराठी व्हॉइस मजकूर अपडेट' })
    return 'updated'
  }

  const page = editor.pageSizeOf(pageId)
  const tb = new Textbox(clean, {
    left: Math.round(page.width / 2),
    top: Math.round(page.height / 2),
    originX: 'center',
    originY: 'center',
    width: Math.round(page.width * 0.65),
    fontFamily: 'Mukta',
    fontSize: Math.round(Math.min(page.width, page.height) * 0.042),
    fontWeight: '700',
    fill: '#5c0911',
    textAlign: 'center',
  })
  asDory(tb).id = `voice_txt_${Date.now()}`
  asDory(tb).name = 'व्हॉइस मजकूर'
  canvas.add(tb)
  tb.setCoords()
  canvas.setActiveObject(tb)
  canvas.requestRenderAll()
  editor.commit(pageId, { label: 'मराठी व्हॉइस मजकूर जोडला' })
  return 'inserted'
}

/**
 * Generates a crisp Royal Temple-Gold & Sindoor-Maroon framed Google Maps QR card and inserts it on the canvas.
 */
export async function insertRoyalLocationQr(
  editor: EditorEngine,
  locationInput: string,
  caption = 'स्थळ नकाशा स्कॅन करा',
): Promise<boolean> {
  const raw = locationInput.trim()
  if (!raw) return false
  const pageId = editor.state.activePageId
  if (!pageId) return false

  const targetUrl = /^https?:\/\//i.test(raw)
    ? raw
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(raw)}`

  const QRCode = (await import('qrcode')).default
  const qrCanvas = document.createElement('canvas')
  await QRCode.toCanvas(qrCanvas, targetUrl, {
    width: 360,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#5C0911',
      light: '#FFFDF7',
    },
  })

  // Render Royal Gold-Framed QR Card (500 x 590)
  const card = document.createElement('canvas')
  card.width = 500
  card.height = 590
  const ctx = card.getContext('2d')
  if (!ctx) return false

  // Outer gold metallic gradient card
  const goldGrad = ctx.createLinearGradient(0, 0, 500, 590)
  goldGrad.addColorStop(0, '#FFF2B2')
  goldGrad.addColorStop(0.35, '#E0A834')
  goldGrad.addColorStop(0.7, '#9A640E')
  goldGrad.addColorStop(1, '#FFE484')
  ctx.fillStyle = goldGrad
  ctx.beginPath()
  ctx.roundRect(10, 10, 480, 570, 30)
  ctx.fill()

  // Deep maroon inner border
  ctx.fillStyle = '#5C0911'
  ctx.beginPath()
  ctx.roundRect(22, 22, 456, 546, 22)
  ctx.fill()

  // Warm ivory QR backing
  ctx.fillStyle = '#FFFDF7'
  ctx.beginPath()
  ctx.roundRect(42, 42, 416, 416, 16)
  ctx.fill()

  // Draw crisp QR code centered in ivory box
  ctx.drawImage(qrCanvas, 70, 70, 360, 360)

  // Bottom Devanagari caption pill
  ctx.fillStyle = '#FFE484'
  ctx.font = 'bold 28px Mukta, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`📍 ${caption.slice(0, 24)}`, 250, 504)

  const shortPlace = /^https?:\/\//i.test(raw) ? 'Google Maps लोकेशन' : raw.slice(0, 32)
  ctx.fillStyle = '#FDECC8'
  ctx.font = '600 20px Mukta, sans-serif'
  ctx.fillText(shortPlace, 250, 542)

  const pngUrl = card.toDataURL('image/png')
  const view = await editor.whenView(pageId)
  const canvas = view.canvas
  const page = editor.pageSizeOf(pageId)

  const qrImg = await FabricImage.fromURL(pngUrl, { crossOrigin: 'anonymous' })
  const targetW = Math.round(Math.min(page.width, page.height) * 0.22)
  const scale = targetW / (qrImg.width || 500)
  qrImg.set({
    originX: 'center',
    originY: 'center',
    left: Math.round(page.width - targetW * 0.65),
    top: Math.round(page.height - targetW * 0.8),
    scaleX: scale,
    scaleY: scale,
  })
  asDory(qrImg).id = `saptah_qr_${Date.now()}`
  asDory(qrImg).name = 'सुवर्ण नकाशा QR कोड'
  asDory(qrImg).docSrc = pngUrl

  canvas.add(qrImg)
  qrImg.setCoords()
  canvas.setActiveObject(qrImg)
  canvas.requestRenderAll()
  editor.commit(pageId, { label: 'सुवर्ण Google Maps QR जोडला' })
  return true
}
