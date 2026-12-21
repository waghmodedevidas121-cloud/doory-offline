import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar, CheckCircle2, MapPin, MessageSquareText, Mic, MicOff, QrCode, Sparkles } from 'lucide-react'
import { useEditor, useSelection } from '../context'
import type { PanelProps } from '../panels/registry'
import {
  SAMPLE_WHATSAPP_SAPTAH,
  applyStartDateToPoster,
  applyVoiceTranscriptToPoster,
  applyWhatsAppToPoster,
  formatMarathiDate,
  insertRoyalLocationQr,
  parseWhatsAppMessage,
  toDevanagariDigits,
} from './saptahSmartEngine'
import styles from './SaptahSmartDrawer.module.css'

type SmartTab = 'date' | 'whatsapp' | 'voice' | 'qr'

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

interface BrowserSpeechRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function todayIso(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function SaptahSmartDrawer(_props: PanelProps) {
  const editor = useEditor()
  const selection = useSelection()
  const hasSelectedText = selection.kinds.includes('text')

  const [tab, setTab] = useState<SmartTab>('date')
  const [status, setStatus] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null)

  // 1. Date Auto-Fill state
  const [startDate, setStartDate] = useState<string>(todayIso)
  const [totalDays, setTotalDays] = useState<7 | 8>(8)
  const [busy, setBusy] = useState(false)

  const datePreview = useMemo(() => {
    const [y, m, d] = startDate.split('-').map(Number)
    if (!y || !m || !d) return null
    const start = new Date(y, m - 1, d)
    if (Number.isNaN(start.getTime())) return null
    const end = new Date(start)
    end.setDate(start.getDate() + totalDays - 1)
    return {
      start: formatMarathiDate(start),
      end: formatMarathiDate(end),
    }
  }, [startDate, totalDays])

  // 2. WhatsApp Auto-Fill state
  const [waText, setWaText] = useState('')
  const parsedWa = useMemo(() => parseWhatsAppMessage(waText), [waText])
  const waDetectedCount = useMemo(() => {
    let n = 0
    if (parsedWa.title) n++
    if (parsedWa.village) n++
    if (parsedWa.year) n++
    if (parsedWa.startDateIso) n++
    if (parsedWa.pravakta) n++
    if (parsedWa.kirtankars.length > 0) n++
    if (parsedWa.contact) n++
    return n
  }, [parsedWa])

  // 3. Marathi Voice-to-Poster state
  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, [])
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  // 4. Royal Google Maps QR state
  const [locationInput, setLocationInput] = useState('')
  const [qrCaption, setQrCaption] = useState('स्थळ नकाशा स्कॅन करा')

  const switchTab = (next: SmartTab) => {
    setTab(next)
    setStatus(null)
  }

  const handleApplyDates = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const updated = await applyStartDateToPoster(editor, startDate, totalDays)
      if (updated > 0) {
        setStatus({
          kind: 'ok',
          text: `${toDevanagariDigits(updated)} तारीख व वार बॉक्स आपोआप अपडेट झाले!`,
        })
      } else {
        setStatus({
          kind: 'warn',
          text: 'सध्याच्या पोस्टरवर तारीख बॉक्स सापडले नाहीत. कृपया सप्ताह किंवा भागवत टेम्पलेट निवडा.',
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleApplyWhatsApp = async () => {
    if (!waText.trim()) return
    setBusy(true)
    setStatus(null)
    try {
      const updated = await applyWhatsAppToPoster(editor, parsedWa)
      if (updated > 0) {
        setStatus({
          kind: 'ok',
          text: `WhatsApp मेसेजमधून ${toDevanagariDigits(updated)} भाग पोस्टरवर भरले गेले!`,
        })
      } else {
        setStatus({
          kind: 'warn',
          text: 'मॅच होणारे टेम्पलेट बॉक्स सापडले नाहीत. प्रथम अखंड हरिनाम सप्ताह टेम्पलेट उघडा.',
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const toggleVoice = () => {
    setStatus(null)
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setStatus({
        kind: 'warn',
        text: 'या ब्राउझरमध्ये मराठी व्हॉइस सपोर्ट नाही. कृपया Google Chrome वापरा.',
      })
      return
    }
    const rec = new Ctor()
    rec.lang = 'mr-IN'
    rec.continuous = false
    rec.interimResults = true
    rec.onresult = (ev) => {
      const chunks: string[] = []
      for (let i = 0; i < ev.results.length; i++) {
        const item = ev.results[i]?.[0]?.transcript
        if (item) chunks.push(item)
      }
      setTranscript(chunks.join(' ').trim())
    }
    rec.onerror = () => {
      setListening(false)
      setStatus({
        kind: 'warn',
        text: 'माइक परवानगी मिळाली नाही किंवा आवाज ऐकू आला नाही. पुन्हा प्रयत्न करा.',
      })
    }
    rec.onend = () => {
      setListening(false)
    }
    recognitionRef.current = rec
    setListening(true)
    rec.start()
  }

  const handleApplyVoice = async (mode: 'replace' | 'append') => {
    if (!transcript.trim()) return
    setBusy(true)
    setStatus(null)
    try {
      const result = await applyVoiceTranscriptToPoster(editor, transcript, mode)
      if (result === 'updated') {
        setStatus({ kind: 'ok', text: 'सिलेक्ट केलेल्या मजकुरात आवाज मजकूर भरला गेला!' })
      } else if (result === 'inserted') {
        setStatus({ kind: 'ok', text: 'पोस्टरवर नवीन मराठी मजकूर बॉक्स जोडला गेला!' })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleInsertQr = async () => {
    if (!locationInput.trim()) return
    setBusy(true)
    setStatus(null)
    try {
      const ok = await insertRoyalLocationQr(editor, locationInput, qrCaption.trim() || 'स्थळ नकाशा स्कॅन करा')
      if (ok) {
        setStatus({ kind: 'ok', text: 'सुवर्ण Google Maps QR कोड पोस्टरवर जोडला गेला!' })
      } else {
        setStatus({ kind: 'warn', text: 'QR कोड तयार करता आला नाही. कृपया पत्ता तपासा.' })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.tabs} role="tablist" aria-label="स्मार्ट सप्ताह टूल्स">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'date'}
          className={styles.tab}
          onClick={() => switchTab('date')}
        >
          <Calendar size={15} />
          <span>तारीख</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'whatsapp'}
          className={styles.tab}
          onClick={() => switchTab('whatsapp')}
        >
          <MessageSquareText size={15} />
          <span>WhatsApp</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'voice'}
          className={styles.tab}
          onClick={() => switchTab('voice')}
        >
          <Mic size={15} />
          <span>व्हॉइस</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'qr'}
          className={styles.tab}
          onClick={() => switchTab('qr')}
        >
          <QrCode size={15} />
          <span>नकाशा QR</span>
        </button>
      </div>

      {tab === 'date' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>१ तारीख निवडा → सर्व वार-तारीख ऑटो-फिल</h3>
          <p className={styles.cardHint}>
            सप्ताह प्रारंभाची तारीख निवडताच सर्व दिवसांच्या मराठी तारखा, वार, सांगता व महाप्रसाद बॉक्स आपोआप भरले जातील.
          </p>

          <label className={styles.field}>
            <span className={styles.label}>प्रारंभ दिनांक निवडा</span>
            <input
              type="date"
              className={styles.input}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          <div className={styles.field}>
            <span className={styles.label}>सप्ताह कालावधी</span>
            <div className={styles.segRow}>
              <button
                type="button"
                className={styles.segBtn}
                aria-pressed={totalDays === 8}
                onClick={() => setTotalDays(8)}
              >
                ८ दिवस (काल्याचे कीर्तन)
              </button>
              <button
                type="button"
                className={styles.segBtn}
                aria-pressed={totalDays === 7}
                onClick={() => setTotalDays(7)}
              >
                ७ दिवस
              </button>
            </div>
          </div>

          {datePreview && (
            <div className={styles.previewBox}>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>प्रारंभ:</span>
                <span>{datePreview.start.full}</span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewKey}>सांगता / महाप्रसाद:</span>
                <span>{datePreview.end.full}</span>
              </div>
            </div>
          )}

          <button type="button" className={styles.primaryBtn} disabled={busy || !startDate} onClick={handleApplyDates}>
            <Sparkles size={15} />
            <span>सर्व वार-तारीख ऑटो-फिल करा</span>
          </button>
        </div>
      )}

      {tab === 'whatsapp' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>WhatsApp मेसेज → पूर्ण पोस्टर ऑटो-फिल</h3>
          <p className={styles.cardHint}>
            कोणताही मराठी सप्ताह किंवा भागवत कथेचा WhatsApp मेसेज येथे पेस्ट करा — गाव, वर्ष, तारखा, प्रवक्ते व ८ कीर्तनकार आपोआप भरले जातील.
          </p>

          <label className={styles.field}>
            <span className={styles.label}>WhatsApp मेसेज पेस्ट करा</span>
            <textarea
              className={styles.textarea}
              placeholder="उदा. अखंड हरिनाम सप्ताह, मौजे महागांव, दिनांक 12/01/2027, 1. ह.भ.प. ..."
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
            />
          </label>

          {waDetectedCount > 0 && (
            <div className={styles.chips}>
              {parsedWa.title && <span className={styles.chip}>✓ शीर्षक</span>}
              {parsedWa.year && <span className={styles.chip}>✓ वर्ष {parsedWa.year}</span>}
              {parsedWa.village && <span className={styles.chip}>✓ गाव/स्थळ</span>}
              {parsedWa.startDateIso && <span className={styles.chip}>✓ ८ तारखा</span>}
              {parsedWa.pravakta && <span className={styles.chip}>✓ कथाप्रवक्ते</span>}
              {parsedWa.kirtankars.length > 0 && (
                <span className={styles.chip}>✓ {toDevanagariDigits(parsedWa.kirtankars.length)} कीर्तनकार</span>
              )}
              {parsedWa.contact && <span className={styles.chip}>✓ संपर्क</span>}
            </div>
          )}

          <div className={styles.btnRow}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                setWaText(SAMPLE_WHATSAPP_SAPTAH)
                setStatus(null)
              }}
            >
              नमुना मेसेज भरा
            </button>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy || waDetectedCount === 0}
              onClick={handleApplyWhatsApp}
            >
              <Sparkles size={15} />
              <span>पोस्टर भरा</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'voice' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>मराठी व्हॉइस-टू-पोस्टर (बोलून लिहा)</h3>
          <p className={styles.cardHint}>
            टायपिंगची गरज नाही — माइक दाबा आणि मराठीत बोला. पोस्टरवर कोणताही मजकूर सिलेक्ट असेल तर त्यातच भरला जाईल.
          </p>

          <div className={styles.contextBadge}>
            <CheckCircle2 size={14} />
            <span>
              {hasSelectedText
                ? 'सध्या एक मजकूर बॉक्स सिलेक्ट आहे — त्यात अपडेट होईल'
                : 'काही सिलेक्ट नाही — नवीन मराठी मजकूर बॉक्स जोडला जाईल'}
            </span>
          </div>

          <button
            type="button"
            className={`${styles.micBtn} ${listening ? styles.micBtnListening : ''}`}
            disabled={!speechSupported}
            onClick={toggleVoice}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>{listening ? 'ऐकत आहे... थांबवण्यासाठी दाबा' : 'मराठीत बोलण्यासाठी दाबा'}</span>
          </button>

          {!speechSupported && (
            <div className={styles.statusWarn}>
              या ब्राउझरमध्ये व्हॉइस ओळख उपलब्ध नाही. कृपया Android किंवा Desktop वर Google Chrome वापरा.
            </div>
          )}

          <label className={styles.field}>
            <span className={styles.label}>ओळखलेला मराठी मजकूर (हवा असल्यास दुरुस्त करा)</span>
            <textarea
              className={styles.textarea}
              style={{ minHeight: 84 }}
              placeholder="माइक दाबून मराठीत बोला..."
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
          </label>

          {hasSelectedText ? (
            <div className={styles.btnRow}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={busy || !transcript.trim()}
                onClick={() => handleApplyVoice('replace')}
              >
                मजकूर बदला
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={busy || !transcript.trim()}
                onClick={() => handleApplyVoice('append')}
              >
                पुढे जोडा
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy || !transcript.trim()}
              onClick={() => handleApplyVoice('replace')}
            >
              <Sparkles size={15} />
              <span>पोस्टरवर मजकूर जोडा</span>
            </button>
          )}
        </div>
      )}

      {tab === 'qr' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>सुवर्ण Google Maps QR कोड</h3>
          <p className={styles.cardHint}>
            मंदिर किंवा गावाचा पत्ता अथवा Google Maps लिंक टाका — शाही सुवर्ण फ्रेममधील QR कोड थेट पोस्टरवर जोडला जाईल.
          </p>

          <label className={styles.field}>
            <span className={styles.label}>मंदिर / गावाचा पत्ता किंवा Maps लिंक</span>
            <input
              type="text"
              className={styles.input}
              placeholder="उदा. श्री विठ्ठल मंदिर, महागांव, ता. वसमत"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>QR खालील मराठी मजकूर</span>
            <input
              type="text"
              className={styles.input}
              value={qrCaption}
              onChange={(e) => setQrCaption(e.target.value)}
            />
          </label>

          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => {
              setLocationInput('श्री विठ्ठल मंदिर, महागांव, ता. वसमत, जि. हिंगोली')
              setStatus(null)
            }}
          >
            <MapPin size={14} />
            <span>नमुना पत्ता भरा</span>
          </button>

          <button
            type="button"
            className={styles.primaryBtn}
            disabled={busy || !locationInput.trim()}
            onClick={handleInsertQr}
          >
            <QrCode size={15} />
            <span>सुवर्ण QR कोड पोस्टरवर जोडा</span>
          </button>
        </div>
      )}

      {status && (
        <div className={status.kind === 'ok' ? styles.statusOk : styles.statusWarn} role="status">
          {status.text}
        </div>
      )}
    </div>
  )
}
