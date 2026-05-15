import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Buffer } from 'node:buffer'
import sharp from 'sharp'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = join(SCRIPT_DIR, '..')
const BRANDS_FILE = join(ROOT, 'data', 'brands.json')
const MODELS_FILE = join(ROOT, 'data', 'models.json')
const USER_AGENT =
  'famvep-autos/0.1 (https://github.com/Union-Argentina-UA/famvep-autos)'

type Source = 'wikipedia' | 'manual' | null

interface Brand {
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

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// --- brands: Wikidata P154 (logo image) -------------------------------------

const MANUFACTURER_HINTS = [
  'manufacturer',
  'automobile',
  'automotive',
  'car brand',
  'car company',
  'motor',
  'vehicle',
  'cars',
]

function isManufacturerDescription(desc: string | undefined): boolean {
  if (!desc) return false
  const lower = desc.toLowerCase()
  return MANUFACTURER_HINTS.some((h) => lower.includes(h))
}

async function searchWikidataManufacturer(query: string): Promise<string | null> {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&type=item&limit=10&format=json`
  const data = await httpGetJson<WikidataSearchResponse>(url)
  if (!data?.search?.length) return null

  // primer candidato cuya descripcion sugiera "fabricante de autos"
  for (const c of data.search) {
    if (isManufacturerDescription(c.description)) return c.id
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

async function findBrandLogo(name: string): Promise<{ url: string; via: string } | null> {
  const queries = [name, `${name} Motor Company`, `${name} Automobiles`, `${name} (car manufacturer)`]

  for (const q of queries) {
    const qid = await searchWikidataManufacturer(q)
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

async function hydrateBrands(): Promise<boolean> {
  const brands: Brand[] = JSON.parse(await readFile(BRANDS_FILE, 'utf-8'))
  let changed = false

  for (const brand of brands) {
    if (brand.logoPath) {
      console.log(`  skip ${brand.slug}: already has image (${brand.source ?? 'unknown'})`)
      continue
    }

    const found = await findBrandLogo(brand.name)
    if (!found) {
      console.warn(`  miss ${brand.slug}: no Wikidata logo found`)
      continue
    }

    const destRel = getWebpPath('brands', brand.slug)
    const destAbs = join(ROOT, destRel)

    try {
      await processAndSaveImage(found.url, destAbs)
      brand.logoPath = destRel
      brand.source = 'wikipedia'
      changed = true
      console.log(`  ok   ${brand.slug} -> ${destRel} (via ${found.via})`)
    } catch (err) {
      console.warn(`  fail ${brand.slug}: ${(err as Error).message}`)
    }

    await sleep(500)
  }

  if (changed) {
    await writeFile(BRANDS_FILE, JSON.stringify(brands, null, 2) + '\n')
  }
  return changed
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
  console.log('Hydrating brands (Wikidata P154)...')
  const brandsChanged = await hydrateBrands()
  console.log('Hydrating models (Wikipedia summary)...')
  const modelsChanged = await hydrateModels()
  console.log(brandsChanged || modelsChanged ? 'Catalog updated.' : 'No changes.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

async function main(): Promise<void> {
  console.log('Hydrating brands (Wikidata P154)...')
  const brandsChanged = await hydrateBrands()
  console.log('Hydrating models (Wikipedia summary)...')
  const modelsChanged = await hydrateModels()
  console.log(brandsChanged || modelsChanged ? 'Catalog updated.' : 'No changes.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
