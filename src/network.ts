export const modes = ['rail', 'road', 'water', 'transfer'] as const
export type Mode = (typeof modes)[number]
export type Traffic = 'cargo' | 'passenger'
export type Objective = 'km' | 'minutes'
export type Permit = '00' | '01' | '10' | '11'
export type Station = {
  id: string
  name: string
  x: number
  y: number
  lng?: number
  lat?: number
}
export type Line = {
  id: string
  name: string
  mode: Mode
  permit: Permit
  stops: string[]
  km: number[]
  minutes: (number | null)[]
}
export type Network = {
  id: string
  name: string
  revision: string
  stations: Station[]
  lines: Line[]
}
export type Leg = {
  from: string
  to: string
  lineId: string
  km: number
  minutes: number | null
  mode: Mode
}
export type Route = { legs: Leg[]; km: number; minutes: number | null }
export const modeNames: Record<Mode, string> = {
  rail: 'Rail',
  road: 'Road',
  water: 'Water',
  transfer: 'Transfer',
}
export const colors: Record<Mode, string> = {
  rail: '#235e4d',
  road: '#c37931',
  water: '#377fa0',
  transfer: '#777e71',
}
export const permits: Record<Permit, string> = {
  '00': 'Closed',
  '01': 'Freight only',
  '10': 'Passenger only',
  '11': 'Freight and passenger',
}

export function validate(input: unknown): asserts input is Network {
  const n = input as Network
  if (
    !n ||
    typeof n.id !== 'string' ||
    !n.id ||
    typeof n.name !== 'string' ||
    typeof n.revision !== 'string' ||
    !Array.isArray(n.stations) ||
    !n.stations.length ||
    !Array.isArray(n.lines)
  )
    throw Error('The dataset must include a name, stations, and lines.')
  const ids = new Set<string>(),
    lines = new Set<string>()
  for (const s of n.stations) {
    if (
      !s ||
      typeof s.id !== 'string' ||
      !s.id ||
      ids.has(s.id) ||
      typeof s.name !== 'string' ||
      !s.name.trim() ||
      ![s.x, s.y].every(Number.isFinite)
    )
      throw Error('A station name, ID, or diagram coordinate is invalid.')
    if (s.x < 0 || s.x > 1000 || s.y < 0 || s.y > 540)
      throw Error('Station coordinates are outside the diagram.')
    if (
      (s.lng !== undefined || s.lat !== undefined) &&
      !(
        Number.isFinite(s.lng) &&
        Number.isFinite(s.lat) &&
        Math.abs(s.lng!) <= 180 &&
        Math.abs(s.lat!) <= 85
      )
    )
      throw Error('Invalid geographic coordinates.')
    ids.add(s.id)
  }
  for (const l of n.lines) {
    if (
      !l ||
      typeof l.id !== 'string' ||
      !l.id ||
      lines.has(l.id) ||
      typeof l.name !== 'string' ||
      !l.name.trim() ||
      !modes.includes(l.mode) ||
      !Object.hasOwn(permits, l.permit)
    )
      throw Error('Check the line ID, name, mode, and access.')
    if (
      !Array.isArray(l.stops) ||
      l.stops.length < 2 ||
      new Set(l.stops).size !== l.stops.length ||
      l.stops.some((id) => !ids.has(id))
    )
      throw Error(
        l.name + ': the stop sequence contains unknown or repeated stations.',
      )
    if (
      !Array.isArray(l.km) ||
      !Array.isArray(l.minutes) ||
      l.km.length !== l.stops.length - 1 ||
      l.minutes.length !== l.km.length ||
      l.km.some((v) => !Number.isFinite(v) || v <= 0) ||
      l.minutes.some((v) => v !== null && (!Number.isFinite(v) || v < 0))
    )
      throw Error(l.name + ': check leg distances and durations.')
    lines.add(l.id)
  }
}
type Item = { id: string; score: number }
class MinHeap {
  private items: Item[] = []
  push(item: Item) {
    let i = this.items.length
    this.items.push(item)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.items[parent].score <= item.score) break
      this.items[i] = this.items[parent]
      i = parent
    }
    this.items[i] = item
  }
  pop(): Item | undefined {
    const head = this.items[0],
      last = this.items.pop()
    if (!last || !this.items.length) return head
    let i = 0
    while (i * 2 + 1 < this.items.length) {
      let child = i * 2 + 1
      if (
        child + 1 < this.items.length &&
        this.items[child + 1].score < this.items[child].score
      )
        child++
      if (this.items[child].score >= last.score) break
      this.items[i] = this.items[child]
      i = child
    }
    this.items[i] = last
    return head
  }
}
export function shortest(
  net: Network,
  from: string,
  to: string,
  traffic: Traffic,
  allowed: Mode[],
  objective: Objective,
): Route | null {
  const adj = new Map<string, Leg[]>(net.stations.map((s) => [s.id, []]))
  if (!adj.has(from) || !adj.has(to)) return null
  for (const line of net.lines) {
    if (
      !allowed.includes(line.mode) ||
      line.permit[traffic === 'cargo' ? 1 : 0] !== '1'
    )
      continue
    for (let i = 0; i < line.km.length; i++) {
      const a = line.stops[i],
        b = line.stops[i + 1]
      const segment = {
        lineId: line.id,
        km: line.km[i],
        minutes: line.minutes[i],
        mode: line.mode,
      }
      adj.get(a)!.push({ ...segment, from: a, to: b })
      adj.get(b)!.push({ ...segment, from: b, to: a })
    }
  }
  const queue = new MinHeap(),
    distances = new Map([[from, 0]]),
    previous = new Map<string, Leg>()
  queue.push({ id: from, score: 0 })
  for (let item = queue.pop(); item; item = queue.pop()) {
    if (item.score !== distances.get(item.id)) continue
    if (item.id === to) break
    for (const leg of adj.get(item.id)!) {
      const cost = leg[objective]
      if (cost === null) continue
      const score = item.score + cost
      if (score >= (distances.get(leg.to) ?? Infinity)) continue
      distances.set(leg.to, score)
      previous.set(leg.to, leg)
      queue.push({ id: leg.to, score })
    }
  }
  if (!distances.has(to)) return null
  const legs: Leg[] = []
  for (let cur = to; cur !== from;) {
    const leg = previous.get(cur)!
    legs.push(leg)
    cur = leg.from
  }
  legs.reverse()
  return {
    legs,
    km: legs.reduce((v, l) => v + l.km, 0),
    minutes: legs.some((l) => l.minutes === null)
      ? null
      : legs.reduce((v, l) => v + l.minutes!, 0),
  }
}
export function signature(r: Route) {
  return JSON.stringify(r.legs.map((l) => [l.from, l.to, l.lineId]))
}
export const fmt = (v: number) => Number(v.toFixed(2)).toLocaleString('en-US')
