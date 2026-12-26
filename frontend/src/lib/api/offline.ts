import { SWARKOMAL_CATEGORY, SWARKOMAL_TEMPLATE } from './swarkomalTemplate'
import type {
  AppConfig,
  ElementItem,
  ElementPack,
  FontCategory,
  FontFamily,
  Page,
} from '@/types/api'
import { ApiError, type QueryValue, type RequestOptions } from './client'

/** True when running as the standalone offline application (disabled in Vitest unit tests unless forced). */
export function isOfflineApp(): boolean {
  if (import.meta.env.VITE_OFFLINE_APP === 'true') return true
  if (import.meta.env.VITE_OFFLINE_APP === 'false') return false
  return import.meta.env.MODE !== 'test'
}

export const OFFLINE_CONFIG: AppConfig = {
  google_client_id: '',
  features: {
    stock_photos: false,
    server_pdf: false,
    google_login: false,
    oidc_login: false,
    email_verification: false,
    background_removal: true,
    realtime: false,
    mcp: false,
    ai_providers: false,
    image_optimize: null,
  },
  limits: {
    max_upload_bytes: 50 * 1024 * 1024,
    max_pages: 100,
    max_document_bytes: 50 * 1024 * 1024,
  },
  assets: {
    background_removal_model: {
      id: 'u2netp',
      name: 'U²-Net (small)',
      url: './media/models/u2netp.onnx',
      bytes: 4574861,
      sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',
      input: {
        name: 'input.1',
        size: 320,
        mean: [0.485, 0.456, 0.406],
        std: [0.229, 0.224, 0.225],
        rescale: 'max',
      },
      output: '1959',
    },
  },
}

interface OfflineElementsBundle {
  packs: ElementPack[]
  items: ElementItem[]
}

interface OfflineTemplatesBundle {
  assetChunks?: number
  categories: Array<{ id: string; slug: string; name: string; sort_order: number }>
  templates: Array<{
    id: string
    slug: string
    title: string
    description: string
    category: { id: string; slug: string; name: string; sort_order: number }
    preset_id: string
    width: number
    height: number
    thumbnail: string
    thumbnail_url: string
    orientation: 'portrait' | 'landscape' | 'square'
    preset: string
    page_count: number
    use_count: number
    created_at: string
    tags: string[]
    is_featured: boolean
    document: {
      schemaVersion: number
      width: number
      height: number
      unit: string
      pages: Array<{
        id: string
        name?: string
        background: { type: string; src?: string; [k: string]: unknown }
        objects: Array<{ id?: string; src?: string; slot?: { src?: string; [k: string]: unknown }; [k: string]: unknown }>
      }>
    }
  }>
}

const LOCKED_DECOR_IDS = new Set([
  'veil_top',
  'veil_mid',
  'veil_bot',
  'gold_border',
  'bh_border',
  'sh_border',
  'lg_border',
])

const ROYAL_BG_GRADIENTS: Record<string, { type: string; angle: number; stops: Array<{ offset: number; color: string }>; [k: string]: unknown }> = {
  'tpl-bhagwat-katha': {
    type: 'gradient',
    angle: 90,
    stops: [
      { offset: 0, color: '#4A050D' },
      { offset: 0.5, color: '#7D0C17' },
      { offset: 1, color: '#380308' },
    ],
  },
  'tpl-shiv-mahapuran': {
    type: 'gradient',
    angle: 90,
    stops: [
      { offset: 0, color: '#09182E' },
      { offset: 0.5, color: '#16335B' },
      { offset: 1, color: '#091526' },
    ],
  },
  'tpl-lagnapatrika': {
    type: 'gradient',
    angle: 90,
    stops: [
      { offset: 0, color: '#4E050F' },
      { offset: 0.5, color: '#7A0B18' },
      { offset: 1, color: '#3D030A' },
    ],
  },
}

export function resolveBaseUrl(relPath: string): string {
  if (!relPath || /^(https?:|data:|blob:|idb:)/.test(relPath)) return relPath
  const base = (import.meta.env.BASE_URL || './').replace(/\/+$/, '')
  const clean = relPath.replace(/^\/+/, '')
  return `${base}/${clean}`
}

let elementsCache: Promise<OfflineElementsBundle> | null = null
let presetsCache: Promise<unknown> | null = null
let templatesCache: Promise<OfflineTemplatesBundle> | null = null

async function loadJson<T>(url: string): Promise<T> {
  const response = await fetch(resolveBaseUrl(url))
  if (!response.ok) {
    throw new ApiError({ status: response.status, code: 'offline_asset_missing', message: `Offline asset not found: ${url}` })
  }
  return (await response.json()) as T
}

function getElementsBundle(): Promise<OfflineElementsBundle> {
  elementsCache ??= loadJson<OfflineElementsBundle>('offline-data/elements.json').then((bundle) => ({
    ...bundle,
    items: bundle.items.map((item) => ({
      ...item,
      svg_url: item.svg_url ? resolveBaseUrl(item.svg_url) : item.svg_url,
    })),
  }))
  return elementsCache
}

function getSizePresetsBundle(): Promise<unknown> {
  presetsCache ??= loadJson<unknown>('offline-data/size-presets.json')
  return presetsCache
}

export function getOfflineTemplatesBundle(): Promise<OfflineTemplatesBundle> {
  templatesCache ??= loadJson<OfflineTemplatesBundle>('offline-data/marathi-templates.json').then(async (bundle) => {
    const assetsMap: Record<string, string> = {}
    const count = bundle.assetChunks ?? 0
    if (count > 0) {
      const [chunks, thumbsOverride] = await Promise.all([
        Promise.all(
          Array.from({ length: count }, (_, i) => loadJson<Record<string, string>>(`offline-data/marathi-assets-${i}.json`)),
        ),
        loadJson<Record<string, string>>('offline-data/marathi-assets-5.json').catch((): Record<string, string> => ({})),
      ])
      for (const chunk of chunks) Object.assign(assetsMap, chunk)
      Object.assign(assetsMap, thumbsOverride)
    }
    const resolveAsset = (val: string): string =>
      val.startsWith('@asset:') ? (assetsMap[val.slice(7)] ?? val) : resolveBaseUrl(val)
    const categories = bundle.categories.some((c) => c.id === SWARKOMAL_CATEGORY.id)
      ? bundle.categories
      : [...bundle.categories, SWARKOMAL_CATEGORY]
    const mergedTemplates = [
      SWARKOMAL_TEMPLATE,
      ...bundle.templates.filter((t) => t.id !== SWARKOMAL_TEMPLATE.id),
    ]
    return {
      ...bundle,
      categories,
      templates: mergedTemplates.map((tpl) => {
        const royalBg = ROYAL_BG_GRADIENTS[tpl.id]
        return {
          ...tpl,
          thumbnail: resolveAsset(tpl.thumbnail),
          thumbnail_url: resolveAsset(tpl.thumbnail),
          document: {
            ...tpl.document,
            pages: tpl.document.pages.map((pg) => ({
              ...pg,
              background: royalBg
                ? royalBg
                : pg.background.type === 'image' && typeof pg.background.src === 'string'
                  ? { ...pg.background, src: resolveAsset(pg.background.src) }
                  : pg.background,
              objects: pg.objects.map((o) => {
                const next = { ...o }
                if (typeof next.src === 'string') next.src = resolveAsset(next.src)
                if (next.slot && typeof next.slot.src === 'string') {
                  next.slot = { ...next.slot, src: resolveAsset(next.slot.src) }
                }
                if (typeof next.id === 'string' && LOCKED_DECOR_IDS.has(next.id)) {
                  next.locked = true
                }
                if (tpl.id === 'tpl-saptah-mahagaon') {
                  if (next.id === 'year_bg') {
                    next.left = 944
                    next.top = 124
                  } else if (next.id === 'year_txt') {
                    next.left = 944
                    next.top = 138
                  }
                }
                return next
              }),
            })),
          },
        }
      }),
    }
  })
  return templatesCache
}

/** Bundled variable fonts (loaded via @fontsource-variable in main.tsx) plus universally available system fonts. */
const OFFLINE_FONTS: FontFamily[] = [
  // Verified Marathi Devanagari Fonts (saptah-corosel + Google Fonts)
  { id: 'font-amita', family: 'Amita', category: 'handwriting', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 1 },
  { id: 'font-eczar', family: 'Eczar', category: 'serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 2 },
  { id: 'font-cinzel-decorative', family: 'Cinzel Decorative', category: 'display', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 2 },
  { id: 'font-playfair-display', family: 'Playfair Display', category: 'serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 3 },
  { id: 'font-yatra-one', family: 'Yatra One', category: 'display', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 1 },
  { id: 'font-rozha-one', family: 'Rozha One', category: 'serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 2 },
  { id: 'font-tillana', family: 'Tillana', category: 'handwriting', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 3 },
  { id: 'font-khand', family: 'Khand', category: 'sans-serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 4 },
  { id: 'font-mukta', family: 'Mukta', category: 'sans-serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 5 },
  { id: 'font-noto-devanagari', family: 'Noto Sans Devanagari', category: 'sans-serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 6 },
  { id: 'font-noto-serif-devanagari', family: 'Noto Serif Devanagari', category: 'serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 7 },
  { id: 'font-tiro-marathi', family: 'Tiro Devanagari Marathi', category: 'serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 8 },
  { id: 'font-kalam', family: 'Kalam', category: 'handwriting', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 9 },
  { id: 'font-teko', family: 'Teko', category: 'display', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 10 },
  { id: 'font-laila', family: 'Laila', category: 'serif', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 11 },
  { id: 'font-modak', family: 'Modak', category: 'display', scripts: ['devanagari', 'latin'], is_variable: false, is_user_font: false, variants: [], popularity: 12 },
  { id: 'font-inter', family: 'Inter Variable', category: 'sans-serif', scripts: ['latin'], is_variable: true, is_user_font: false, variants: [], popularity: 1 },
  { id: 'font-jakarta', family: 'Plus Jakarta Sans Variable', category: 'sans-serif', scripts: ['latin'], is_variable: true, is_user_font: false, variants: [], popularity: 2 },
  { id: 'font-nunito', family: 'Nunito Variable', category: 'sans-serif', scripts: ['latin'], is_variable: true, is_user_font: false, variants: [], popularity: 3 },
  { id: 'font-fraunces', family: 'Fraunces Variable', category: 'serif', scripts: ['latin'], is_variable: true, is_user_font: false, variants: [], popularity: 4 },
  { id: 'font-caveat', family: 'Caveat Variable', category: 'handwriting', scripts: ['latin'], is_variable: true, is_user_font: false, variants: [], popularity: 5 },
  { id: 'font-helvetica', family: 'Helvetica Neue', category: 'sans-serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 10 },
  { id: 'font-arial', family: 'Arial', category: 'sans-serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 11 },
  { id: 'font-verdana', family: 'Verdana', category: 'sans-serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 12 },
  { id: 'font-trebuchet', family: 'Trebuchet MS', category: 'sans-serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 13 },
  { id: 'font-georgia', family: 'Georgia', category: 'serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 14 },
  { id: 'font-times', family: 'Times New Roman', category: 'serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 15 },
  { id: 'font-palatino', family: 'Palatino', category: 'serif', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 16 },
  { id: 'font-impact', family: 'Impact', category: 'display', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 17 },
  { id: 'font-courier', family: 'Courier New', category: 'monospace', scripts: ['latin'], is_variable: false, is_user_font: false, variants: [], popularity: 18 },
]

function paginate<T>(items: T[], query: Record<string, QueryValue>): Page<T> {
  const page = Math.max(1, Number(query.page) || 1)
  const pageSize = Math.max(1, Math.min(200, Number(query.page_size) || 40))
  const start = (page - 1) * pageSize
  const results = items.slice(start, start + pageSize)
  const hasNext = start + pageSize < items.length
  const hasPrev = page > 1
  return {
    count: items.length,
    next: hasNext ? `?page=${page + 1}&page_size=${pageSize}` : null,
    previous: hasPrev ? `?page=${page - 1}&page_size=${pageSize}` : null,
    results,
  }
}

/** Handles all `/api/v1/*` requests locally with zero network calls. */
export async function handleOfflineRequest<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const query = (options.query ?? {}) as Record<string, QueryValue>
  const cleanPath = path.endsWith('/') ? path : `${path}/`

  // Auth & config
  if (cleanPath === '/auth/me/') return { user: null } as T
  if (cleanPath === '/auth/csrf/') return undefined as T
  if (cleanPath === '/config/') return OFFLINE_CONFIG as T

  // Size presets
  if (cleanPath === '/size-presets/') {
    return (await getSizePresetsBundle()) as T
  }

  // Marathi Offline Templates (Home Gallery + Editor Templates Sidebar)
  if (cleanPath === '/template-categories/') {
    const bundle = await getOfflineTemplatesBundle()
    return bundle.categories as T
  }
  if (cleanPath === '/templates/') {
    const bundle = await getOfflineTemplatesBundle()
    let list = bundle.templates
    const cat = typeof query.category === 'string' ? query.category : ''
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''
    if (cat) list = list.filter((tpl) => tpl.category.slug === cat || tpl.category.id === cat)
    if (q) list = list.filter((tpl) => `${tpl.title} ${tpl.description} ${tpl.tags.join(' ')}`.toLowerCase().includes(q))
    return paginate(list, query) as T
  }
  const tplMatch = /^\/templates\/([^/]+)\/$/.exec(cleanPath)
  if (tplMatch && method === 'GET') {
    const slug = decodeURIComponent(tplMatch[1])
    const bundle = await getOfflineTemplatesBundle()
    const found = bundle.templates.find((tpl) => tpl.slug === slug || tpl.id === slug)
    if (!found) throw new ApiError({ status: 404, code: 'not_found', message: 'Template not found.' })
    return found as T
  }

  // Elements
  if (cleanPath === '/elements/packs/') {
    const bundle = await getElementsBundle()
    return bundle.packs as T
  }
  if (cleanPath === '/elements/') {
    const bundle = await getElementsBundle()
    let list = bundle.items
    const pack = typeof query.pack === 'string' ? query.pack : ''
    const kind = typeof query.kind === 'string' ? query.kind : ''
    const style = typeof query.style === 'string' ? query.style : ''
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''

    if (pack) list = list.filter((e) => e.pack.slug === pack || e.pack.id === pack)
    if (kind) list = list.filter((e) => e.kind === kind)
    if (style) list = list.filter((e) => e.style === style)
    if (q) {
      const words = q.split(/\s+/).filter(Boolean)
      list = list.filter((e) => {
        const hay = `${e.name} ${e.pack.name} ${e.kind} ${e.tags.join(' ')}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
    }

    const ordering = typeof query.ordering === 'string' ? query.ordering : ''
    if (ordering === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    else if (ordering === '-name') list = [...list].sort((a, b) => b.name.localeCompare(a.name))

    return paginate(list, query) as T
  }

  // Fonts
  if (cleanPath === '/fonts/weights/') {
    return { enabled: false, weights: [] } as T
  }
  if (cleanPath === '/fonts/mine/') {
    return { count: 0, next: null, previous: null, results: [] } as T
  }
  if (cleanPath === '/fonts/') {
    let list = [...OFFLINE_FONTS]
    const category = typeof query.category === 'string' ? (query.category as FontCategory) : ''
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''
    if (category) list = list.filter((f) => f.category === category)
    if (q) list = list.filter((f) => f.family.toLowerCase().includes(q))
    const ordering = typeof query.ordering === 'string' ? query.ordering : 'popularity'
    if (ordering === 'family') list.sort((a, b) => a.family.localeCompare(b.family))
    else if (ordering === '-family') list.sort((a, b) => b.family.localeCompare(a.family))
    else list.sort((a, b) => a.popularity - b.popularity)
    return paginate(list, query) as T
  }

  // Stock media (disabled offline)
  if (cleanPath === '/stock/providers/') return { providers: [], all: [], default: '' } as T
  if (cleanPath === '/stock/audio/info/') return { configured: false } as T
  if (cleanPath === '/stock/videos/providers/') {
    return { enabled: false, max_upload_bytes: 0, max_duration_ms: 0, providers: [], all: [], default: '' } as T
  }

  // Account/cloud endpoints safely return empty or offline error
  if (method === 'GET' && (cleanPath === '/designs/' || cleanPath === '/folders/' || cleanPath === '/assets/')) {
    return { count: 0, next: null, previous: null, results: [] } as T
  }
  if (method === 'GET' && (cleanPath === '/brand-kits/' || cleanPath === '/auth/tokens/' || cleanPath === '/auth/tokens/scopes/')) {
    return [] as T
  }

  throw new ApiError({
    status: 503,
    code: 'offline_mode',
    message: 'This feature is disabled in Doory Offline.',
  })
}
