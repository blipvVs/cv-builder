import { deflateSync } from 'node:zlib'

/**
 * Fixtures for the M1 import stress test.
 *
 * Everything here is generated in Node at runtime so the repo stays small:
 *   - a real 480 px PNG data URL (the schema's photo field),
 *   - a ~5 MB but schema-valid cv-builder JSON document,
 *   - a >15 MB file that must be refused on `File.size` before any parse.
 *
 * None of these values are production data; the names and sentences are made up.
 */

/* ------------------------------------------------------------------ PNG ---- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

/**
 * A 480×480 RGB gradient with a soft diagonal band. Compresses to a few KB —
 * the point is a valid image of the right dimensions, not a photograph.
 */
export function makePhotoDataUrl(size = 480): string {
  const raw = Buffer.alloc(size * (1 + size * 3))
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (1 + size * 3)
    raw[rowStart] = 0 // filter: none
    for (let x = 0; x < size; x += 1) {
      const offset = rowStart + 1 + x * 3
      const band = ((x + y) % 120) < 60 ? 18 : 0
      raw[offset] = Math.min(255, 40 + ((x * 180) / size | 0) + band)
      raw[offset + 1] = Math.min(255, 60 + ((y * 150) / size | 0))
      raw[offset + 2] = Math.min(255, 120 + (((x + y) * 100) / (size * 2) | 0))
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ])

  return `data:image/png;base64,${png.toString('base64')}`
}

/* ----------------------------------------------------------------- JSON ---- */

const PERSONAL = {
  fullName: 'Stress Candidate',
  headline: 'Release Engineer',
  email: 'stress.candidate@example.com',
  phone: '+852 5555 0199',
  location: 'Hong Kong',
  website: 'stress.example.com',
  linkedin: 'linkedin.com/in/stress-candidate',
  github: '',
  photoShape: 'circle',
  photoPosition: 50,
  photoVisible: true,
}

const LINE =
  'Release checklist: typecheck, worker typecheck, build, Playwright smoke, audit, secret scan, deploy dry-run, rollback drill. '

/**
 * A document that is valid under `schemaMigrations.ts` (HTML ≤ 200 000 chars,
 * ≤ 60 sections) and lands just above 5 MB on disk. Its size is reported so
 * the test can say what it actually imported instead of trusting a constant.
 */
export function makeLargeResumeJson(): { buffer: Buffer; bytes: number; photoBytes: number } {
  const photo = makePhotoDataUrl(480)
  const sections = Array.from({ length: 26 }, (_, index) => {
    const body = LINE.repeat(Math.ceil(198_000 / LINE.length)).slice(0, 198_000)
    return {
      id: `stress-section-${index + 1}`,
      type: 'summary',
      title: `Release notes ${index + 1}`,
      visible: true,
      content: `<p>${body}</p>`,
      layout: 'timeline',
      density: 1,
      items: [],
    }
  })

  const payload = {
    app: 'cv-builder',
    schemaVersion: 1,
    exportedAt: '2026-11-24T00:00:00.000Z',
    personal: { ...PERSONAL, photo },
    sections,
    theme: {},
  }

  const buffer = Buffer.from(JSON.stringify(payload))
  return { buffer, bytes: buffer.byteLength, photoBytes: Buffer.byteLength(photo) }
}

/**
 * Valid JSON with a single padding string, deliberately larger than the 15 MB
 * ceiling so the guard must fire on `File.size` (before reading the file).
 */
export function makeOversizeResumeJson(megabytes = 16): Buffer {
  return Buffer.from(
    `{"schemaVersion":1,"personal":{"fullName":"Too Big"},"sections":[{"id":"a"}],"pad":"${'a'.repeat(
      megabytes * 1024 * 1024,
    )}"}`,
  )
}

/** A small, valid resume whose name/body are unique per call. */
export function makeVersionResume(index: number): Buffer {
  const name = `Version ${index}`
  return Buffer.from(
    JSON.stringify({
      app: 'cv-builder',
      schemaVersion: 1,
      personal: {
        ...PERSONAL,
        fullName: name,
        headline: `Release Engineer v${index}`,
        photo: null,
      },
      sections: [
        {
          id: `version-${index}-summary`,
          type: 'summary',
          title: 'Summary',
          visible: true,
          content: `<p>Version ${index} body, kept short on purpose.</p>`,
          layout: 'timeline',
          density: 1,
          items: [],
        },
      ],
      theme: {},
    }),
  )
}
