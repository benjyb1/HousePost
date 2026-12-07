'use client'

import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import styles from './home.module.css'

export type MapLead = { id: string; lat: number; lng: number; label: string; title: string }

type Props = {
  leads: MapLead[]
  selected: string[]
  locked: string[]
  hot: string | null
  /** Pan to the hot home when it's off screen (used by the allowance meter, not list hover). */
  panToHot?: boolean
  office: { lat: number; lng: number } | null
  radius: number
  onToggle: (id: string) => void
  onHot: (id: string | null) => void
}

/*
  The street map beside the list. Homes are drawn by the map engine on the GPU
  (a circle layer plus a label layer), not as page elements, so thousands of
  homes pan and zoom without lag. Prices show as tags once you zoom in, and
  hide themselves rather than overlap; picked homes win when space is tight.
  One small page element follows whichever home you hover, so its price is
  always visible.

  OpenFreeMap: free vector tiles, no key. MapLibre is pinned to 5.24.0 because
  6.x loads its worker from a separate file that Next doesn't copy (blank map).
*/
const STYLE = 'https://tiles.openfreemap.org/styles/positron'
// MapLibre paints on a canvas, so it needs real colour values rather than CSS
// variables. These read the theme tokens from app/globals.css when the map
// loads, so a theme in themes/ repaints the map after a reload.
function tok(name: string, fallback: string) {
  if (typeof window === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}
const NAVY = () => tok('--color-navy', '#0f1f3d')
const INK = () => tok('--color-ink', '#1c2420')
const ORANGE = () => tok('--color-orange', '#ff7614')
const ORANGE_DEEP = () => tok('--color-orange-deep', '#e0620a')
const LINE_2 = () => tok('--color-line-2', '#cfc4b1')
const CARD = () => tok('--color-paper-hi', '#ffffff')
const LOCKED = () => tok('--color-oat-deep', '#d6d1c6')
// The map tiles stay light in every theme, so the office pin and the area
// outline use the band colour, which is dark in every theme (navy can be light).
const BAND = () => tok('--color-band', '#0f1f3d')
const ON_BAND = () => tok('--color-on-band', '#f6f4ef')
const TAG_ZOOM = 13.5

function circle(lat: number, lng: number, miles: number, steps = 72): [number, number][] {
  const pts: [number, number][] = []
  const dLat = miles / 69.0
  const dLng = miles / (69.0 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    pts.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)])
  }
  return pts
}

function circleBounds(lat: number, lng: number, miles: number): maplibregl.LngLatBoundsLike {
  const dLat = miles / 69.0
  const dLng = miles / (69.0 * Math.cos((lat * Math.PI) / 180))
  return [[lng - dLng, lat - dLat], [lng + dLng, lat + dLat]]
}

/** A stretchable rounded tag for the price labels, drawn once at 2x. */
function tagImage(fill: string, stroke: string) {
  const r = 2
  const w = 32 * r
  const h = 24 * r
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d') as CanvasRenderingContext2D
  const rad = 4 * r
  g.beginPath()
  g.moveTo(rad + 1, 1)
  g.arcTo(w - 1, 1, w - 1, h - 1, rad)
  g.arcTo(w - 1, h - 1, 1, h - 1, rad)
  g.arcTo(1, h - 1, 1, 1, rad)
  g.arcTo(1, 1, w - 1, 1, rad)
  g.closePath()
  g.fillStyle = fill
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = stroke
  g.stroke()
  return {
    data: g.getImageData(0, 0, w, h),
    options: { pixelRatio: r, stretchX: [[10, w - 10]] as [number, number][], stretchY: [[10, h - 10]] as [number, number][], content: [12, 8, w - 12, h - 8] as [number, number, number, number] },
  }
}

type Feature = GeoJSON.Feature<GeoJSON.Point, { hid: string; label: string; sel: number; locked: number }>

/*
  The map is kept alive between visits. Leaving Home used to throw the map away
  and coming back built it again, fetching the style and every tile afresh.
  Now the map (and the element it draws into) waits here while you're on
  another page, and Home puts it straight back. It is rebuilt only when the
  office moves, since the "You" pin belongs to the map.
*/
type Session = {
  map: maplibregl.Map
  el: HTMLDivElement
  officeKey: string
  ready: boolean
  data: GeoJSON.FeatureCollection
  index: Map<string, number>
  hot: { fid: number | null; marker: maplibregl.Marker | null; el: HTMLDivElement | null }
  cb: { onToggle: (id: string) => void; onHot: (id: string | null) => void }
  /** The distance last framed, so coming back keeps your zoom unless it changed. */
  framed: number | null
}
let kept: Session | null = null

function makeSession(office: Props['office'], leads: MapLead[], radius: number, officeKey: string): Session {
  const el = document.createElement('div')
  el.style.position = 'absolute'
  el.style.inset = '0'
  const center: [number, number] = office ? [office.lng, office.lat] : leads[0] ? [leads[0].lng, leads[0].lat] : [-1.5, 52.5]
  // Open straight onto your patch, so the first tiles fetched are the ones you see
  // (opening at a fixed zoom and then refitting fetched two sets of tiles).
  const map = new maplibregl.Map({
    container: el,
    style: STYLE,
    ...(office
      ? { bounds: circleBounds(office.lat, office.lng, radius), fitBoundsOptions: { padding: 28 } }
      : { center, zoom: 6 }),
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
  })
  map.touchZoomRotate.disableRotation()
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
  const ses: Session = {
    map, el, officeKey, ready: false,
    data: { type: 'FeatureCollection', features: [] },
    index: new Map(),
    hot: { fid: null, marker: null, el: null },
    cb: { onToggle: () => {}, onHot: () => {} },
    framed: office ? radius : null,
  }

  if (office) {
    // The pin's round head reaches 52 units above its point, so the box starts
    // at -53 (it started at -44 and cut the top off). The point sits 4 units
    // above the box's bottom edge, hence the 4px offset.
    const pin = document.createElement('div')
    pin.setAttribute('aria-hidden', 'true')
    pin.innerHTML =
      `<svg class="${styles.pin}" viewBox="-19 -53 38 57"><ellipse cx="0" cy="0" rx="11" ry="3.5" fill="#1b2333" opacity=".18"/>` +
      `<path d="M0 0 C-4 -9 -18 -20 -18 -34 A18 18 0 0 1 18 -34 C18 -20 4 -9 0 0 Z" fill="${BAND()}"/>` +
      `<text x="0" y="-29.5" text-anchor="middle" fill="${ON_BAND()}" font-size="12" font-weight="700" font-family="var(--font-sans)">You</text></svg>`
    new maplibregl.Marker({ element: pin, anchor: 'bottom', offset: [0, 4] }).setLngLat([office.lng, office.lat]).addTo(map)
  }

  // the one tag that follows the hovered home
  const hotEl = document.createElement('div')
  hotEl.className = styles.hotTag
  hotEl.setAttribute('aria-hidden', 'true')
  ses.hot.el = hotEl
  ses.hot.marker = new maplibregl.Marker({ element: hotEl, anchor: 'bottom', offset: [0, -10] })

  map.on('load', () => {
    const plain = tagImage(CARD(), LINE_2())
    const picked = tagImage(ORANGE(), ORANGE_DEEP())
    map.addImage('hp-tag', plain.data, plain.options)
    map.addImage('hp-tag-on', picked.data, picked.options)
    map.addSource('homes', { type: 'geojson', data: ses.data })
    // a wider invisible ring so homes are easy to tap
    map.addLayer({ id: 'homes-hit', type: 'circle', source: 'homes', paint: { 'circle-radius': 12, 'circle-opacity': 0 } })
    map.addLayer({
      id: 'homes-dot',
      type: 'circle',
      source: 'homes',
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          9, ['case', ['boolean', ['feature-state', 'hot'], false], 6, 3],
          13, ['case', ['boolean', ['feature-state', 'hot'], false], 8, 5],
          16, ['case', ['boolean', ['feature-state', 'hot'], false], 10, 7],
        ],
        'circle-color': ['case', ['==', ['get', 'sel'], 1], ORANGE(), ['==', ['get', 'locked'], 1], LOCKED(), CARD()],
        'circle-stroke-color': ['case', ['boolean', ['feature-state', 'hot'], false], INK(), ['==', ['get', 'sel'], 1], ORANGE_DEEP(), NAVY()],
        'circle-stroke-width': ['case', ['boolean', ['feature-state', 'hot'], false], 2.5, 1.5],
      },
    })
    map.addLayer({
      id: 'homes-tag',
      type: 'symbol',
      source: 'homes',
      minzoom: TAG_ZOOM,
      filter: ['!=', ['get', 'locked'], 1],
      layout: {
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 12,
        'text-anchor': 'bottom',
        'text-offset': [0, -0.95],
        'icon-image': ['case', ['==', ['get', 'sel'], 1], 'hp-tag-on', 'hp-tag'],
        'icon-text-fit': 'both',
        'icon-text-fit-padding': [3, 7, 3, 7],
        'symbol-sort-key': ['case', ['==', ['get', 'sel'], 1], 0, 1],
        'text-padding': 2,
      },
      paint: { 'text-color': INK() },
    })
    ses.ready = true

    // Handlers go through ses.cb, which whichever Home is showing keeps current.
    const pick = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0]
      if (f && f.properties?.locked !== 1) ses.cb.onToggle(String(f.properties?.hid))
    }
    const hover = (e: maplibregl.MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer'
      const f = e.features?.[0]
      if (f) ses.cb.onHot(String(f.properties?.hid))
    }
    const leave = () => {
      map.getCanvas().style.cursor = ''
      ses.cb.onHot(null)
    }
    for (const layer of ['homes-hit', 'homes-tag']) {
      map.on('click', layer, pick)
      map.on('mousemove', layer, hover)
      map.on('mouseleave', layer, leave)
    }
  })
  return ses
}

export default function LeadsMap({ leads, selected, locked, hot, panToHot = false, office, radius, onToggle, onHot }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const sesRef = useRef<Session | null>(null)
  useEffect(() => {
    if (sesRef.current) sesRef.current.cb = { onToggle, onHot }
  })

  // the map itself: the kept one if it fits this office, else a new one
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const officeKey = office ? `${office.lat},${office.lng}` : 'none'
    if (kept && kept.officeKey !== officeKey) {
      kept.hot.marker?.remove()
      kept.map.remove()
      kept = null
    }
    const ses = kept ?? makeSession(office, leads, radius, officeKey)
    kept = ses
    sesRef.current = ses
    ses.cb = { onToggle, onHot }
    box.appendChild(ses.el)
    ses.map.resize()

    const ro = new ResizeObserver(() => ses.map.resize())
    ro.observe(box)
    return () => {
      ro.disconnect()
      ses.cb = { onToggle: () => {}, onHot: () => {} }
      ses.hot.marker?.remove()
      ses.hot.fid = null
      // Keep the map for next time; just take it off this page.
      if (ses.el.parentNode === box) box.removeChild(ses.el)
      sesRef.current = null
    }
    // The map is made once per office; homes, distance and selection update it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [office?.lat, office?.lng])

  // your patch: a dashed circle at the chosen distance, framed to fit
  useEffect(() => {
    const ses = sesRef.current
    if (!ses || !office) return
    const map = ses.map
    const data: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circle(office.lat, office.lng, radius)] } }
    const apply = () => {
      const src = map.getSource('patch') as maplibregl.GeoJSONSource | undefined
      if (src) src.setData(data)
      else {
        map.addSource('patch', { type: 'geojson', data })
        const before = map.getLayer('homes-hit') ? 'homes-hit' : undefined
        map.addLayer({ id: 'patch-fill', type: 'fill', source: 'patch', paint: { 'fill-color': BAND(), 'fill-opacity': 0.04 } }, before)
        map.addLayer({ id: 'patch-line', type: 'line', source: 'patch', paint: { 'line-color': BAND(), 'line-opacity': 0.4, 'line-width': 1.5, 'line-dasharray': [3, 3] } }, before)
      }
      // Reframe only when the distance changes, so coming back to Home keeps
      // wherever you'd panned and zoomed to.
      if (ses.framed !== radius || !src) map.fitBounds(circleBounds(office.lat, office.lng, radius), { padding: 28, duration: 0 })
      ses.framed = radius
    }
    if (ses.ready) apply()
    else map.once('load', apply)
  }, [office, radius])

  // homes, picks and locks: one GeoJSON update, drawn by the GPU
  useEffect(() => {
    const ses = sesRef.current
    if (!ses) return
    const on = new Set(selected)
    const lockedSet = new Set(locked)
    const index = new Map<string, number>()
    const features: Feature[] = leads.map((l, i) => {
      index.set(l.id, i)
      return {
        type: 'Feature',
        id: i,
        geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
        properties: { hid: l.id, label: l.label, sel: on.has(l.id) ? 1 : 0, locked: lockedSet.has(l.id) ? 1 : 0 },
      }
    })
    ses.index = index
    ses.data = { type: 'FeatureCollection', features }
    if (ses.ready) {
      ;(ses.map.getSource('homes') as maplibregl.GeoJSONSource | undefined)?.setData(ses.data)
      ses.hot.fid = null
    }
  }, [leads, selected, locked])

  // hover, from the list or the map
  useEffect(() => {
    const ses = sesRef.current
    if (!ses || !ses.ready) return
    const map = ses.map
    const h = ses.hot
    if (h.fid != null) map.setFeatureState({ source: 'homes', id: h.fid }, { hot: false })
    const fid = hot != null ? ses.index.get(hot) : undefined
    const lead = fid != null ? leads[fid] : undefined
    if (fid != null && lead) {
      map.setFeatureState({ source: 'homes', id: fid }, { hot: true })
      h.fid = fid
      if (h.el && h.marker) {
        h.el.textContent = lead.label
        h.el.classList.toggle(styles.hotOn, selected.includes(lead.id))
        h.marker.setLngLat([lead.lng, lead.lat]).addTo(map)
      }
      if (panToHot && !map.getBounds().contains([lead.lng, lead.lat])) {
        map.easeTo({ center: [lead.lng, lead.lat], duration: 400 })
      }
    } else {
      h.fid = null
      h.marker?.remove()
    }
  }, [hot, panToHot, leads, selected])

  return <div ref={boxRef} style={{ position: 'absolute', inset: 0 }} aria-label="Map of these homes. Pick homes from the list, or tap a home on the map." role="region" />
}
