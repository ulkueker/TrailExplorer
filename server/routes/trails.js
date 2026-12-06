import express from 'express'

import {
  getTrails,
  createTrail,
  getTrailById
} from '../controllers/trailController.js'

const router = express.Router()

router.get('/', getTrails)
router.post('/', createTrail)
router.get('/:id', getTrailById)

export default router