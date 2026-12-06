import { lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import {
  Plus,
  Minus,
  Scan,
  MapPin,
  X,
  Layers,
  Navigation,
  Map as MapIcon,
} from 'lucide-react'
import {
  fmt,
  type Network,
  type Route,
  type Station,
  type Leg,
  type Mode,
  modeNames,
} from './network'
const GeoMap = lazy(() => import('./GeoMap'))
type Option = { key: string; route: Route; title: string }
type Props = {
  overview: boolean
  net: Network
  route: Route | null
  from: string
  to: string
  focus: number | null
  options: Option[]
  selectedKey?: string
  onRoute: (key: string) => void
  onEndpoint: (k: 'from' | 'to', id: string) => void
}
function same(leg: Leg, id: string, a: string, b: string) {
  return (
    leg.lineId === id &&
    ((leg.from === a && leg.to === b) || (leg.from === b && leg.to === a))
  )
}
function align(a: Station, b: Station) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    diag = Math.min(Math.abs(dx) * 0.7, Math.abs(dy)),
    remaining = dx - Math.sign(dx) * diag
  return (
    'M ' +
    a.x +
    ' ' +
    a.y +
    ' l ' +
    remaining * 0.43 +
    ' 0 l ' +
    Math.sign(dx) * diag +
    ' ' +
    dy +
    ' L ' +
    b.x +
    ' ' +
    b.y
  )
}
function Cartography({ port }: { port: boolean }) {
  const river =
    'M-140 548 C78 508 115 473 210 444 S362 392 442 413 S555 484 649 458 S788 389 890 428 S1031 447 1160 368'
  const blocks: ReactNode[] = []
  if (port) {
    for (const [x, y, w, h, r] of [
      [12, 185, 248, 106, -18],
      [378, 328, 160, 43, 1],
      [660, 334, 213, 55, -12],
      [768, 149, 173, 95, -17],
      [335, 107, 134, 53, -10],
    ]) {
      blocks.push(
        <rect
          key={x}
          x={x}
          y={y}
          width={w}
          height={h}
          transform={'rotate(' + r + ' ' + x + ' ' + y + ')'}
          fill="url(#blocks)"
          rx="7"
        />,
      )
    }
  }
  return (
    <g className="cartography" aria-hidden="true">
      <defs>
        <pattern
          id="survey"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M40 0H0V40"
            fill="none"
            stroke="#9cb1c1"
            strokeOpacity=".09"
          />
          <circle r="1" fill="#90a2b1" opacity=".18" />
        </pattern>
        <pattern
          id="blocks"
          width="39"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <rect
            width="29"
            height="12"
            x="4"
            y="4"
            rx="1"
            fill="#273443"
            stroke="#344453"
            strokeWidth=".55"
          />
          <path d="M0 19H39M34 0V24" stroke="#647785" opacity=".25" />
        </pattern>
        <pattern
          id="water-pattern"
          width="19"
          height="10"
          patternUnits="userSpaceOnUse"
        >
          <path d="M2 7h7" stroke="#588994" opacity=".14" />
        </pattern>
      </defs>
      <rect x="-2000" y="-2000" width="5000" height="5000" fill="#19242f" />
      <rect
        x="-2000"
        y="-2000"
        width="5000"
        height="5000"
        fill="url(#survey)"
      />
      {port && (
        <>
          {blocks}
          <g fill="none" strokeLinecap="round">
            {[
              'M-60 322C117 252 181 218 284 226S479 323 642 280S843 202 1100 218',
              'M-50 206Q134 153 273 161T488 199T703 131T1040 77',
              'M24 435Q179 383 258 352T457 334T631 347T934 253',
              'M180 10Q212 151 264 231T377 399',
              'M815 21Q782 175 745 215T712 384',
              'M442 33Q511 143 502 220T524 383',
            ].map((d) => (
              <g key={d}>
                <path d={d} stroke="#344451" strokeWidth="3.4" />
                <path d={d} stroke="#1c2834" strokeWidth="1.6" />
              </g>
            ))}
            <path d={river} stroke="#365460" strokeWidth="66" />
            <path d={river} stroke="#213c49" strokeWidth="62" />
            <path d={river} stroke="url(#water-pattern)" strokeWidth="58" />
            {Array.from({ length: 7 }, (_, i) => (
              <path
                key={i}
                d={
                  'M ' +
                  (80 + i * 7) +
                  ' ' +
                  (335 + i * 3) +
                  ' l 47 -15 h 64 l 25 -16'
                }
                stroke="#788797"
                strokeOpacity=".22"
                strokeWidth="1.3"
              />
            ))}
          </g>
        </>
      )}
    </g>
  )
}
function labelPoint(
  option: Option,
  options: Option[],
  nodes: Map<string, Station>,
) {
  const unique = option.route.legs.filter(
    (l) =>
      !options.some(
        (o) =>
          o !== option &&
          o.route.legs.some((k) => same(k, l.lineId, l.from, l.to)),
      ),
  )
  const leg = [...(unique.length ? unique : option.route.legs)].sort(
    (a, b) => b.km - a.km,
  )[0]
  if (!leg) return null
  const a = nodes.get(leg.from)!,
    b = nodes.get(leg.to)!
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2 + (leg.mode === 'rail' ? -31 : 42),
  }
}
export default function RouteMap({
  overview,
  net,
  route,
  from,
  to,
  focus,
  options,
  selectedKey,
  onRoute,
  onEndpoint,
}: Props) {
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [picked, setPicked] = useState<string | null>(null),
    [geographic, setGeo] = useState(net.id === 'trunk')
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const nodes = new Map(net.stations.map((s) => [s.id, s])),
    station = picked ? nodes.get(picked) : null,
    legs = route?.legs ?? [],
    focused = focus === null ? undefined : legs[focus]
  const hasGeo =
    net.id === 'trunk' ||
    net.stations.every((s) => s.lat !== undefined && s.lng !== undefined)
  const geo = geographic && hasGeo
  const features = geo
    ? []
    : net.lines
        .flatMap((line) =>
          line.stops.slice(1).map((b, i) => {
            const a = line.stops[i],
              selected = legs.some((l) => same(l, line.id, a, b))
            const alternate = options.find(
              (o) =>
                o.key !== selectedKey &&
                o.route.legs.some((l) => same(l, line.id, a, b)),
            )
            return {
              line,
              a,
              b,
              selected,
              alternate,
              d: align(nodes.get(a)!, nodes.get(b)!),
              focused: focused && same(focused, line.id, a, b),
            }
          }),
        )
        .sort((a, b) => Number(a.selected) - Number(b.selected))
  return (
    <section className="atlas-panel" aria-label="Interactive network map">
      {!geo && (
        <div className="map-caption">
          <span className="map-head-icon">
            <Layers size={17} />
          </span>
          <div>
            <small>Network map</small>
            <h2>{net.name}</h2>
          </div>
        </div>
      )}
      {hasGeo && (
        <button className="map-toggle" onClick={() => setGeo(!geo)}>
          <MapIcon size={14} />
          {geo ? 'Schematic' : 'Geographic view'}
        </button>
      )}
      {geo ? (
        <Suspense
          fallback={<p className="map-loading">Loading geographic view…</p>}
        >
          <GeoMap
            net={net}
            route={route}
            from={from}
            to={to}
            overview={overview}
            focus={focus}
            onPick={setPicked}
          />
        </Suspense>
      ) : (
        <>
          <svg
            ref={svg}
            className="network-canvas"
            viewBox="0 0 1000 540"
            aria-label="Station diagram"
            onPointerDown={(e) => {
              if ((e.target as Element).closest('[role=button]')) return
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                px: pan.x,
                py: pan.y,
              }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const p = drag.current
              if (!p || !svg.current) return
              const scale = Math.min(
                svg.current.clientWidth / 1000,
                svg.current.clientHeight / 540,
              )
              setPan({
                x: p.px + (e.clientX - p.x) / scale,
                y: p.py + (e.clientY - p.y) / scale,
              })
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            <g
              transform={
                'translate(' +
                (500 + pan.x) +
                ' ' +
                (270 + pan.y) +
                ') scale(' +
                zoom +
                ') translate(-500 -270)'
              }
            >
              <Cartography port={net.id === 'corridor'} />
              {features.map((f) => (
                <g key={f.line.id + ':' + f.a + ':' + f.b}>
                  {f.selected && (
                    <path
                      d={f.d}
                      className="path-glow"
                      fill="none"
                      strokeWidth={f.focused ? 15 : 10}
                    />
                  )}
                  <path
                    d={f.d}
                    fill="none"
                    className={
                      'map-path ' +
                      (f.selected
                        ? 'selected ' + f.line.mode
                        : f.alternate
                          ? 'alternate'
                          : 'inactive')
                    }
                    strokeWidth={
                      f.focused ? 7 : f.selected ? 4.8 : f.alternate ? 3.8 : 2.1
                    }
                    strokeDasharray={
                      f.line.mode === 'transfer'
                        ? '4 6'
                        : !f.selected && f.line.mode === 'water'
                          ? '5 7'
                          : undefined
                    }
                  />
                  {f.alternate && !f.selected && (
                    <path
                      d={f.d}
                      stroke="transparent"
                      strokeWidth="15"
                      fill="none"
                      role="button"
                      tabIndex={0}
                      aria-label={
                        'Show ' + f.alternate.title + ' via ' + f.line.name
                      }
                      onClick={() => onRoute(f.alternate!.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onRoute(f.alternate!.key)
                      }}
                    />
                  )}
                </g>
              ))}
              {options.slice(0, 3).map((o) => {
                const p = labelPoint(o, options, nodes)
                if (!p) return null
                const label = fmt(o.route.km) + ' km'
                const width = Math.max(72, label.length * 9 + 22)
                return (
                  <g
                    key={o.key}
                    role="button"
                    tabIndex={0}
                    aria-label={'Select ' + o.title + ', ' + label}
                    className={
                      'map-callout ' + (o.key === selectedKey ? 'chosen' : '')
                    }
                    transform={'translate(' + p.x + ' ' + p.y + ')'}
                    onClick={() => onRoute(o.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onRoute(o.key)
                    }}
                  >
                    <rect
                      x={-width / 2}
                      y="-13"
                      rx="5"
                      width={width}
                      height="26"
                    />
                    <text textAnchor="middle" y="4">
                      {label}
                    </text>
                  </g>
                )
              })}
              {net.stations.map((s) => {
                const letter = s.id === from ? 'A' : s.id === to ? 'B' : null
                const on = legs.some((l) => l.from === s.id || l.to === s.id)
                const above = ['A', 'N', 'Q', 'BJ'].includes(s.id)
                return (
                  <g
                    key={s.id}
                    className={'station ' + (on ? 'on' : '')}
                    role="button"
                    tabIndex={0}
                    aria-label={'Station ' + s.name}
                    transform={'translate(' + s.x + ' ' + s.y + ')'}
                    onClick={() => setPicked(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setPicked(s.id)
                      }
                    }}
                  >
                    <circle r="16" fill="transparent" />
                    {letter ? (
                      <>
                        <circle
                          r="15"
                          fill="#121e2b"
                          stroke="#e7f5ff"
                          strokeWidth="1.5"
                        />
                        <circle r="10.5" fill="#eaf6ff" />
                        <text
                          className="endpoint-letter"
                          textAnchor="middle"
                          y="4"
                        >
                          {letter}
                        </text>
                      </>
                    ) : (
                      <>
                        <circle r={on ? 6.5 : 4.5} className="station-ring" />
                        {on && <circle r="2" fill="#a7e6ec" />}
                      </>
                    )}
                    <text
                      className="station-name"
                      textAnchor="middle"
                      y={above ? -17 : 29}
                    >
                      {s.name}
                    </text>
                  </g>
                )
              })}
            </g>
          </svg>
          <div className="orientation">
            <Navigation size={16} /> N
          </div>
          <div className="map-tools">
            <button
              title="Zoom in"
              aria-label="Zoom in"
              onClick={() => setZoom(Math.min(3, zoom + 0.25))}
            >
              <Plus size={17} />
            </button>
            <button
              title="Zoom out"
              aria-label="Zoom out"
              onClick={() => setZoom(Math.max(0.6, zoom - 0.25))}
            >
              <Minus size={17} />
            </button>
            <button
              title="Fit network"
              aria-label="Fit network"
              onClick={() => {
                setZoom(1)
                setPan({ x: 0, y: 0 })
              }}
            >
              <Scan size={16} />
            </button>
          </div>
        </>
      )}
      {!geo && (
        <div className="legend">
          {(['rail', 'road', 'water', 'transfer'] as Mode[]).map((m) => (
            <span key={m}>
              <i className={m} />
              {modeNames[m]}
            </span>
          ))}
        </div>
      )}
      {!geo && <div className="map-note">Network schematic · not to scale</div>}
      {station && (
        <div className="station-popup">
          <header>
            <MapPin size={15} />
            <strong>{station.name}</strong>
            <button
              aria-label="Close station details"
              onClick={() => setPicked(null)}
            >
              <X size={15} />
            </button>
          </header>
          <small>
            {net.lines
              .filter((l) => l.stops.includes(station.id))
              .map((l) => l.name)
              .join(' · ') || 'No lines connected'}
          </small>
          <footer>
            {(['from', 'to'] as const).map((k) => (
              <button
                key={k}
                onClick={() => {
                  onEndpoint(k, station.id)
                  setPicked(null)
                }}
              >
                {k === 'from' ? 'Set origin' : 'Set destination'}
              </button>
            ))}
          </footer>
        </div>
      )}
    </section>
  )
}
