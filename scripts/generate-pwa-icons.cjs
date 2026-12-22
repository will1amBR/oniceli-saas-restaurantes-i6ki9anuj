#!/usr/bin/env node
/* Gera os PNGs de ícone/og do Oniceli a partir da geometria exata do logo
 * public/oniceli-logo.svg (quadrado com gradiente esmeralda→teal, anel, ponto e barra).
 * Uso: node scripts/generate-pwa-icons.cjs
 * Os PNGs gerados são commitados em public/ — este script não roda no build. */
const fs = require('node:fs')
const path = require('node:path')
const { deflateSync } = require('node:zlib')

const EMERALD = [16, 185, 129] // #10b981
const TEAL = [13, 148, 136] // #0d9488

// ---------- codificação PNG ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0 // filtro None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------- rasterização do logo (espaço do SVG: 64x64) ----------
function insideRoundedSquare(x, y) {
  const r = 14
  const dx = Math.abs(x - 32) - (32 - r)
  const dy = Math.abs(y - 32) - (32 - r)
  if (dx <= 0 && dy <= 0) return true
  const ox = Math.max(dx, 0)
  const oy = Math.max(dy, 0)
  return ox * ox + oy * oy <= r * r
}

// anel (r 14 externo / 8 interno) + ponto (r 4) centrados em (32,28) + barra cápsula y=48
function insideLogoMark(x, y) {
  const dx = x - 32
  const dy = y - 28
  const dc = Math.sqrt(dx * dx + dy * dy)
  if (dc <= 4) return true // ponto
  if (dc <= 14 && dc >= 8) return true // anel
  const bx = Math.min(Math.max(x, 20), 44)
  const bdx = x - bx
  const bdy = y - 48
  return bdx * bdx + bdy * bdy <= 4 // barra com pontas redondas
}

function renderLogo(opts) {
  const { width: W, height: H, scale, centerX, centerY, bleed, ss } = opts
  const ppu = (H / 64) * scale
  const rgba = Buffer.alloc(W * H * 4)
  const w = 1 / (ss * ss)

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const X = px + (sx + 0.5) / ss
          const Y = py + (sy + 0.5) / ss
          const lx = 32 + (X - centerX) / ppu
          const ly = 32 + (Y - centerY) / ppu
          const inBg = bleed || insideRoundedSquare(lx, ly)
          if (!inBg) continue
          const t = Math.min(1, Math.max(0, (X + Y) / (W + H)))
          const mark = insideLogoMark(lx, ly) ? 255 : 0
          r += (mark || EMERALD[0] + (TEAL[0] - EMERALD[0]) * t) * w
          g += (mark || EMERALD[1] + (TEAL[1] - EMERALD[1]) * t) * w
          b += (mark || EMERALD[2] + (TEAL[2] - EMERALD[2]) * t) * w
          a += w
        }
      }
      const i = (py * W + px) * 4
      if (a > 0) {
        rgba[i] = Math.round(r / a)
        rgba[i + 1] = Math.round(g / a)
        rgba[i + 2] = Math.round(b / a)
        rgba[i + 3] = Math.round(a * 255)
      }
    }
  }
  return encodePng(W, H, rgba)
}

const publicDir = path.resolve(__dirname, '..', 'public')
const files = [
  [
    'oniceli-icon-192.png',
    { width: 192, height: 192, scale: 1, centerX: 96, centerY: 96, bleed: false, ss: 3 },
  ],
  [
    'oniceli-icon-512.png',
    { width: 512, height: 512, scale: 1, centerX: 256, centerY: 256, bleed: false, ss: 3 },
  ],
  [
    'oniceli-icon-maskable-192.png',
    { width: 192, height: 192, scale: 0.72, centerX: 96, centerY: 96, bleed: true, ss: 3 },
  ],
  [
    'oniceli-icon-maskable-512.png',
    { width: 512, height: 512, scale: 0.72, centerX: 256, centerY: 256, bleed: true, ss: 3 },
  ],
  [
    'apple-touch-icon.png',
    { width: 180, height: 180, scale: 0.78, centerX: 90, centerY: 90, bleed: true, ss: 3 },
  ],
  [
    'og-image.png',
    { width: 1200, height: 630, scale: 0.45, centerX: 600, centerY: 315, bleed: true, ss: 2 },
  ],
]
for (const [name, opts] of files) {
  fs.writeFileSync(path.join(publicDir, name), renderLogo(opts))
  console.log('gerado:', name)
}
