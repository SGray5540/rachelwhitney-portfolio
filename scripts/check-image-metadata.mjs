#!/usr/bin/env node
/**
 * Fails if any committed image contains GPS location data.
 *
 * Phone and camera photos record where they were taken in hidden EXIF metadata.
 * The published site strips it, but original files committed to git keep it,
 * and a public repo would leak those coordinates. Run in CI on every push.
 *
 * Fix a flagged file with:   exiftool -all= -overwrite_original <file>
 *
 * No dependencies: this reads the EXIF block directly. Supports JPEG, PNG, WebP
 * and TIFF; HEIC/HEIF (iPhone originals) are rejected outright, convert them first.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const IMAGE = /\.(jpe?g|png|webp|tiff?|heic|heif)$/i
const GPS_TAG = 0x8825

// Tracked files plus new ones not yet committed (respecting .gitignore), minus deleted ones.
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0')
  .filter((f) => IMAGE.test(f) && existsSync(f))

/** Finds the TIFF structure that holds EXIF data, wherever the format keeps it. */
function findTiff(buf) {
  if (buf.subarray(0, 2).toString('latin1') === 'II' || buf.subarray(0, 2).toString('latin1') === 'MM') return buf
  const exifHeader = buf.indexOf(Buffer.from('Exif\0\0', 'latin1'))
  if (exifHeader !== -1) return buf.subarray(exifHeader + 6) // JPEG APP1, WebP EXIF chunk
  const png = buf.indexOf(Buffer.from('eXIf', 'latin1'))
  if (png !== -1) return buf.subarray(png + 4) // PNG eXIf chunk
  return null
}

/** True if the first image directory (IFD0) has a pointer to GPS data. */
function hasGps(tiff) {
  if (!tiff || tiff.length < 8) return false
  const le = tiff.subarray(0, 2).toString('latin1') === 'II'
  const u16 = (o) => (le ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o))
  const u32 = (o) => (le ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o))
  try {
    const ifd = u32(4)
    const count = u16(ifd)
    for (let i = 0; i < count; i++) if (u16(ifd + 2 + i * 12) === GPS_TAG) return true
  } catch {
    return false // truncated or not really EXIF
  }
  return false
}

const problems = []
for (const file of files) {
  if (/\.hei[cf]$/i.test(file)) {
    problems.push(`${file}: HEIC/HEIF original. Convert to JPEG and strip metadata before committing.`)
    continue
  }
  if (hasGps(findTiff(readFileSync(file)))) problems.push(`${file}: contains GPS location data`)
}

if (problems.length) {
  console.error('Image metadata check FAILED:\n')
  for (const p of problems) console.error(`  ✗ ${p}`)
  console.error('\nStrip it with:  exiftool -all= -overwrite_original <file>')
  process.exit(1)
}
console.log(`Image metadata check passed: ${files.length} images, no GPS data.`)
