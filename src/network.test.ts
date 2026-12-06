import { describe, expect, it } from 'vitest'
import { datasets } from './datasets'
import {
  shortest,
  validate,
  type Network,
  type Traffic,
  type Mode,
  type Objective,
} from './network'

const demo = datasets.corridor
const all: Mode[] = ['rail', 'road', 'water', 'transfer']
describe('Multimodal routing', () => {
  it('selects the right route for each objective, including transfer legs', () => {
    const short = shortest(demo, 'S', 'T', 'cargo', all, 'km')!
    expect(short.km).toBe(102)
    expect(short.minutes).toBe(120)
    expect(short.legs.map((l) => l.lineId)).toEqual(['R1', 'T1', 'G1', 'T2'])
    expect(shortest(demo, 'S', 'T', 'cargo', all, 'minutes')).toMatchObject({
      km: 120,
      minutes: 110,
    })
  })
  it('recomputes after closure without mutating the base snapshot', () => {
    const changed = structuredClone(demo)
    changed.lines.find((l) => l.id === 'T1')!.permit = '00'
    expect(shortest(changed, 'S', 'T', 'cargo', all, 'km')?.km).toBe(120)
    expect(shortest(demo, 'S', 'T', 'cargo', all, 'km')?.km).toBe(102)
  })
  it('restricts the trunk sample to passengers and preserves missing durations', () => {
    const real = datasets.trunk
    expect(shortest(real, 'TJ', 'SH', 'passenger', all, 'km')).toMatchObject({
      km: 1438,
      minutes: null,
    })
    expect(shortest(real, 'TJ', 'SH', 'cargo', all, 'km')).toBeNull()
    expect(shortest(real, 'TJ', 'SH', 'passenger', all, 'minutes')).toBeNull()
  })
  it('handles return trips, identical endpoints, isolated stations and parallel lines', () => {
    expect(shortest(demo, 'T', 'S', 'cargo', all, 'km')?.km).toBe(102)
    expect(shortest(demo, 'S', 'S', 'cargo', all, 'km')).toEqual({
      km: 0,
      minutes: 0,
      legs: [],
    })
    expect(shortest(demo, 'missing', 'S', 'cargo', all, 'km')).toBeNull()
    const n = structuredClone(demo)
    n.lines.push({
      id: 'parallel',
      name: 'Test freight line',
      mode: 'rail',
      permit: '01',
      stops: ['S', 'T'],
      km: [80],
      minutes: [130],
    })
    expect(shortest(n, 'S', 'T', 'cargo', all, 'km')?.legs[0].lineId).toBe(
      'parallel',
    )
    expect(
      shortest(n, 'S', 'T', 'passenger', all, 'km')?.legs[0].lineId,
    ).not.toBe('parallel')
  })
  it('rejects unknown stations and invalid distances', () => {
    const n = structuredClone(demo)
    n.lines[0].km[0] = -1
    expect(() => validate(n)).toThrow()
    n.lines[0].km[0] = 10
    n.lines[0].stops[0] = 'unknown'
    expect(() => validate(n)).toThrow()
  })
})

function compareFloyd(net: Network, traffic: Traffic, metric: Objective) {
  const ids = net.stations.map((s) => s.id)
  const d = ids.map((_, i) => ids.map((__, j) => (i === j ? 0 : Infinity)))
  for (const line of net.lines) {
    if (line.permit[traffic === 'cargo' ? 1 : 0] !== '1') continue
    line.km.forEach((_, i) => {
      const u = ids.indexOf(line.stops[i]),
        v = ids.indexOf(line.stops[i + 1]),
        w = line[metric][i]
      if (w !== null) d[u][v] = d[v][u] = Math.min(d[u][v], w)
    })
  }
  for (let k = 0; k < ids.length; k++)
    for (let i = 0; i < ids.length; i++)
      for (let j = 0; j < ids.length; j++)
        d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j])
  ids.forEach((from, i) =>
    ids.forEach((to, j) => {
      const route = shortest(net, from, to, traffic, all, metric)
      expect(route?.[metric] ?? Infinity).toBe(d[i][j])
      if (route?.legs.length) {
        expect(route.legs[0].from).toBe(from)
        expect(route.legs.at(-1)?.to).toBe(to)
        route.legs
          .slice(1)
          .forEach((leg, index) => expect(leg.from).toBe(route.legs[index].to))
      }
    }),
  )
}
for (const net of Object.values(datasets))
  for (const traffic of ['cargo', 'passenger'] as const)
    for (const metric of ['km', 'minutes'] as const)
      it(
        net.name +
          ' / ' +
          traffic +
          ' / ' +
          metric +
          ' all station pairs agree with Floyd–Warshall',
        () => compareFloyd(net, traffic, metric),
      )
