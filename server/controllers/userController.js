import db from '../database/db.js'
import { randomUUID } from 'node:crypto'

export function createUser(req, res) {
  try {
    const id = randomUUID()

    const displayName = `Misafir-${id.slice(0, 8)}`

    db.prepare(`
      INSERT INTO users (id, display_name)
      VALUES (?, ?)
    `).run(id, displayName)

    res.status(201).json({
      success: true,
      user: {
        id: id,
        display_name: displayName
      }
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      success: false,
      message: 'Kullanıcı oluşturulamadı.'
    })
  }
}