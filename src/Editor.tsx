import { normalizeSnapshot } from './datasets'
import { useRef, useState } from 'react'
import {
  Plus,
  Upload,
  Download,
  Search,
  SlidersHorizontal,
  Check,
} from 'lucide-react'
import {
  fmt,
  modeNames,
  modes,
  permits,
  validate,
  type Network,
  type Mode,
  type Permit,
} from './network'
type Props = {
  net: Network
  save: (n: Network) => Promise<void>
  busy: boolean
}
export default function Editor({ net, save, busy }: Props) {
  const [search, setSearch] = useState(''),
    [form, setForm] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState('')
  const upload = useRef<HTMLInputElement>(null),
    stations = new Map(net.stations.map((s) => [s.id, s.name]))
  async function commit(n: Network) {
    setError('')
    setMessage('')
    try {
      validate(n)
      await save(n)
      setMessage('Network saved. Routes now use your changes.')
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.currentTarget),
      val = (k: string) => String(fd.get(k) ?? '').trim(),
      n = structuredClone(net)
    const name = val('name')
    if (form === 'station') {
      n.stations.push({
        id: val('id'),
        name,
        x: Number(val('x')),
        y: Number(val('y')),
      })
    } else if (form === 'line') {
      const a = val('a'),
        b = val('b')
      n.lines.push({
        id: val('id'),
        name,
        mode: val('mode') as Mode,
        permit: val('permit') as Permit,
        stops: [a, b],
        km: [Number(val('km'))],
        minutes: [val('minutes') ? Number(val('minutes')) : null],
      })
    } else {
      const [key, i]: [string, number] = JSON.parse(val('segment')),
        line = n.lines.find((l) => l.id === key)
      if (!line) {
        setError('The selected segment could not be found.')
        return
      }
      const km = Number(val('km')),
        length = line.km[i],
        time = line.minutes[i]
      if (km <= 0 || km >= length) {
        setError(
          'The first leg must be longer than zero and shorter than the original segment.',
        )
        return
      }
      const firstTime = val('minutes') ? Number(val('minutes')) : null
      if (time !== null && (firstTime === null || firstTime > time)) {
        setError('Enter a first-leg duration within the original segment time.')
        return
      }
      line.stops.splice(i + 1, 0, val('station'))
      line.km.splice(i, 1, km, length - km)
      line.minutes.splice(
        i,
        1,
        firstTime,
        time === null ? null : time - firstTime!,
      )
    }
    if (await commit(n)) setForm('')
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(net, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = net.id + '-network.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const options = net.stations.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name} · {s.id}
    </option>
  ))
  return (
    <div className="manager">
      <div className="manager-actions">
        <label className="search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a station, line or ID"
          />
        </label>
        <button onClick={() => upload.current?.click()}>
          <Upload size={16} />
          Import JSON
        </button>
        <button onClick={download}>
          <Download size={16} />
          Export snapshot
        </button>
        <input
          type="file"
          accept=".json,application/json"
          ref={upload}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const v: unknown = JSON.parse(await f.text())
              validate(v)
              if (v.id !== net.id)
                throw Error(
                  'Select the matching dataset before importing this snapshot.',
                )
              await commit(normalizeSnapshot(v))
            } catch (err) {
              setError((err as Error).message)
            }
          }}
        />
      </div>
      <div className="edit-grid">
        <section className="panel">
          <div className="panel-title">
            <h2>Lines and access</h2>
            <button
              onClick={() => {
                setError('')
                setForm('line')
              }}
            >
              <Plus size={15} />
              Add line
            </button>
          </div>
          {net.lines
            .filter((l) =>
              [l.id, l.name, ...l.stops.map((id) => stations.get(id))]
                .join(' ')
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((l) => (
              <div className="data-line" key={l.id}>
                <div>
                  <strong>{l.name}</strong>
                  <small>
                    {modeNames[l.mode]} · {fmt(l.km.reduce((a, b) => a + b, 0))}{' '}
                    km · {l.stops.map((id) => stations.get(id)).join(' / ')}
                  </small>
                </div>
                <select
                  aria-label={l.name + ' access'}
                  value={l.permit}
                  disabled={busy}
                  onChange={(e) => {
                    const n = structuredClone(net)
                    n.lines.find((v) => v.id === l.id)!.permit = e.target
                      .value as Permit
                    void commit(n)
                  }}
                >
                  {Object.entries(permits).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            ))}
        </section>
        <section className="panel">
          <div className="panel-title">
            <h2>Stations and connections</h2>
            <button
              onClick={() => {
                setError('')
                setForm('station')
              }}
            >
              <Plus size={15} />
              Add station
            </button>
          </div>
          {net.stations
            .filter((s) =>
              [s.id, s.name]
                .join(' ')
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((s) => (
              <div className="data-line" key={s.id}>
                <div>
                  <strong>
                    {s.name} <small className="inline">{s.id}</small>
                  </strong>
                  <small>
                    {net.lines
                      .filter((l) => l.stops.includes(s.id))
                      .map((l) => l.name)
                      .join(' · ') || 'No lines connected'}
                  </small>
                </div>
              </div>
            ))}
          <button
            onClick={() => {
              setError('')
              setForm('insert')
            }}
          >
            <SlidersHorizontal size={15} />
            Insert a station on a line
          </button>
        </section>
      </div>
      {message && !error && (
        <p role="status" className="notice">
          <Check size={16} />
          {message}
        </p>
      )}
      {error && !form && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      {form && (
        <div className="scrim">
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Edit network"
          >
            <h2>
              {form === 'station'
                ? 'Add station'
                : form === 'line'
                  ? 'Add line'
                  : 'Insert an existing station'}
            </h2>
            <form key={form} onSubmit={submit}>
              {form !== 'insert' && (
                <>
                  <label>
                    ID
                    <input
                      name="id"
                      autoFocus
                      required
                      pattern="([A-Za-z0-9_]|-)+"
                      placeholder="Letters, digits, underscores or hyphens"
                    />
                  </label>
                  <label>
                    Name
                    <input name="name" required />
                  </label>
                </>
              )}
              {form === 'station' ? (
                <>
                  <label>
                    Diagram X (0–1000)
                    <input
                      name="x"
                      type="number"
                      defaultValue="500"
                      min="0"
                      max="1000"
                      required
                    />
                  </label>
                  <label>
                    Diagram Y (0–540)
                    <input
                      name="y"
                      type="number"
                      defaultValue="270"
                      min="0"
                      max="540"
                      required
                    />
                  </label>
                </>
              ) : form === 'line' ? (
                <>
                  <label>
                    Transport mode
                    <select name="mode">
                      {modes.map((m) => (
                        <option key={m} value={m}>
                          {modeNames[m]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Access
                    <select name="permit" defaultValue="11">
                      {Object.entries(permits).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Origin station<select name="a">{options}</select>
                  </label>
                  <label>
                    Destination station
                    <select name="b" defaultValue={net.stations.at(-1)?.id}>
                      {options}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Segment
                    <select name="segment">
                      {net.lines.flatMap((l) =>
                        l.stops.slice(1).map((s, i) => (
                          <option
                            key={l.id + i}
                            value={JSON.stringify([l.id, i])}
                          >
                            {l.name} · {stations.get(l.stops[i])} to{' '}
                            {stations.get(s)} ({fmt(l.km[i])} km)
                          </option>
                        )),
                      )}
                    </select>
                  </label>
                  <label>
                    Station to insert<select name="station">{options}</select>
                  </label>
                </>
              )}
              {form !== 'station' && (
                <>
                  <label>
                    {form === 'insert'
                      ? 'First leg distance'
                      : 'Segment distance'}{' '}
                    (km)
                    <input
                      name="km"
                      type="number"
                      min=".001"
                      step=".001"
                      required
                    />
                  </label>
                  <label>
                    {form === 'insert' ? 'First leg duration' : 'Duration'}{' '}
                    (min)
                    <input
                      name="minutes"
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Leave blank if unknown"
                    />
                  </label>
                </>
              )}
              {error && (
                <p className="warning" role="alert">
                  {error}
                </p>
              )}
              <footer>
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setForm('')
                  }}
                >
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  Save
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
