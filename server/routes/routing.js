import express from 'express'
import { calculateRoute } from '../controllers/routingController.js'

const router = express.Router()

router.post('/', calculateRoute)

export default router