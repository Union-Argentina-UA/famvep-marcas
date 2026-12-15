# famvep-autos

Catalogo estatico de imagenes de marcas y modelos de vehiculos. Pensado para ser consumido por famvep-app via `raw.githubusercontent.com`, sin servidor.

## Estructura

```
data/
  brands.json     # marcas (lookup por id o slug)
  models.json     # modelos (lookup por brandSlug + slug)
images/
  brands/         # logos (svg/png)
  models/         # fotos por marca: images/models/<brandSlug>/<modelSlug>.jpg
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
  "logoPath": "images/brands/ford.svg",    // null si todavia no hay imagen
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

## Consumo desde famvep-app

URLs publicas (CDN de GitHub, sin auth):

```
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-autos/main/data/brands.json
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-autos/main/data/models.json
https://raw.githubusercontent.com/Union-Argentina-UA/famvep-autos/main/images/brands/ford.svg
```

## Subir una imagen manualmente

Tres opciones, de mas simple a mas tecnica:

1. **GitHub Action `add-image`** (cuando este creada): Actions -> "Add image" -> Run workflow -> ingresar brand/model/url.
2. **Pull request**: agregar el archivo en `images/...`, actualizar el JSON correspondiente con `source: "manual"`, abrir PR.
3. **Push directo** al main (solo mantainers).

Las entradas con `source: "manual"` nunca son pisadas por la hidratacion automatica.

## Setup local

```bash
pnpm install
pnpm run hydrate     # corre fetch-wikipedia (cuando este implementado)
pnpm run validate    # valida schema de los JSON
```
