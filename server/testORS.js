import process from 'node:process'

import 'dotenv/config'

const API_KEY = process.env.ORS_API_KEY

async function testORS() {
  try {
    const response = await fetch(
  'https://api.heigit.org/openrouteservice/v2/directions/foot-hiking/geojson',
  {
    method: 'POST',
    headers: {
      Authorization: API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      coordinates: [
        [30.7005, 36.8841],
        [30.7050, 36.8870]
      ],
      elevation: true
    })
  }
)
    const rawData = await response.text()

console.log('HTTP Status:', response.status)
console.log('Response URL:', response.url)
console.log('Content-Type:', response.headers.get('content-type'))

console.log('Sunucu yaniti:')
console.log(rawData.slice(0, 1500))

if (!response.ok) {
  console.error('API istegi basarisiz.')
  return
}

if (!response.headers.get('content-type')?.includes('json')) {
  console.error('Sunucu JSON yerine farkli bir icerik dondurdu.')
  return
}

const data = JSON.parse(rawData)

    if (!response.ok) {
      console.error('API Hatasi:', response.status)
      console.error(data)
      return
    }

    const route = data.features[0]
    const summary = route.properties.summary

    console.log('================================')
    console.log('OpenRouteService baglantisi basarili!')
    console.log('================================')

    console.log(
      'Mesafe:',
      (summary.distance / 1000).toFixed(2),
      'km'
    )

    console.log(
      'Sure:',
      Math.round(summary.duration / 60),
      'dakika'
    )

    console.log(
      'Koordinat sayisi:',
      route.geometry.coordinates.length
    )

    console.log(
      'Toplam yukselis:',
      route.properties.ascent,
      'metre'
    )

    console.log('Ilk 5 koordinat:')

    console.log(
      route.geometry.coordinates.slice(0, 5)
    )

  } catch (error) {
    console.error('Baglanti hatasi:', error.message)
  }
}

testORS()