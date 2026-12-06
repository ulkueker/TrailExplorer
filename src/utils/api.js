const API_URL = 'http://localhost:3001/api'

async function request(path, options = {}) {
  const response = await fetch(
    `${API_URL}${path}`,
    options
  )

  const data = await response.json()

  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'API hatası')
  }

  return data
}

// Anonim kullanıcı oluştur
export async function createAnonymousUser() {
  return request('/users', {
    method: 'POST'
  })
}

// Yayınlanan rotaları getir
export async function getTrails() {
  return request('/trails')
}

// Rota detaylarını getir
export async function getTrailById(id) {
  return request(`/trails/${id}`)
}

// Yeni yürüyüş kaydet
export async function saveTrail(trailData) {
  return request('/trails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(trailData)
  })
}

// Yürüyüş güzergâhı hesapla
export async function calculateRoute(
  start,
  end,
  options = {}
) {

  const {
    waypoints = [],
    profile = 'foot-hiking',
    preference = 'recommended',
    signal
  } = options

  return request('/routing', {

    method: 'POST',

    headers: {
      'Content-Type': 'application/json'
    },

    body: JSON.stringify({

      start,

      end,

      waypoints,

      profile,

      preference

    }),

    signal

  })

}

// ==========================================
// TRAILEXPLORER - FAVORITE API
// ==========================================

// ==========================================
// 1. KULLANICI KİMLİĞİ DOĞRULAMA
// ==========================================

function validateFavoriteUserId(userId) {

  if (
    typeof userId !== 'string' ||
    !userId.trim()
  ) {

    throw new Error(
      'Geçerli kullanıcı kimliği bulunamadı.'
    )

  }

  return encodeURIComponent(
    userId.trim()
  )

}

// ==========================================
// 2. ROTA KİMLİĞİ DOĞRULAMA
// ==========================================

function validateFavoriteTrailId(trailId) {

  const rawId = String(trailId ?? '')

  if (!/^[1-9]\d*$/.test(rawId)) {

    throw new Error(
      'Geçersiz rota kimliği.'
    )

  }

  const id = Number(rawId)

  if (
    !Number.isSafeInteger(id) ||
    id <= 0
  ) {

    throw new Error(
      'Geçersiz rota kimliği.'
    )

  }

  return id

}

// ==========================================
// 3. FAVORI API ISTEKLERI
// ==========================================

async function favoriteRequest(
  endpoint,
  method = 'GET'
) {

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      method,

      headers: {
        Accept: 'application/json'
      }
    }
  )

  let data

  try {

    data = await response.json()

  } catch {

    throw new Error(
      'Favori sunucusundan geçerli yanıt alınamadı.'
    )

  }

  if (
    !response.ok ||
    data.success !== true
  ) {

    throw new Error(
      data.message ||
      `Favori işlemi başarısız: ${response.status}`
    )

  }

  return data

}

// ==========================================
// 4. KULLANICININ FAVORILERINI GETIR
// ==========================================

export async function getFavorites(userId) {

  const safeUserId =
    validateFavoriteUserId(userId)

  const data = await favoriteRequest(
    `/favorites/${safeUserId}`
  )

  if (!Array.isArray(data.favorite_ids)) {

    throw new Error(
      'Favori listesi geçersiz.'
    )

  }

  return data

}

// ==========================================
// 5. ROTAYI FAVORILERE EKLE
// ==========================================

export async function addFavorite(
  userId,
  trailId
) {

  const safeUserId =
    validateFavoriteUserId(userId)

  const safeTrailId =
    validateFavoriteTrailId(trailId)

  return favoriteRequest(
    `/favorites/${safeUserId}/${safeTrailId}`,
    'PUT'
  )

}

// ==========================================
// 6. ROTAYI FAVORILERDEN KALDIR
// ==========================================

export async function removeFavorite(
  userId,
  trailId
) {

  const safeUserId =
    validateFavoriteUserId(userId)

  const safeTrailId =
    validateFavoriteTrailId(trailId)

  return favoriteRequest(
    `/favorites/${safeUserId}/${safeTrailId}`,
    'DELETE'
  )

}
