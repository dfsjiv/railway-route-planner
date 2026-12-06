import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Network, Route } from './network'
export default function GeoMap({
  net,
  route,
  focus,
  onPick,
}: {
  net: Network
  route: Route | null
  focus: number | null
  onPick: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null),
    pick = useRef(onPick),
    [error, setError] = useState(''),
    [ready, setReady] = useState<maplibregl.Map | null>(null)
  pick.current = onPick
  useEffect(() => {
    if (!ref.current) return
    const coords = (id: string): [number, number] => {
      const s = net.stations.find((v) => v.id === id)!
      return [s.lng!, s.lat!]
    }
    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: ref.current,
        attributionControl: false,
        style: {
          version: 8,
          sources: {},
          layers: [
            {
              id: 'bg',
              type: 'background',
              paint: { 'background-color': '#e6eee5' },
            },
          ],
        },
        interactive: true,
      })
    } catch {
      setError('WebGL is unavailable. Switch to the schematic view.')
      return
    }
    const bounds = new maplibregl.LngLatBounds()
    net.stations.forEach((s) => bounds.extend(coords(s.id)))
    map.fitBounds(bounds, { padding: 50, maxZoom: 10, duration: 0 })
    map.on('load', () => {
      map.addSource('lines', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: net.lines.map((l) => ({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: l.stops.map(coords) },
          })),
        },
      })
      map.addLayer({
        id: 'lines',
        type: 'line',
        source: 'lines',
        paint: { 'line-color': '#9cae9c', 'line-width': 3 },
      })
      map.addSource('chosen', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'chosen',
        type: 'line',
        source: 'chosen',
        paint: {
          'line-color': ['case', ['get', 'focused'], '#c37931', '#245d4c'],
          'line-width': ['case', ['get', 'focused'], 8, 5],
        },
      })
      setReady(map)
      net.stations.forEach((s) => {
        const el = document.createElement('button')
        el.className = 'geo-point'
        el.textContent = s.name
        el.onclick = () => pick.current(s.id)
        new maplibregl.Marker({ element: el })
          .setLngLat(coords(s.id))
          .addTo(map)
      })
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        'bottom-right',
      )
    })
    return () => {
      setReady(null)
      map.remove()
    }
  }, [net])
  useEffect(() => {
    const source = ready?.getSource<maplibregl.GeoJSONSource>('chosen')
    if (!source) return
    const points = new Map(net.stations.map((s) => [s.id, [s.lng!, s.lat!]]))
    source.setData({
      type: 'FeatureCollection',
      features: (route?.legs ?? []).map((leg, i) => ({
        type: 'Feature',
        properties: { focused: i === focus },
        geometry: {
          type: 'LineString',
          coordinates: [points.get(leg.from)!, points.get(leg.to)!],
        },
      })),
    })
  }, [ready, net, route, focus])
  return (
    <div ref={ref} className="geo-canvas">
      {error && <p role="status">{error}</p>}
    </div>
  )
}
