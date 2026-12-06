import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const mapData = JSON.parse(
  await readFile(
    'public/offline-maps/gelidonya.geojson',
    'utf8'
  )
)

const bounds = mapData.metadata.requestedBounds

// ==========================================
// CULTURAL POI DEFINITIONS
// ==========================================

const definitions = [

  {
    id: 'korsan-viewpoint',

    osmId: 1463626508,

    osmType: 'node',

    name: 'Korsan Koyu - Seyir Noktası',

    category: 'nature',

    categoryLabel: 'Doğal güzellik',

    triggerRadius: 75,

    exitRadius: 110,

    audioFile: '/audio/korsan-viewpoint.wav',

    narration:
      'Korsan Koyu çevresindeki seyir noktalarından birine yaklaşıyorsunuz. Akdeniz kıyılarının doğal güzelliklerini keşfetmek için kısa bir mola verebilirsiniz. Güvenli patikalardan ayrılmamaya özen gösterin.',

    sources: [
      'OpenStreetMap: node 1463626508'
    ]
  },

  {
    id: 'lycian-viewpoint',

    osmId: 8143851917,

    osmType: 'node',

    name: 'Likya Yolu - Manzara Noktası',

    category: 'nature',

    categoryLabel: 'Doğal güzellik',

    triggerRadius: 60,

    exitRadius: 90,

    audioFile: '/audio/lycian-viewpoint.wav',

    narration:
      'Likya Yolu üzerindeki bir manzara noktasına yaklaşıyorsunuz. Bu yürüyüş güzergâhı Akdeniz kıyılarındaki doğal alanları ve tarihî yerleşimleri birbirine bağlar.',

    sources: [
      'https://antalya.bel.tr/tr/likya-yolu'
    ]
  },

  {
    id: 'lycian-information',

    osmId: 2300108069,

    osmType: 'node',

    name: 'Likya Yolu - Bilgilendirme Noktası',

    category: 'culture',

    categoryLabel: 'Kültürel rota',

    triggerRadius: 60,

    exitRadius: 90,

    audioFile: '/audio/lycian-information.wav',

    narration:
      'Adını antik Likya uygarlığından alan Likya Yolu, Anadolu’nun eski yollarını tanıtmayı ve korumayı amaçlayan bir kültür rotasıdır. Güzergâh boyunca antik kentler, tarihî yapılar ve doğal güzellikler bulunmaktadır.',

    sources: [
      'https://www.kulturportali.gov.tr/portal/likya-yolu',
      'https://antalya.bel.tr/tr/likya-yolu'
    ]
  },

  {
    id: 'gelidonya-lighthouse',

    osmId: 220943108,

    osmType: 'way',

    name: 'Gelidonya Feneri',

    category: 'heritage',

    categoryLabel: 'Tarihî yapı',

    triggerRadius: 100,

    exitRadius: 140,

    audioFile: '/audio/gelidonya-lighthouse.wav',

    narration:
      'Gelidonya Feneri’ne yaklaşıyorsunuz. Taşlıkburnu Feneri olarak da bilinen bu yapı, 1936 yılında hizmete girmiştir. Akdeniz’de seyreden gemilere yol gösteren fener, Beydağları Sahil Milli Parkı içerisinde bulunmaktadır. Fener ve fener görevlisinin binası kültürel miras olarak korunmaktadır.',

    sources: [
      'https://www.kiyiemniyeti.gov.tr/yer-detay/450/TASLIKBURNU-FENERI?lang=2',
      'https://www.kulturportali.gov.tr/turkiye/antalya/gezilecekyer/gelidonya-feneri-',
      'https://www.aa.com.tr/tr/kultur/gelidonya-feneri-denizcilere-isik-olmayi-surduruyor/3806193'
    ]
  }

]

// ==========================================
// VALIDATE COORDINATES
// ==========================================

function isValidCoordinate(point) {

  return (

    Array.isArray(point) &&

    point.length >= 2 &&

    Number.isFinite(point[0]) &&

    Number.isFinite(point[1]) &&

    Math.abs(point[0]) <= 180 &&

    Math.abs(point[1]) <= 90

  )

}

// ==========================================
// GET POINT OR APPROXIMATE POLYGON CENTER
// ==========================================

function getLocation(feature) {

  const geometry = feature.geometry

  if (geometry.type === 'Point') {

    assert.ok(
      isValidCoordinate(geometry.coordinates)
    )

    return {
      longitude: geometry.coordinates[0],
      latitude: geometry.coordinates[1],
      locationMethod: 'osm-point'
    }

  }

  if (geometry.type !== 'Polygon') {

    throw new Error(
      `Unsupported geometry: ${geometry.type}`
    )

  }

  const ring = geometry.coordinates[0]

  assert.ok(
    Array.isArray(ring) &&
    ring.length >= 4 &&
    ring.every(isValidCoordinate)
  )

  const first = ring[0]

  const last = ring.at(-1)

  const vertices =

    first[0] === last[0] &&
    first[1] === last[1]

      ? ring.slice(0, -1)

      : ring

  const longitude = vertices.reduce(

    (total, point) => total + point[0],

    0

  ) / vertices.length

  const latitude = vertices.reduce(

    (total, point) => total + point[1],

    0

  ) / vertices.length

  return {

    latitude,

    longitude,

    locationMethod: 'approximate-polygon-center'

  }

}

// ==========================================
// CREATE CULTURAL POI DATASET
// ==========================================

const pois = definitions.map(definition => {

  const feature = mapData.features.find(item =>

    item.properties?.osmId === definition.osmId &&

    item.properties?.osmType === definition.osmType

  )

  assert.ok(
    feature,
    `Missing OSM feature: ${definition.osmId}`
  )

  const location = getLocation(feature)

  assert.ok(

    location.latitude >= bounds.south &&

    location.latitude <= bounds.north &&

    location.longitude >= bounds.west &&

    location.longitude <= bounds.east,

    `POI outside region: ${definition.id}`

  )

  assert.ok(
    definition.exitRadius > definition.triggerRadius
  )

  return {

    ...definition,

    ...location,

    coordinates: [

      location.latitude,

      location.longitude

    ],

    regionId: 'gelidonya',

    coordinateSource: 'OpenStreetMap',

    audioReady: false

  }

})

assert.equal(
  new Set(pois.map(poi => poi.id)).size,
  pois.length
)

assert.equal(pois.length, 4)

// ==========================================
// EXPORT JAVASCRIPT MODULE
// ==========================================

const output =

  '// Generated cultural POI dataset\n' +

  '// Coordinate source: OpenStreetMap (ODbL)\n\n' +

  'export const culturalPois = ' +

  JSON.stringify(pois, null, 2) +

  '\n'

await writeFile(

  'src/data/culturalPois.js',

  output,

  {

    encoding: 'utf8',

    flag: 'wx'

  }

)

console.log('')
console.log('CULTURAL POI DATASET')

console.table(

  pois.map(poi => ({

    id: poi.id,

    latitude: poi.latitude.toFixed(7),

    longitude: poi.longitude.toFixed(7),

    trigger_m: poi.triggerRadius,

    exit_m: poi.exitRadius,

    audio_ready: poi.audioReady

  }))

)

console.log('Total POIs:', pois.length)

console.log('Unique POI IDs: PASSED')

console.log('Region bounds validation: PASSED')

console.log('OSM coordinate validation: PASSED')

console.log('CULTURAL POI DATASET GENERATED')