/**
 * Curated list of brands and models the catalog should contain.
 *
 * `pnpm run hydrate` adds any entry missing from data/brands.json and data/models.json
 * (with no image yet) and then fetches the images. It never removes existing entries.
 *
 * - Brand with `models`: common in Argentina, the listed models get a photo.
 * - Brand without `models`: logo only (less common brands, no model photos).
 * - `wikidataQuery`: optional search term when the brand name alone does not find
 *   the manufacturer on Wikidata (e.g. "RAM" -> "Ram Trucks").
 */

export interface SeedBrand {
  name: string
  wikidataQuery?: string
  models?: string[]
}

export const CATALOG_SEED: SeedBrand[] = [
  // --- brands with model photos ---------------------------------------------
  { name: 'Ford', models: ['Ranger', 'EcoSport', 'Ka', 'Focus', 'Territory', 'Maverick', 'Fiesta', 'Bronco'] },
  { name: 'Chevrolet', models: ['Onix', 'Tracker', 'S10', 'Cruze', 'Spin', 'Captiva', 'Equinox'] },
  { name: 'Fiat', models: ['Cronos', 'Strada', 'Argo', 'Pulse', 'Mobi', 'Palio', 'Siena', 'Toro'] },
  { name: 'Volkswagen', models: ['Amarok', 'Gol', 'Polo', 'T-Cross', 'Virtus', 'Taos', 'Vento', 'Up'] },
  { name: 'Renault', models: ['Duster', 'Kwid', 'Oroch', 'Sandero', 'Kangoo', 'Koleos', 'Logan', 'Stepway'] },
  { name: 'Toyota', models: ['Corolla Cross', 'Hilux', 'SW4', 'RAV4', 'Corolla', 'Yaris', 'Etios', 'GR86'] },
  { name: 'Peugeot', models: ['208', '308', '2008', '3008', '5008', 'Partner'] },
  { name: 'Citroen', models: ['C3', 'C4', 'C4 Cactus', 'Berlingo', 'C5 Aircross'] },
  { name: 'Honda', models: ['HR-V', 'CR-V', 'Civic', 'Fit', 'City', 'WR-V'] },
  {
    name: 'Nissan',
    models: ['Kicks', 'Frontier', 'X-Trail', 'Versa', 'March', 'Sentra', 'Tiida', 'Note', 'Leaf', 'Pathfinder', 'Murano', 'Patrol'],
  },

  // --- logo only ------------------------------------------------------------
  { name: 'Audi' },
  { name: 'BMW' },
  { name: 'Mercedes-Benz' },
  { name: 'Jeep' },
  { name: 'RAM', wikidataQuery: 'Ram Trucks' },
  { name: 'Dodge' },
  { name: 'Kia' },
  { name: 'Hyundai' },
  { name: 'Suzuki' },
  { name: 'Mitsubishi', wikidataQuery: 'Mitsubishi Motors' },
  { name: 'Chery' },
  { name: 'DS', wikidataQuery: 'DS Automobiles' },
  { name: 'Iveco' },
  { name: 'Chrysler' },
  { name: 'Dacia' },
  { name: 'Daewoo', wikidataQuery: 'Daewoo Motors' },
  { name: 'Alfa Romeo' },
  { name: 'ARO', wikidataQuery: 'ARO (automobile manufacturer)' },
  { name: 'Asia', wikidataQuery: 'Asia Motors' },

  // --- motorcycles, logo only (Honda, Suzuki and BMW reuse the brand above) -
  { name: 'Yamaha', wikidataQuery: 'Yamaha Motor Company' },
  { name: 'Kawasaki', wikidataQuery: 'Kawasaki motorcycles' },
  { name: 'Motomel' },
  { name: 'Zanella' },
  { name: 'Corven' },
  { name: 'Gilera' },
  { name: 'Keller' },
  { name: 'Bajaj', wikidataQuery: 'Bajaj Auto' },
  { name: 'TVS', wikidataQuery: 'TVS Motor Company' },
  { name: 'KTM' },
  { name: 'Benelli' },
  { name: 'Royal Enfield' },
  { name: 'Harley-Davidson' },
  { name: 'Ducati' },
  { name: 'Triumph', wikidataQuery: 'Triumph Motorcycles' },
  { name: 'Kymco' },
  { name: 'Beta', wikidataQuery: 'Beta Motor' },

  // --- trucks, logo only (Mercedes-Benz, Ford, Volkswagen and Iveco above) --
  { name: 'Scania' },
  { name: 'Volvo', wikidataQuery: 'Volvo Trucks' },
  { name: 'MAN', wikidataQuery: 'MAN Truck & Bus' },
  { name: 'Agrale' },
  { name: 'Foton', wikidataQuery: 'Foton Motor' },
  { name: 'Hino', wikidataQuery: 'Hino Motors' },
  { name: 'DAF', wikidataQuery: 'DAF Trucks' },
  { name: 'International', wikidataQuery: 'International Motors' },
  { name: 'JAC', wikidataQuery: 'JAC Motors' },
]

/**
 * Insurance companies (logo only), stored in data/insurers.json.
 * Common third-party car insurers in Argentina.
 */
export interface SeedInsurer {
  name: string
  wikidataQuery?: string
}

export const INSURER_SEED: SeedInsurer[] = [
  { name: 'La Caja', wikidataQuery: 'La Caja de Ahorro y Seguro' },
  { name: 'Sancor Seguros' },
  { name: 'Federación Patronal' },
  { name: 'San Cristóbal Seguros' },
  { name: 'Rivadavia Seguros' },
  { name: 'La Segunda', wikidataQuery: 'La Segunda Seguros' },
  { name: 'Mapfre' },
  { name: 'Allianz' },
  { name: 'Zurich', wikidataQuery: 'Zurich Insurance Group' },
  { name: 'Mercantil Andina' },
  { name: 'Provincia Seguros' },
  { name: 'Río Uruguay Seguros' },
  { name: 'Galicia Seguros' },
  { name: 'Nación Seguros' },
  { name: 'Meridional Seguros' },
  { name: 'Experta Seguros' },
  { name: 'Integrity Seguros' },
  { name: 'Orbis Seguros' },
  { name: 'ATM Seguros' },
  { name: 'Cooperación Seguros' },
  { name: 'Boston Seguros', wikidataQuery: 'Boston Compañía Argentina de Seguros' },
  { name: 'Sura', wikidataQuery: 'Seguros Sura' },
]
