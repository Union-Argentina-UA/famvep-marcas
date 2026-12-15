import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Buffer } from 'node:buffer'
import sharp from 'sharp'
import { CATALOG_SEED, INSURER_SEED } from './catalog-seed'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = join(SCRIPT_DIR, '..')
const BRANDS_FILE = join(ROOT, 'data', 'brands.json')
const MODELS_FILE = join(ROOT, 'data', 'models.json')
const INSURERS_FILE = join(ROOT, 'data', 'insurers.json')
const USER_AGENT =
  'famvep-marcas/0.1 (https://github.com/Union-Argentina-UA/famvep-marcas)'

type Source = 'wikipedia' | 'manual' | null

interface Brand {
  id: string | null
  slug: string
  name: string
  logoPath: string | null
  source: Source
}

interface Insurer {
  id: string | null
  slug: string
  name: string
  logoPath: string | null
  source: Source
}

interface Model {
  brandSlug: string
  slug: string
  name: string
  imagePath: string | null
  source: Source
  year: number | null
}

interface WikipediaSummary {
  type?: string
  thumbnail?: { source: string }
  originalimage?: { source: string }
}

interface WikidataSearchResponse {
  search?: Array<{ id: string; label?: string; description?: string }>
}

interface WikidataEntityResponse {
  entities?: Record<
    string,
    {
      claims?: {
        P154?: Array<{ mainsnak?: { datavalue?: { value: string } } }>
      }
    }
  >
}

// --- helpers ----------------------------------------------------------------

async function httpGetJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  })
  if (!res.ok) return null
  return (await res.json()) as T
}

/**
 * Downloads an image, converts it to webp, resizes it if necessary and saves it.
 */
async function processAndSaveImage(url: string, destPath: string): Promise<void> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  
  const arrayBuffer = await res.arrayBuffer()
  const inputBuffer = Buffer.from(arrayBuffer)

  await mkdir(dirname(destPath), { recursive: true })

  // Forzar .webp, redimensionar a max 800px (manteniendo aspect ratio)
  // y optimizar para web.
  await sharp(inputBuffer)
    .resize({ width: 800, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toFile(destPath)
}

function getWebpPath(baseDir: string, slug: string): string {
  return `images/${baseDir}/${slug}.webp`
}

/** lowercase, no accents, non-alphanumerics -> hyphen (same rule as famvep-app). */
function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// --- seed: add missing brands/models from catalog-seed.ts -------------------

async function syncSeed(): Promise<boolean> {
  const brands: Brand[] = JSON.parse(await readFile(BRANDS_FILE, 'utf-8'))
  const models: Model[] = JSON.parse(await readFile(MODELS_FILE, 'utf-8'))
  const brandSlugs = new Set(brands.map((b) => b.slug))
  const modelKeys = new Set(models.map((m) => `${m.brandSlug}/${m.slug}`))
  let brandsChanged = false
  let modelsChanged = false

  for (const seed of CATALOG_SEED) {
    const brandSlug = toSlug(seed.name)
    if (!brandSlugs.has(brandSlug)) {
      brands.push({ id: null, slug: brandSlug, name: seed.name, logoPath: null, source: null })
      brandSlugs.add(brandSlug)
      brandsChanged = true
      console.log(`  add  ${brandSlug}`)
    }

    for (const modelName of seed.models ?? []) {
      const slug = toSlug(modelName)
      if (modelKeys.has(`${brandSlug}/${slug}`)) continue
      models.push({ brandSlug, slug, name: modelName, imagePath: null, source: null, year: null })
      modelKeys.add(`${brandSlug}/${slug}`)
      modelsChanged = true
      console.log(`  add  ${brandSlug}/${slug}`)
    }
  }

  const insurers: Insurer[] = JSON.parse(await readFile(INSURERS_FILE, 'utf-8'))
  const insurerSlugs = new Set(insurers.map((i) => i.slug))
  let insurersChanged = false
  for (const seed of INSURER_SEED) {
    const slug = toSlug(seed.name)
    if (insurerSlugs.has(slug)) continue
    insurers.push({ id: null, slug, name: seed.name, logoPath: null, source: null })
    insurerSlugs.add(slug)
    insurersChanged = true
    console.log(`  add  insurer ${slug}`)
  }

  if (brandsChanged) await writeFile(BRANDS_FILE, JSON.stringify(brands, null, 2) + '\n')
  if (modelsChanged) await writeFile(MODELS_FILE, JSON.stringify(models, null, 2) + '\n')
  if (insurersChanged) await writeFile(INSURERS_FILE, JSON.stringify(insurers, null, 2) + '\n')
  return brandsChanged || modelsChanged || insurersChanged
}

// --- logos (brands, insurers): Wikidata P154 -------------------------------

const MANUFACTURER_HINTS = [
  'manufactur', // manufacturer, manufacturing
  'automobile',
  'automotive',
  'car brand',
  'marque',
  'car company',
  'motor',
  'vehicle',
  'cars',
]

const INSURER_HINTS = ['insur', 'seguro', 'asegur', 'financial services']

interface LogoTarget {
  slug: string
  name: string
  logoPath: string | null
  source: Source
}

/** first search result whose description contains one of `hints` */
async function searchWikidata(query: string, hints: string[]): Promise<string | null> {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&type=item&limit=10&format=json`
  const data = await httpGetJson<WikidataSearchResponse>(url)
  if (!data?.search?.length) return null

  for (const c of data.search) {
    const desc = c.description?.toLowerCase()
    if (desc && hints.some((h) => desc.includes(h))) return c.id
  }
  return null
}

async function getWikidataLogoUrl(qid: string): Promise<string | null> {
  const url = `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`
  const data = await httpGetJson<WikidataEntityResponse>(url)
  const filename = data?.entities?.[qid]?.claims?.P154?.[0]?.mainsnak?.datavalue?.value
  if (!filename) return null
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}`
}

async function findLogo(
  queries: string[],
  hints: string[]
): Promise<{ url: string; via: string } | null> {
  for (const q of queries) {
    const qid = await searchWikidata(q, hints)
    if (!qid) {
      await sleep(150)
      continue
    }
    const logoUrl = await getWikidataLogoUrl(qid)
    if (logoUrl) return { url: logoUrl, via: `Wikidata ${qid} (query: "${q}")` }
    await sleep(150)
  }
  return null
}

/**
 * Fills `logoPath` for every entry of `file` that has none, saving the logo
 * under images/<dir>/<slug>.webp. `queriesFor` lists the Wikidata searches to try.
 */
async function hydrateLogos(
  file: string,
  dir: string,
  queriesFor: (item: LogoTarget) => string[],
  hints: string[]
): Promise<boolean> {
  const items: LogoTarget[] = JSON.parse(await readFile(file, 'utf-8'))
  let changed = false

  for (const item of items) {
    if (item.logoPath) {
      console.log(`  skip ${item.slug}: already has image (${item.source ?? 'unknown'})`)
      continue
    }

    const found = await findLogo(queriesFor(item), hints)
    if (!found) {
      console.warn(`  miss ${item.slug}: no Wikidata logo found`)
      continue
    }

    const destRel = getWebpPath(dir, item.slug)
    const destAbs = join(ROOT, destRel)

    try {
      await processAndSaveImage(found.url, destAbs)
      item.logoPath = destRel
      item.source = 'wikipedia'
      changed = true
      console.log(`  ok   ${item.slug} -> ${destRel} (via ${found.via})`)
    } catch (err) {
      console.warn(`  fail ${item.slug}: ${(err as Error).message}`)
    }

    await sleep(500)
  }

  if (changed) {
    await writeFile(file, JSON.stringify(items, null, 2) + '\n')
  }
  return changed
}

function hydrateBrands(): Promise<boolean> {
  const queryBySlug = new Map(CATALOG_SEED.map((s) => [toSlug(s.name), s.wikidataQuery]))
  return hydrateLogos(
    BRANDS_FILE,
    'brands',
    (b) => {
      const extra = queryBySlug.get(b.slug)
      return [
        ...(extra ? [extra] : []),
        b.name,
        `${b.name} Motor Company`,
        `${b.name} Automobiles`,
        `${b.name} (car manufacturer)`,
      ]
    },
    MANUFACTURER_HINTS
  )
}

function hydrateInsurers(): Promise<boolean> {
  const queryBySlug = new Map(INSURER_SEED.map((s) => [toSlug(s.name), s.wikidataQuery]))
  return hydrateLogos(
    INSURERS_FILE,
    'insurers',
    (i) => {
      const extra = queryBySlug.get(i.slug)
      return [...(extra ? [extra] : []), i.name]
    },
    INSURER_HINTS
  )
}

// --- models: Wikipedia REST summary (lead image suele ser la foto del auto) -

async function fetchWikipediaModelImage(title: string): Promise<string | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  const data = await httpGetJson<WikipediaSummary>(url)
  if (!data) return null
  if (data.type === 'disambiguation') return null
  return data.originalimage?.source ?? data.thumbnail?.source ?? null
}

async function hydrateModels(): Promise<boolean> {
  const models: Model[] = JSON.parse(await readFile(MODELS_FILE, 'utf-8'))
  if (models.length === 0) {
    console.log('  models.json empty, nothing to hydrate')
    return false
  }

  const brands: Brand[] = JSON.parse(await readFile(BRANDS_FILE, 'utf-8'))
  const brandNameBySlug = new Map(brands.map((b) => [b.slug, b.name]))
  let changed = false

  for (const model of models) {
    if (model.imagePath) {
      console.log(
        `  skip ${model.brandSlug}/${model.slug}: already has image (${model.source ?? 'unknown'})`
      )
      continue
    }

    const brandName = brandNameBySlug.get(model.brandSlug) ?? model.brandSlug
    const candidates = [
      `${brandName} ${model.name}`,
      `${model.name} (${brandName})`,
      model.name,
    ]

    let imageUrl: string | null = null
    let usedTitle: string | null = null
    for (const title of candidates) {
      imageUrl = await fetchWikipediaModelImage(title)
      if (imageUrl) {
        usedTitle = title
        break
      }
      await sleep(200)
    }

    if (!imageUrl) {
      console.warn(`  miss ${model.brandSlug}/${model.slug}: no Wikipedia image found`)
      continue
    }

    const destRel = getWebpPath(`models/${model.brandSlug}`, model.slug)
    const destAbs = join(ROOT, destRel)

    try {
      await processAndSaveImage(imageUrl, destAbs)
      model.imagePath = destRel
      model.source = 'wikipedia'
      changed = true
      console.log(`  ok   ${model.brandSlug}/${model.slug} -> ${destRel} (via "${usedTitle}")`)
    } catch (err) {
      console.warn(`  fail ${model.brandSlug}/${model.slug}: ${(err as Error).message}`)
    }

    await sleep(500)
  }

  if (changed) {
    await writeFile(MODELS_FILE, JSON.stringify(models, null, 2) + '\n')
  }
  return changed
}

async function main(): Promise<void> {
  console.log('Syncing catalog-seed.ts...')
  const seedChanged = await syncSeed()
  console.log('Hydrating brands (Wikidata P154)...')
  const brandsChanged = await hydrateBrands()
  console.log('Hydrating models (Wikipedia summary)...')
  const modelsChanged = await hydrateModels()
  console.log('Hydrating insurers (Wikidata P154)...')
  const insurersChanged = await hydrateInsurers()
  console.log(seedChanged || brandsChanged || modelsChanged || insurersChanged ? 'Catalog updated.' : 'No changes.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
