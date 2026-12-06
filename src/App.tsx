import { useEffect, useMemo, useState } from 'react'
import {
  Route as RouteIcon,
  TrainFront,
  Truck,
  Ship,
  ArrowUpDown,
  Box,
  UserRound,
  Network as NetworkIcon,
  BookOpen,
  Database,
  Share2,
  Check,
  ExternalLink,
  ArrowRight,
  SlidersHorizontal,
  MapPin,
  Map as MapIcon,
  CornerDownRight,
  Layers3,
} from 'lucide-react'
import { datasets, readNetworks, saveNetwork, sources } from './datasets'
import {
  fmt,
  modeNames,
  shortest,
  signature,
  type Mode,
  type Network,
  type Traffic,
  type Objective,
  type Route,
} from './network'
import RouteMap from './RouteMap'
import Editor from './Editor'
import './style.css'

type Page = 'map' | 'plan' | 'manage' | 'source'

type Query = {
  from: string
  to: string
  traffic: Traffic
  allowed: Mode[]
  objective: Objective
}
const transport = [
  { id: 'rail', icon: TrainFront },
  { id: 'road', icon: Truck },
  { id: 'water', icon: Ship },
] as const
const qs = new URLSearchParams(location.search)
const shared = qs.has('v')
const initialId = qs.get('data') === 'corridor' ? 'corridor' : 'trunk'
function defaults(n: Network, read = false): Query {
  const start =
    n.stations.find((s) => s.id === (n.id === 'trunk' ? 'TJ' : 'S'))?.id ??
    n.stations[0].id
  const end =
    n.stations.find((s) => s.id === (n.id === 'trunk' ? 'SH' : 'T'))?.id ??
    n.stations.at(-1)!.id
  const base: Query = {
    from: start,
    to: end,
    traffic: n.id === 'trunk' ? 'passenger' : 'cargo',
    allowed: n.id === 'trunk' ? ['rail'] : ['rail', 'road'],
    objective: 'km',
  }
  if (!read || !shared || qs.get('v') !== n.revision) return base
  const valid = (v: string | null) => n.stations.some((s) => s.id === v)
  const allowed = transport
    .map((t) => t.id)
    .filter((t) => (qs.get('modes') ?? '').split(',').includes(t))
  return {
    ...base,
    from: valid(qs.get('from')) ? qs.get('from')! : start,
    to: valid(qs.get('to')) ? qs.get('to')! : end,
    traffic: qs.get('traffic') === 'passenger' ? 'passenger' : 'cargo',
    allowed: allowed.length ? allowed : base.allowed,
    objective: qs.get('by') === 'minutes' ? 'minutes' : 'km',
  }
}
function profiles(net: Network, q: Query) {
  const configs: Mode[][] = []
  if (q.allowed.length) configs.push([...q.allowed, 'transfer'])
  for (const m of q.allowed) {
    configs.push(m === 'rail' ? ['rail'] : [m, 'transfer'])
  }
  const seen = new Set<string>(),
    result: { key: string; route: Route; title: string }[] = []
  for (const config of configs)
    for (const goal of new Set<Objective>([q.objective, 'km', 'minutes'])) {
      const route = shortest(net, q.from, q.to, q.traffic, config, goal)
      if (!route || route[q.objective] === null) continue
      const key = signature(route)
      if (seen.has(key)) continue
      seen.add(key)
      const types = new Set(
        route.legs.map((l) => l.mode).filter((m) => m !== 'transfer'),
      )
      const names = [...types].map((m) => modeNames[m])
      const title =
        names.length > 1
          ? names.join(' + ')
          : names.length === 1
            ? names[0] +
              (route.legs.some((l) => l.mode === 'transfer')
                ? ' + transfer'
                : ' only')
            : route.legs.length
              ? 'Terminal transfer'
              : 'At destination'
      result.push({ key, route, title })
    }
  return result.sort(
    (a, b) =>
      (a.route[q.objective] ?? Infinity) - (b.route[q.objective] ?? Infinity),
  )
}
function duration(v: number | null) {
  if (v === null) return 'Time unavailable'
  if (v < 60) return fmt(v) + ' min'
  const minutes = v % 60
  return (
    Math.floor(v / 60) + ' h' + (minutes ? ' ' + fmt(minutes) + ' min' : '')
  )
}
function difference(route: Route, other: Route) {
  const distance = route.km - other.km
  const parts = [
    distance === 0
      ? 'Same distance'
      : fmt(Math.abs(distance)) +
        ' km ' +
        (distance < 0 ? 'shorter' : 'longer'),
  ]
  if (route.minutes !== null && other.minutes !== null) {
    const t = route.minutes - other.minutes
    parts.push(
      t === 0
        ? 'same duration'
        : fmt(Math.abs(t)) + ' min ' + (t < 0 ? 'faster' : 'slower'),
    )
  }
  return parts.join(' · ')
}
export default function App() {
  const [nets, setNets] = useState(datasets),
    [loaded, setLoaded] = useState(false),
    [busy, setBusy] = useState(false)
  const [id, setId] = useState(initialId),
    [page, setPage] = useState<Page>('map')
  const [publicSnapshot, setPublicSnapshot] = useState(shared)
  const [q, apply] = useState(() => defaults(datasets[initialId], true))
  const [key, choose] = useState(''),
    [focus, setFocus] = useState<number | null>(null),
    [notice, setNotice] = useState('')
  const net = publicSnapshot && id === initialId ? datasets[id] : nets[id],
    options = useMemo(() => profiles(net, q), [net, q]),
    choice = options.find((o) => o.key === key) ?? options[0],
    route = choice?.route ?? null
  const names = new Map(net.stations.map((s) => [s.id, s.name]))
  useEffect(() => {
    let live = true
    readNetworks()
      .then((data) => {
        if (!live) return
        setNets(data)
        if (!shared) {
          apply(defaults(data[initialId]))
        }
        if (shared && qs.get('v') !== datasets[initialId].revision)
          setNotice('The dataset has changed. Showing the current version.')
      })
      .catch(() => {
        if (live)
          setNotice(
            'Local storage is unavailable. You can still use the base network.',
          )
      })
      .finally(() => {
        if (live) setLoaded(true)
      })
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5500)
    return () => clearTimeout(timer)
  }, [notice])
  function switchData(v: string) {
    setPublicSnapshot(false)
    const next = defaults(nets[v])
    setId(v)
    apply(next)
    choose('')
    setFocus(null)
  }
  function navigate(next: Page) {
    if (next === 'manage' && publicSnapshot) {
      switchData(id)
      setNotice('Opened the network saved on this device.')
    }
    setPage(next)
  }
  function calculate(query: Query) {
    apply(query)
    choose('')
    setFocus(null)
  }
  async function save(n: Network) {
    setBusy(true)
    try {
      await saveNetwork(n)
      setNets((current) => ({ ...current, [n.id]: n }))
      choose('')
      setFocus(null)
      if (
        !n.stations.some((s) => s.id === q.from) ||
        !n.stations.some((s) => s.id === q.to)
      )
        calculate(defaults(n))
    } finally {
      setBusy(false)
    }
  }
  async function share() {
    if (JSON.stringify(net) !== JSON.stringify(datasets[id])) {
      setNotice(
        'This route uses edited data. Export its snapshot from Network.',
      )
      return
    }
    const u = new URL(location.href)
    u.search = new URLSearchParams({
      data: id,
      v: net.revision,
      from: q.from,
      to: q.to,
      traffic: q.traffic,
      modes: q.allowed.join(','),
      by: q.objective,
    }).toString()
    try {
      await navigator.clipboard.writeText(u.href)
      setNotice('Route link copied.')
    } catch {
      window.prompt('Copy this route link', u.href)
    }
  }
  const setField = <K extends keyof Query>(k: K, v: Query[K]) =>
    calculate({ ...q, [k]: v })
  const compare = options.find((o) => o.key !== choice?.key)
  const edited = JSON.stringify(net) !== JSON.stringify(datasets[id])
  const tabs = [
    { id: 'map', label: 'Map', icon: MapIcon },
    { id: 'plan', label: 'Planner', icon: RouteIcon },
    { id: 'manage', label: 'Network', icon: NetworkIcon },
    { id: 'source', label: 'Sources', icon: BookOpen },
  ] as const
  function pickRoute(value: string) {
    choose(value)
    setFocus(null)
  }
  return (
    <div className="app-shell">
      <header className="appbar">
        <a className="identity" href="#map" onClick={() => navigate('map')}>
          <span className="identity-icon">
            <TrainFront size={22} />
          </span>
          Railway Route Planner
        </a>
        <nav aria-label="Workspace">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-current={page === t.id ? 'page' : undefined}
              onClick={() => navigate(t.id)}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </nav>
        <label className="dataset-select">
          <Database size={15} />
          <select
            aria-label="Dataset"
            disabled={!loaded || busy}
            value={id}
            onChange={(e) => switchData(e.target.value)}
          >
            {Object.keys(datasets).map((k) => (
              <option key={k} value={k}>
                {nets[k].name}
              </option>
            ))}
          </select>
        </label>
      </header>
      {page === 'map' || page === 'plan' ? (
        <main
          className={page === 'map' ? 'map-home' : 'planner'}
          id={page === 'map' ? 'map' : 'planner'}
        >
          {page === 'plan' && (
            <aside className="planner-side">
              <div className="query-box">
                <div className="area-heading">
                  <h1>Plan a route</h1>
                  <button
                    className="icon-button"
                    title="Copy route link"
                    aria-label="Copy route link"
                    onClick={() => void share()}
                  >
                    <Share2 size={17} />
                  </button>
                </div>
                <div className="access-switch">
                  {(
                    [
                      { id: 'cargo', label: 'Freight', icon: Box },
                      { id: 'passenger', label: 'Passenger', icon: UserRound },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      aria-pressed={q.traffic === t.id}
                      onClick={() => setField('traffic', t.id)}
                    >
                      <t.icon size={15} />
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="location-inputs">
                  {(['from', 'to'] as const).map((k, i) => (
                    <label key={k}>
                      <i className={'station-dot ' + (i ? 'dest' : '')} />
                      <span>
                        <small>{i ? 'Destination' : 'Origin'}</small>
                        <select
                          aria-label={i ? 'Destination' : 'Origin'}
                          value={q[k]}
                          onChange={(e) => setField(k, e.target.value)}
                        >
                          {net.stations.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </span>
                    </label>
                  ))}
                  <button
                    aria-label="Swap endpoints"
                    title="Swap endpoints"
                    className="swap-button"
                    onClick={() => calculate({ ...q, from: q.to, to: q.from })}
                  >
                    <ArrowUpDown size={15} />
                  </button>
                </div>
                <div className="field-heading">Transport modes</div>
                <div className="mode-picks">
                  {transport.map((t) => (
                    <button
                      key={t.id}
                      aria-pressed={q.allowed.includes(t.id)}
                      onClick={() =>
                        setField(
                          'allowed',
                          q.allowed.includes(t.id)
                            ? q.allowed.filter((m) => m !== t.id)
                            : [...q.allowed, t.id],
                        )
                      }
                    >
                      <t.icon size={15} />
                      {modeNames[t.id]}
                    </button>
                  ))}
                </div>
              </div>
              <section className="choices">
                <div className="area-heading small">
                  <h2>
                    Route options <span>{options.length}</span>
                  </h2>
                  <label className="sort">
                    <SlidersHorizontal size={13} />
                    <select
                      aria-label="Route priority"
                      value={q.objective}
                      onChange={(e) =>
                        setField('objective', e.target.value as Objective)
                      }
                    >
                      <option value="km">Distance</option>
                      <option
                        value="minutes"
                        disabled={net.lines.every((l) =>
                          l.minutes.every((m) => m === null),
                        )}
                      >
                        Travel time
                      </option>
                    </select>
                  </label>
                </div>
                {options.length ? (
                  options.map((o, index) => (
                    <button
                      className="option-card"
                      aria-pressed={o.key === choice.key}
                      key={o.key}
                      onClick={() => pickRoute(o.key)}
                    >
                      <span className="option-top">
                        <b>{o.title}</b>
                        {index === 0 && (
                          <span className="best">
                            {q.objective === 'km' ? 'Shortest' : 'Fastest'}
                          </span>
                        )}
                        <i>{o.key === choice.key && <Check size={11} />}</i>
                      </span>
                      <span className="route-values">
                        <strong>
                          {fmt(o.route.km)} <small>km</small>
                        </strong>
                        <span>{duration(o.route.minutes)}</span>
                      </span>
                      <span className="ribbon">
                        {o.route.legs.map((l, i) => (
                          <i
                            key={i}
                            className={l.mode}
                            style={{ flexGrow: Math.max(5, l.minutes ?? l.km) }}
                            title={modeNames[l.mode]}
                          />
                        ))}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="empty">
                    {q.allowed.length
                      ? 'No route meets these conditions. Check access or try a different mode.'
                      : 'Select a transport mode to find routes.'}
                  </p>
                )}
                {route && compare && (
                  <div className="comparison">
                    <CornerDownRight size={15} />
                    <span>
                      <strong>{difference(route, compare.route)}</strong>
                      <small>Compared with {compare.title.toLowerCase()}</small>
                    </span>
                  </div>
                )}
              </section>
              <div className="side-meta">
                <span className="live-dot" />
                {edited
                  ? 'Personal snapshot'
                  : id === 'trunk'
                    ? 'Published endpoint data'
                    : 'Simulation dataset'}
                <span>{net.stations.length} stations</span>
              </div>
            </aside>
          )}
          <div className="map-workspace">
            <RouteMap
              key={id}
              overview={page === 'map'}
              net={net}
              route={route}
              from={q.from}
              to={q.to}
              focus={focus}
              options={options}
              selectedKey={choice?.key}
              onRoute={pickRoute}
              onEndpoint={(k, v) => calculate({ ...q, [k]: v })}
            />
            {page === 'plan' && route && (
              <section className="itinerary">
                <div className="itinerary-title">
                  <div>
                    <span className="section-icon">
                      <RouteIcon size={16} />
                    </span>
                    <h2>Itinerary</h2>
                    <small>{route.legs.length} legs</small>
                  </div>
                  <span>
                    {names.get(q.from)} <ArrowRight size={13} />{' '}
                    {names.get(q.to)}
                  </span>
                </div>
                {route.legs.length ? (
                  <div className="leg-scroll">
                    {route.legs.map((l, i) => (
                      <button
                        className={'leg-stop ' + l.mode}
                        aria-pressed={focus === i}
                        key={i}
                        onClick={() => setFocus(focus === i ? null : i)}
                      >
                        <span className="leg-mode">
                          <i />
                          {modeNames[l.mode]}
                        </span>
                        <strong>{names.get(l.to)}</strong>
                        <small>
                          {fmt(l.km)} km · {duration(l.minutes)}
                        </small>
                        <span className="line-name">
                          {net.lines.find((line) => line.id === l.lineId)?.name}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="empty">
                    Origin and destination are the same station.
                  </p>
                )}
              </section>
            )}
          </div>
        </main>
      ) : (
        <main className="other-page">
          <header>
            <h1>{page === 'manage' ? 'Network editor' : 'Data sources'}</h1>
            <p>
              {page === 'manage'
                ? 'Manage stations, lines and operating permissions.'
                : 'Coverage, provenance and assumptions for each network.'}
            </p>
          </header>
          {page === 'manage' ? (
            <Editor key={id} net={net} save={save} busy={busy || !loaded} />
          ) : (
            <div className="source-grid">
              <section className="panel sources">
                <h2>
                  <Layers3 size={18} />
                  Riverport Corridor
                </h2>
                <p>
                  A simulated freight network for comparing rail, road and
                  water. All locations, travel times, distances and access rules
                  are illustrative. Transfers are counted as separate legs.
                </p>
                <h2>
                  <MapPin size={18} />
                  Beijing–Shanghai Network
                </h2>
                <p>
                  The sample represents the endpoints of two passenger railways
                  using published line lengths. Geographic positions are
                  approximate. Intermediate stops, timetables and operating
                  times are outside this sample.
                </p>
                {sources.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                    <span>
                      <b>{s.name}</b>
                      <small>
                        National Railway Administration of China · {s.detail}
                      </small>
                    </span>
                    <ExternalLink size={15} />
                  </a>
                ))}
              </section>
              <section className="panel sources">
                <h2>
                  <RouteIcon size={18} />
                  Routing method
                </h2>
                <p>
                  Access rules and transport choices filter the network before
                  Dijkstra’s algorithm finds the shortest or fastest path. A
                  segment with unknown travel time can still be used for
                  distance queries.
                </p>
                <p>
                  Each result lists its actual lines and transfer links. A
                  shared link reproduces a query on the base dataset. Export a
                  snapshot to share local edits.
                </p>
              </section>
            </div>
          )}
        </main>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  )
}
