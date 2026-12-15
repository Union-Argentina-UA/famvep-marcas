import { readFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = join(SCRIPT_DIR, '..')
const BRANDS_FILE = join(ROOT, 'data', 'brands.json')
const MODELS_FILE = join(ROOT, 'data', 'models.json')
const INSURERS_FILE = join(ROOT, 'data', 'insurers.json')

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/
const VALID_SOURCES: Array<unknown> = [null, 'wikipedia', 'manual']

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

interface BrandRaw {
  id?: unknown
  slug?: unknown
  name?: unknown
  logoPath?: unknown
  source?: unknown
}

interface ModelRaw {
  brandSlug?: unknown
  slug?: unknown
  name?: unknown
  imagePath?: unknown
  source?: unknown
  year?: unknown
}

async function main(): Promise<void> {
  const errors: string[] = []

  const brands: BrandRaw[] = JSON.parse(await readFile(BRANDS_FILE, 'utf-8'))
  const models: ModelRaw[] = JSON.parse(await readFile(MODELS_FILE, 'utf-8'))

  const brandSlugs = new Set<string>()
  for (let i = 0; i < brands.length; i++) {
    const b = brands[i]!
    if (typeof b.slug !== 'string' || !SLUG_RE.test(b.slug)) {
      errors.push(`brands[${i}].slug invalid: ${JSON.stringify(b.slug)}`)
      continue
    }
    if (brandSlugs.has(b.slug)) errors.push(`brands[${i}].slug duplicate: "${b.slug}"`)
    brandSlugs.add(b.slug)

    if (typeof b.name !== 'string' || !b.name) errors.push(`brands[${i}].name missing`)
    if (!VALID_SOURCES.includes(b.source)) {
      errors.push(`brands[${i}].source invalid: ${JSON.stringify(b.source)}`)
    }
    if (typeof b.logoPath === 'string' && !(await fileExists(join(ROOT, b.logoPath)))) {
      errors.push(`brands[${i}].logoPath file missing: ${b.logoPath}`)
    }
  }

  const insurers: BrandRaw[] = JSON.parse(await readFile(INSURERS_FILE, 'utf-8'))
  const insurerSlugs = new Set<string>()
  for (let i = 0; i < insurers.length; i++) {
    const ins = insurers[i]!
    if (typeof ins.slug !== 'string' || !SLUG_RE.test(ins.slug)) {
      errors.push(`insurers[${i}].slug invalid: ${JSON.stringify(ins.slug)}`)
      continue
    }
    if (insurerSlugs.has(ins.slug)) errors.push(`insurers[${i}].slug duplicate: "${ins.slug}"`)
    insurerSlugs.add(ins.slug)

    if (typeof ins.name !== 'string' || !ins.name) errors.push(`insurers[${i}].name missing`)
    if (!VALID_SOURCES.includes(ins.source)) {
      errors.push(`insurers[${i}].source invalid: ${JSON.stringify(ins.source)}`)
    }
    if (typeof ins.logoPath === 'string' && !(await fileExists(join(ROOT, ins.logoPath)))) {
      errors.push(`insurers[${i}].logoPath file missing: ${ins.logoPath}`)
    }
  }

  const modelKeys = new Set<string>()
  for (let i = 0; i < models.length; i++) {
    const m = models[i]!
    if (typeof m.brandSlug !== 'string' || !brandSlugs.has(m.brandSlug)) {
      errors.push(`models[${i}].brandSlug unknown: ${JSON.stringify(m.brandSlug)}`)
    }
    if (typeof m.slug !== 'string' || !SLUG_RE.test(m.slug)) {
      errors.push(`models[${i}].slug invalid: ${JSON.stringify(m.slug)}`)
      continue
    }
    const key = `${m.brandSlug}/${m.slug}`
    if (modelKeys.has(key)) errors.push(`models[${i}] duplicate: "${key}"`)
    modelKeys.add(key)

    if (typeof m.name !== 'string' || !m.name) errors.push(`models[${i}].name missing`)
    if (!VALID_SOURCES.includes(m.source)) {
      errors.push(`models[${i}].source invalid: ${JSON.stringify(m.source)}`)
    }
    if (typeof m.imagePath === 'string' && !(await fileExists(join(ROOT, m.imagePath)))) {
      errors.push(`models[${i}].imagePath file missing: ${m.imagePath}`)
    }
  }

  if (errors.length > 0) {
    for (const e of errors) console.error(`[error] ${e}`)
    process.exit(1)
  }

  console.log(`[ok] ${brands.length} brands, ${models.length} models, ${insurers.length} insurers — catalog valid`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
