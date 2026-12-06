import process from 'node:process'


const API_URL = 'http://localhost:3001/api'

// Başlangıç ve bitiş noktaları
// Koordinat sıralaması: [enlem, boylam]

const trailDefinitions = [
  {
    name: 'Korsan Koyu – Gelidonya Feneri',
    location: 'Kumluca, Antalya',
    category: 'Doğa Yürüyüşü',
    difficulty: 'Orta',
    image: '/images/gelidonya.jpeg',
    description:
      'Likya Yolu üzerinde, Akdeniz manzarası ve tarihi Gelidonya Feneri ile öne çıkan bir yürüyüş rotası. Tek yönlü planlanan güzergâh.',
    start: [36.25464, 30.40622],
    end: [36.21918, 30.40969]
  }
]

// Backend API bağlantısı

async function request(path, options = {}) {
  const response = await fetch(
    `${API_URL}${path}`,
    options
  )

  const data = await response.json()

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `HTTP ${response.status}`
    )
  }

  return data
}

// Ana işlem

async function seedTrails() {
  console.log('================================')
  console.log('TrailExplorer rota aktarimi')
  console.log('================================')

  // Mevcut rotaları kontrol et

  const existingResponse = await request('/trails')
  const existingTrails = existingResponse.trails

  const pendingTrails = trailDefinitions.filter(
    trail => !existingTrails.some(
      existing => existing.name === trail.name
    )
  )

  if (pendingTrails.length === 0) {
    console.log('Aktarilacak yeni rota bulunamadi.')
    return
  }

  // Rotaları kaydedecek anonim kullanıcı

  const userResponse = await request('/users', {
    method: 'POST'
  })

  const userId = userResponse.user.id

  let successCount = 0
  let failedCount = 0

  for (const trail of pendingTrails) {
    try {
      console.log('\nRota hesaplaniyor:')
      console.log(trail.name)

      // OpenRouteService güzergâhını hesapla

      const routingResponse = await request(
        '/routing',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            start: trail.start,
            end: trail.end
          })
        }
      )

      const route = routingResponse.route

      if (!route.coordinates || route.coordinates.length < 2) {
        throw new Error('Gecersiz rota koordinatlari.')
      }

      // Rakım bilgilerini koordinatlarla birleştir

      const coordinates = route.coordinates.map(
        (point, index) => [
          point[0],
          point[1],
          route.elevation_profile?.[index]?.elevation ?? null
        ]
      )

      // Maksimum rakımı hesapla

      const elevations = (
        route.elevation_profile || []
      )
        .map(point => point.elevation)
        .filter(Number.isFinite)

      const maxElevation = elevations.length > 0
        ? Math.max(...elevations)
        : null

      // SQLite veri tabanına kaydedilecek bilgiler

      const trailData = {
        user_id: userId,
        name: trail.name,
        description: trail.description,
        location: trail.location,
        category: trail.category,
        difficulty: trail.difficulty,
        image: trail.image,

        distance: route.distance,
        duration: route.duration,
        elevation_gain: route.elevation_gain ?? 0,
        max_elevation: maxElevation,

        coordinates
      }

      // Rotayı veri tabanına kaydet

      const savedTrail = await request('/trails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(trailData)
      })

      successCount++

      console.log('Rota basariyla kaydedildi!')
      console.log('Rota ID:', savedTrail.trail_id)
      console.log('Mesafe:', route.distance, 'km')
      console.log(
        'Sure:',
        Math.round(route.duration / 60),
        'dakika'
      )
      console.log(
        'Toplam yukselis:',
        route.elevation_gain,
        'm'
      )
      console.log(
        'Toplam inis:',
        route.elevation_loss,
        'm'
      )
      console.log(
        'Maksimum rakim:',
        maxElevation,
        'm'
      )
      console.log(
        'Koordinat sayisi:',
        coordinates.length
      )

    } catch (error) {
      failedCount++
      console.error('Rota aktarilamadi:', trail.name)
      console.error('Hata:', error.message)
    }
  }

  console.log('\n================================')
  console.log('Aktarim tamamlandi.')
  console.log('Basarili:', successCount)
  console.log('Basarisiz:', failedCount)
  console.log('================================')
}

seedTrails().catch(error => {
  console.error('Genel hata:', error.message)
  process.exitCode = 1
})
