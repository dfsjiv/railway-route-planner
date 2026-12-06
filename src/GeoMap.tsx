import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Minus, Plus, Scan } from 'lucide-react'
import { chinaStyle } from './chinaStyle'
import type { Network, Route } from './network'

type Point = [number, number]
const china: [Point, Point] = [
  [73, 17.5],
  [135.5, 54],
]

function fit(map: maplibregl.Map, net: Network, overview: boolean) {
  const bounds = new maplibregl.LngLatBounds()
  for (const s of net.stations) {
    if (s.lng !== undefined && s.lat !== undefined)
      bounds.extend([s.lng, s.lat])
  }
  const national = overview || bounds.isEmpty()
  const width = map.getContainer().clientWidth
  const height = map.getContainer().clientHeight
  const horizontal = national ? 10 : Math.min(width * 0.33, 165)
  map.fitBounds(national ? china : bounds, {
    padding: {
      top: Math.min(height * 0.18, national ? 24 : 75),
      bottom: Math.min(height * 0.18, national ? 34 : 65),
      left: horizontal,
      right: horizontal,
    },
    duration: 0,
    maxZoom: 9,
  })
}

export default function GeoMap({
  net,
  route,
  from,
  to,
  focus,
  overview,
  onPick,
}: {
  net: Network
  route: Route | null
  from: string
  to: string
  focus: number | null
  overview: boolean
  onPick: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState<maplibregl.Map | null>(null)
  const [error, setError] = useState('')
  const missing = net.stations.some((s) => s.lng === undefined)
  useEffect(() => {
    if (!ref.current) return
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: ref.current,
        attributionControl: false,
        style: chinaStyle,
        bounds: china,
        minZoom: 1.6,
        maxZoom: 10,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      })
      map.touchZoomRotate.disableRotation()
    } catch {
      setError('WebGL is unavailable. Switch to the schematic view.')
      return
    }
    map.on('error', () =>
      setError('Map data could not be loaded. Refresh to retry.'),
    )
    map.on('load', () => {
      map.addSource('links', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'casing',
        type: 'line',
        source: 'links',
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': 'white',
          'line-width': [
            'case',
            ['get', 'focused'],
            10,
            ['get', 'selected'],
            8,
            5,
          ],
        },
      })
      map.addLayer({
        id: 'links',
        type: 'line',
        source: 'links',
        layout: {
          'line-cap': 'round',
          'line-sort-key': ['case', ['get', 'selected'], 1, 0],
        },
        paint: {
          'line-color': [
            'case',
            ['get', 'focused'],
            '#cb661a',
            ['get', 'selected'],
            '#087e86',
            '#778698',
          ],
          'line-width': [
            'case',
            ['get', 'focused'],
            6,
            ['get', 'selected'],
            4.5,
            2.5,
          ],
        },
      })
      map.addControl(new maplibregl.ScaleControl({ maxWidth: 90 }))
      setReady(map)
    })
    return () => map.remove()
  }, [])

  useEffect(() => {
    if (!ready) return
    const frame = () => fit(ready, net, overview)
    ready.resize()
    frame()
    ready.on('resize', frame)
    return () => {
      ready.off('resize', frame)
    }
  }, [ready, net, overview])

  useEffect(() => {
    if (!ready) return
    const markers: maplibregl.Marker[] = []
    for (const s of net.stations) {
      if (s.lng === undefined || s.lat === undefined) continue
      const el = document.createElement('button')
      el.className = 'geo-point'
      el.setAttribute('aria-label', 'Station ' + s.name)
      el.onclick = () => onPick(s.id)
      const label = document.createElement('span')
      if (s.id === 'BJ') el.classList.add('northwest')
      if (s.id === 'SH') el.classList.add('southeast')
      if (s.id === from || s.id === to) {
        label.dataset.end = s.id === from ? 'A' : 'B'
      }
      label.textContent = s.name
      el.append(label)
      markers.push(
        new maplibregl.Marker({ element: el })
          .setLngLat([s.lng, s.lat])
          .addTo(ready),
      )
    }
    return () => {
      markers.forEach((m) => m.remove())
    }
  }, [ready, net, from, to, onPick])

  useEffect(() => {
    if (!ready) return
    const points = new Map(
      net.stations
        .filter((s) => s.lng !== undefined)
        .map((s) => [s.id, [s.lng!, s.lat!]]),
    )
    const features: GeoJSON.Feature<GeoJSON.LineString>[] = []
    for (const line of net.lines) {
      for (let i = 1; i < line.stops.length; i++) {
        const a = line.stops[i - 1],
          b = line.stops[i]
        const start = points.get(a),
          end = points.get(b)
        if (!start || !end) continue
        const selected =
          route?.legs.findIndex(
            (leg) =>
              leg.lineId === line.id &&
              ((leg.from === a && leg.to === b) ||
                (leg.to === a && leg.from === b)),
          ) ?? -1
        features.push({
          type: 'Feature',
          properties: { selected: selected >= 0, focused: selected === focus },
          geometry: { type: 'LineString', coordinates: [start, end] },
        })
      }
    }
    ready
      .getSource<maplibregl.GeoJSONSource>('links')!
      .setData({ type: 'FeatureCollection', features })
  }, [ready, net, route, focus])

  const reset = overview ? 'Fit China' : 'Fit network'
  return (
    <>
      <div ref={ref} className="geo-canvas" aria-label="Map of China" />
      {error && (
        <p className="geo-error" role="status">
          {error}
        </p>
      )}
      {ready && (
        <div className="map-tools">
          <button
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => ready.zoomIn()}
          >
            <Plus size={18} />
          </button>
          <button
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => ready.zoomOut()}
          >
            <Minus size={18} />
          </button>
          <button
            title={reset}
            aria-label={reset}
            onClick={() => fit(ready, net, overview)}
          >
            <Scan size={17} />
          </button>
        </div>
      )}
      <div className="geo-credit">
        {missing && (
          <div>Stations without coordinates appear in Schematic.</div>
        )}
        Approximate links ·{' '}
        <a
          href="https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/"
          target="_blank"
          rel="noreferrer"
        >
          Natural Earth
        </a>{' '}
        ·{' '}
        <a
          href="https://datav.aliyun.com/portal/school/atlas/area_selector"
          target="_blank"
          rel="noreferrer"
        >
          DataV / AMap
        </a>
      </div>
    </>
  )
}
