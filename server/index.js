import process from 'node:process'


import routingRoutes from './routes/routing.js'
import trailRoutes from './routes/trails.js'
import userRoutes from './routes/users.js'
import favoriteRoutes from './routes/favorites.js'

import express from 'express'
import cors from 'cors'
import db from './database/db.js'

// ==========================================
// TRAILEXPLORER BACKEND SERVER
// ==========================================

const app = express()
const PORT = 3001

// ==========================================
// CORS YAPILANDIRMASI
// ==========================================

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174'
  ]
}))

// ==========================================
// JSON YAPILANDIRMASI
// ==========================================

app.use(express.json({
  limit: '12mb'
}))

// ==========================================
// API ROUTES
// ==========================================

app.use('/api/users', userRoutes)

app.use('/api/trails', trailRoutes)

app.use('/api/routing', routingRoutes)

app.use('/api/favorites', favoriteRoutes)

// ==========================================
// ANA ENDPOINT
// ==========================================

app.get('/', (req, res) => {

  res.json({
    message: 'TrailExplorer Backend çalışıyor!'
  })

})

// ==========================================
// SUNUCU SAĞLIK KONTROLÜ
// ==========================================

app.get('/api/health', (req, res) => {

  res.json({
    status: 'success',
    application: 'TrailExplorer',
    server: 'online'
  })

})

// ==========================================
// VERİTABANI KONTROLÜ
// ==========================================

app.get('/api/database', (req, res) => {

  const tables = db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all()

  res.json({
    status: 'success',
    message: 'Veri tabanı çalışıyor.',
    tables: tables.map(
      table => table.name
    )
  })

})

// ==========================================
// BACKEND SUNUCUSUNU BAŞLAT
// ==========================================

const server = app.listen(
  PORT,
  '127.0.0.1',
  (error) => {

    if (error) {

      console.error(
        'Sunucu başlatılamadı:',
        error
      )

      process.exitCode = 1

      return
    }

    console.log('================================')
    console.log('TrailExplorer Backend')
    console.log(`Sunucu: http://127.0.0.1:${PORT}`)
    console.log('Sunucu başarıyla başlatıldı.')
    console.log('================================')

  }
)

// ==========================================
// SUNUCU HATA YÖNETİMİ
// ==========================================

server.on('error', (error) => {

  console.error(
    'Sunucu hatası:',
    error.code
  )

  console.error(
    'Hata açıklaması:',
    error.message
  )

  process.exitCode = 1

})

// ==========================================
// SUNUCU KAPANMA KONTROLÜ
// ==========================================

server.on('close', () => {

  console.log(
    'Backend sunucusu kapatıldı.'
  )

})
