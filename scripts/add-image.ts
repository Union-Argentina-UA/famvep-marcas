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

function usage(): never {
  console.error('Usage:')
  console.error('  tsx scripts/add-image.ts brand <slug> <imageUrl> [name]')
  console.error('  tsx scripts/add-image.ts model <brandSlug/modelSlug> <imageUrl> [name]')
  process.exit(1)
}

/**
 * Downloads an image, converts it to webp, resizes it if necessary and saves it.
 */
async function processAndSaveImage(url: string, destPath: string): Promise<void> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`)
  
  const arrayBuffer = await res.arrayBuffer()
  const inputBuffer = Buffer.from(arrayBuffer)

  await mkdir(dirname(destPath), { recursive: true })

  // Forzar .webp, redimensionar a max 800px y optimizar
  await sharp(inputBuffer)
    .resize({ width: 800, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toFile(destPath)
}

async function addBrand(slug: string, url: string, name: string): Promise<void> {
  const brands: Brand[] = JSON.parse(await readFile(BRANDS_FILE, 'utf-8'))
  const idx = brands.findIndex((b) => b.slug === slug)
  
  // Siempre usamos extensión .webp
  const destRel = `images/brands/${slug}.webp`

  await processAndSaveImage(url, join(ROOT, destRel))

  if (idx === -1) {
    if (!name) {
      throw new Error(`Brand "${slug}" no esta en brands.json — el campo name es obligatorio para crearla`)
    }
    brands.push({ id: null, slug, name, logoPath: destRel, source: 'manual' })
  } else {
    brands[idx]!.logoPath = destRel
    brands[idx]!.source = 'manual'
    if (name) brands[idx]!.name = name
  }

  await writeFile(BRANDS_FILE, JSON.stringify(brands, null, 2) + '\n')
  console.log(`brand ${slug} -> ${destRel} (converted to webp)`)
}

async function addModel(slugPath: string, url: string, name: string): Promise<void> {
  const [brandSlug, modelSlug] = slugPath.split('/')
  if (!brandSlug || !modelSlug) {
    throw new Error('El slug del modelo debe tener formato brandSlug/modelSlug (ej: ford/focus)')
  }

  const models: Model[] = JSON.parse(await readFile(MODELS_FILE, 'utf-8'))
  const idx = models.findIndex((m) => m.brandSlug === brandSlug && m.slug === modelSlug)
  
  // Siempre usamos extensión .webp
  const destRel = `images/models/${brandSlug}/${modelSlug}.webp`

  await processAndSaveImage(url, join(ROOT, destRel))

  if (idx === -1) {
    if (!name) {
      throw new Error(`Model "${slugPath}" no esta en models.json — el campo name es obligatorio para crearlo`)
    }
    models.push({
      brandSlug,
      slug: modelSlug,
      name,
      imagePath: destRel,
      source: 'manual',
      year: null,
    })
  } else {
    models[idx]!.imagePath = destRel
    models[idx]!.source = 'manual'
    if (name) models[idx]!.name = name
  }

  await writeFile(MODELS_FILE, JSON.stringify(models, null, 2) + '\n')
  console.log(`model ${slugPath} -> ${destRel} (converted to webp)`)
}

async function main(): Promise<void> {
  const [kind, slug, url, name = ''] = process.argv.slice(2)
  if (!kind || !slug || !url) usage()

  if (kind === 'brand') {
    await addBrand(slug, url, name)
  } else if (kind === 'model') {
    await addModel(slug, url, name)
  } else {
    usage()
  }
}

main().catch((err: Error) => {
  console.error(err.message ?? err)
  process.exit(1)
})
