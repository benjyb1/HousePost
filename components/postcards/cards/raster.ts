// Browser-only helpers for the card editor: turning a card SVG into the print
// file, and loading the pictures (logo, photo) a card can hold.
//
// On screen a picture is an object URL, so typing doesn't push megabytes of
// data URL through every redraw. The print file is an SVG drawn onto a canvas,
// and an SVG drawn as an image can't load anything from outside itself, so at
// export each picture goes in as a data URL instead.

import { CARD_W, CARD_H } from '../svg-templates/helpers'
import { loadLogoFile } from '../logo/load-logo-file'

/** A picture placed on a card. */
export interface Picture {
  /** Object URL, for the screen. */
  url: string
  blob: Blob
  w: number
  h: number
  /** Where it already lives in storage, when it came from a saved card. */
  stored?: string
}

/** Rasterise a self-contained card SVG to a print-ready PNG at 1819×1311. */
export function svgToPngBlob(svg: string, w = CARD_W, h = CARD_H): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas not supported')
        // White underneath, so anything see-through prints white, not black.
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        canvas.toBlob((out) => (out ? resolve(out) : reject(new Error('Could not draw the card'))), 'image/png')
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not draw the card'))
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not draw the card'))
    }
    img.src = url
  })
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  const header = dataUrl.slice(0, comma)
  const body = dataUrl.slice(comma + 1)
  const mime = header.match(/^data:([^;,]+)/)?.[1] ?? 'application/octet-stream'
  if (/;base64/i.test(header)) {
    const binary = atob(body)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: mime })
  }
  return new Blob([decodeURIComponent(body)], { type: mime })
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Could not read that picture'))
    r.readAsDataURL(blob)
  })
}

function decode(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('We couldn’t read that picture. Try a JPG or PNG.'))
    img.src = url
  })
}

function picture(blob: Blob, w: number, h: number, stored?: string): Picture {
  return { url: URL.createObjectURL(blob), blob, w, h, stored }
}

/** A logo file (PNG, JPG, SVG or the first page of a PDF), as the older editor accepts. */
export async function loadLogo(file: File): Promise<Picture> {
  const src = await loadLogoFile(file)
  return picture(dataUrlToBlob(src.src), src.naturalW, src.naturalH)
}

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif'
const PHOTO_MAX_BYTES = 25 * 1024 * 1024
/** Longest edge kept. Enough for a photo across the whole card at 300 DPI, whichever way up it is. */
const PHOTO_MAX_EDGE = 3000

/**
 * A photo, redrawn once through a canvas: that settles which way up a phone
 * photo is meant to be, drops its location data, and caps its size. JPEG at
 * 0.95, which can't be told apart from the original once printed.
 */
export async function loadPhoto(file: File): Promise<Picture> {
  if (file.size > PHOTO_MAX_BYTES) throw new Error('That photo is over 25MB. Try a smaller copy.')
  const temp = URL.createObjectURL(file)
  try {
    const img = await decode(temp)
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas not supported')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.95)
    )
    return picture(blob, w, h)
  } finally {
    URL.revokeObjectURL(temp)
  }
}

/** A picture saved with an earlier card, fetched back for editing. */
export async function loadStoredPicture(ref: { url: string; w: number; h: number }): Promise<Picture> {
  const res = await fetch(ref.url, { cache: 'no-store' })
  if (!res.ok) throw new Error('Could not load a saved picture')
  return picture(await res.blob(), ref.w, ref.h, ref.url)
}

/** File extension for a picture's type, for its storage name. */
export function extFor(blob: Blob): string {
  if (blob.type === 'image/jpeg') return 'jpg'
  if (blob.type === 'image/svg+xml') return 'svg'
  if (blob.type === 'image/webp') return 'webp'
  return 'png'
}
