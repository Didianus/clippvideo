// Custom server entry for standalone mode
// This ensures uploads, outputs, and db directories are accessible

const { createServer } = require('http')
const { parse } = require('url')
const next = require('next')

const dev = process.env.NODE_ENV !== 'production'
const hostname = '0.0.0.0'
const port = parseInt(process.env.PORT || '3000', 10)

// When using standalone output, the server is in .next/standalone/server.js
// We need to make sure the working directory is correct
const path = require('path')
const fs = require('fs')

// Ensure required directories exist
const dirs = ['uploads', 'outputs', 'db']
dirs.forEach(dir => {
  const dirPath = path.join(process.cwd(), dir)
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
    console.log(`[SERVER] Created directory: ${dirPath}`)
  }
})

// Ensure database file exists
const dbPath = path.join(process.cwd(), 'db', 'custom.db')
if (!fs.existsSync(dbPath)) {
  // Create empty file
  fs.writeFileSync(dbPath, '')
  console.log(`[SERVER] Created database file: ${dbPath}`)
}

console.log(`[SERVER] Starting ClipCraft on ${hostname}:${port}`)
console.log(`[SERVER] CWD: ${process.cwd()}`)
console.log(`[SERVER] NODE_ENV: ${process.env.NODE_ENV}`)
