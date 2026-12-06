
import * as database from '../database/db.js'

const db = database.default ?? database.db

// ==========================================
// TRAILEXPLORER - FAVORITE CONTROLLER
// ==========================================

// Kullanıcı kontrolü

function userExists(userId) {

  return Boolean(
    db.prepare(`
      SELECT id
      FROM users
      WHERE id = ?
    `).get(userId)
  )
}

// Rota kontrolü

function trailExists(trailId) {

  return Boolean(
    db.prepare(`
      SELECT id
      FROM trails
      WHERE id = ?
    `).get(trailId)
  )
}

// Rota kimliğini doğrula

function normalizeTrailId(value) {

  if (!/^[1-9]\d*$/.test(String(value))) {
    return null
  }

  const id = Number(value)

  return Number.isSafeInteger(id)
    ? id
    : null
}

// ==========================================
// 1. KULLANICININ FAVORİLERİNİ GETİR
// ==========================================

export function getFavorites(req, res) {

  try {

    const userId = req.params.userId

    if (!userExists(userId)) {

      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      })
    }

    const favorites = db.prepare(`
      SELECT
        trail_id,
        created_at
      FROM favorites
      WHERE user_id = ?
      ORDER BY created_at DESC, trail_id DESC
    `).all(userId)

    return res.status(200).json({

      success: true,

      user_id: userId,

      count: favorites.length,

      favorite_ids: favorites.map(
        favorite => favorite.trail_id
      ),

      favorites

    })

  } catch (error) {

    console.error(
      'Get favorites error:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Favoriler yüklenemedi.'
    })
  }
}

// ==========================================
// 2. ROTAYI FAVORİLERE EKLE
// ==========================================

export function addFavorite(req, res) {

  try {

    const userId = req.params.userId

    const trailId = normalizeTrailId(
      req.params.trailId
    )

    if (trailId === null) {

      return res.status(400).json({
        success: false,
        message: 'Geçersiz rota kimliği.'
      })
    }

    if (!userExists(userId)) {

      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      })
    }

    if (!trailExists(trailId)) {

      return res.status(404).json({
        success: false,
        message: 'Rota bulunamadı.'
      })
    }

    const result = db.prepare(`
      INSERT INTO favorites (
        user_id,
        trail_id
      )
      VALUES (?, ?)
      ON CONFLICT(user_id, trail_id)
      DO NOTHING
    `).run(userId, trailId)

    const created = Number(
      result.changes
    ) > 0

    return res.status(created ? 201 : 200).json({

      success: true,

      message: created
        ? 'Rota favorilere eklendi.'
        : 'Rota zaten favorilerde bulunuyor.',

      user_id: userId,

      trail_id: trailId,

      is_favorite: true,

      created

    })

  } catch (error) {

    console.error(
      'Add favorite error:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Rota favorilere eklenemedi.'
    })
  }
}

// ==========================================
// 3. ROTAYI FAVORİLERDEN KALDIR
// ==========================================

export function removeFavorite(req, res) {

  try {

    const userId = req.params.userId

    const trailId = normalizeTrailId(
      req.params.trailId
    )

    if (trailId === null) {

      return res.status(400).json({
        success: false,
        message: 'Geçersiz rota kimliği.'
      })
    }

    if (!userExists(userId)) {

      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      })
    }

    const result = db.prepare(`
      DELETE FROM favorites
      WHERE user_id = ?
        AND trail_id = ?
    `).run(userId, trailId)

    const removed = Number(
      result.changes
    ) > 0

    return res.status(200).json({

      success: true,

      message: removed
        ? 'Rota favorilerden kaldırıldı.'
        : 'Rota zaten favorilerde bulunmuyor.',

      user_id: userId,

      trail_id: trailId,

      is_favorite: false,

      removed

    })

  } catch (error) {

    console.error(
      'Remove favorite error:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Rota favorilerden kaldırılamadı.'
    })
  }
}
