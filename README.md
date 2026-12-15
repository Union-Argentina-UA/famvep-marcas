# famvep-marcas

Catalogo estatico de imagenes para famvep: logos de marcas de vehiculos (autos, motos y camiones), fotos de modelos y logos de companias de seguros. Pensado para ser consumido por famvep-app via `raw.githubusercontent.com`, sin servidor.

## Estructura

```
data/
  brands.json     # marcas (lookup por id o slug)
  models.json     # modelos (lookup por brandSlug + slug)
  insurers.json   # companias de seguros (lookup por id o slug)
images/
  brands/         # logos de marcas: images/brands/<slug>.webp
  models/         # fotos por marca: images/models/<brandSlug>/<modelSlug>.webp
  insurers/       # logos de aseguradoras: images/insurers/<slug>.webp
scripts/          # hidratacion desde Wikipedia y validacion
.github/workflows/  # CI: hidratacion + upload manual
```

## Contrato de datos

### `data/brands.json`

```json
{
  "id": "12",                              // idmarca del backend FAMVEP (puede ser null)
  "slug": "ford",                          // clave canonica, normalizada
  "name": "Ford",                          // nombre visible
  "logoPath": "images/brands/ford.webp",    // null si todavia no hay imagen
  "source": "wikipedia"                    // "wikipedia" | "manual" | null
}
```

### `data/models.json`

```json
{
  "brandSlug": "ford",                              // referencia a brands.json[].slug
  "slug": "focus",                                  // normalizado: lowercase, sin tildes, sin espacios
  "name": "Focus",                                  // nombre visible
  "imagePath": "images/models/ford/focus.jpg",      // null si todavia no hay imagen
  "source": "wikipedia",                            // "wikipedia" | "manual" | null
  "year": null                                      // opcional, generacion representativa
}
```

### `data/insurers.json`

```json
{
  "id": null,                                          // idcompaniaseguros del backend FAMVEP (puede ser null)
  "slug": "sancor-seguros",                            // clave canonica, normalizada
  "name": "Sancor Seguros",                            // nombre visible
  "logoPath": "images/insurers/sancor-seguros.webp",   // null si todavia no hay imagen
  "source": "manual"                                   // "wikipedia" | "manual" | null
}
```

## Consumo desde famvep-app

URLs publicas (CDN de GitHub, sin auth):

```
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-marcas/main/data/brands.json
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-marcas/main/data/models.json
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-marcas/main/images/brands/ford.webp
```

## Agregar marcas y modelos

La lista curada vive en `scripts/catalog-seed.ts`. `pnpm run hydrate` agrega al JSON lo que falte (sin imagen) y despues busca las imagenes. Nunca borra entradas existentes.

- Marca **con** `models`: marca comun en Argentina, se traen fotos de esos modelos.
- Marca **sin** `models`: solo logo (marcas menos comunes como BMW, RAM o DS).
- Las aseguradoras van en `INSURER_SEED` (siempre solo logo).
- `wikidataQuery` (opcional): termino de busqueda cuando el nombre solo no encuentra al fabricante en Wikidata (ej. `RAM` -> `Ram Trucks`).

```ts
{ name: 'Nissan', models: ['Kicks', 'Frontier', 'Tiida'] }, // logo + fotos
{ name: 'RAM', wikidataQuery: 'Ram Trucks' },              // solo logo
```

## Subir una imagen manualmente

Tres opciones, de mas simple a mas tecnica:

1. **GitHub Action `add-image`**: Actions -> "Add image (manual)" -> Run workflow -> elegir brand/model/insurer, slug y url. Sirve para lo que Wikidata no tiene (ej. la mayoria de las aseguradoras argentinas).
2. **Pull request**: agregar el archivo en `images/...`, actualizar el JSON correspondiente con `source: "manual"`, abrir PR.
3. **Push directo** al main (solo mantainers).

Las entradas con `source: "manual"` nunca son pisadas por la hidratacion automatica.

## Setup local

```bash
pnpm install         # requiere pnpm 12 (ver packageManager en package.json)
pnpm run hydrate     # sincroniza catalog-seed.ts y descarga imagenes
pnpm run validate    # valida schema de los JSON
```
