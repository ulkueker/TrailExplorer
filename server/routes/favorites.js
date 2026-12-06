
import express from 'express'

import {
  getFavorites,
  addFavorite,
  removeFavorite
} from '../controllers/favoriteController.js'

const router = express.Router()

// ==========================================
// TRAILEXPLORER - FAVORITE ROUTES
// ==========================================

// Kullanıcının favorilerini getir

router.get(
  '/:userId',
  getFavorites
)

// Rotayı favorilere ekle

router.put(
  '/:userId/:trailId',
  addFavorite
)

// Rotayı favorilerden kaldır

router.delete(
  '/:userId/:trailId',
  removeFavorite
)

export default router
