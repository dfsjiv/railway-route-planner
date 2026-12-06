import corridor from './data/corridor.json'
import trunk from './data/trunk.json'
import { validate, type Network } from './network'
validate(corridor)
validate(trunk)
export const datasets: Record<string, Network> = { corridor, trunk }
export const sources = [
  {
    name: 'Beijing–Tianjin Intercity Railway',
    url: 'https://www.nra.gov.cn/ztzl/hy/gcjs2023/xmjj/jtgc/',
    detail: 'Beijing South to Tianjin · 120 km',
  },
  {
    name: 'Beijing–Shanghai High-Speed Railway',
    url: 'https://www.nra.gov.cn/ztzl/hy/gcjs2023/xmjj/gtjj/',
    detail: 'Beijing South to Shanghai Hongqiao · 1,318 km',
  },
]
// IDs and user-defined labels survive imports from the original display language.
const previousLabels: Record<string, string> = {
  '\u6c5f\u6e2f\u8054\u8fd0\u8d70\u5eca': 'Riverport Corridor',
  '\u6c5f\u57ce\u8d27\u7ad9': 'Westhaven Terminal',
  '\u4e34\u6c5f\u67a2\u7ebd': 'Riverside Junction',
  '\u4e1c\u6e2f\u8d27\u7ad9': 'Eastport Terminal',
  '\u4e34\u6c5f\u88c5\u5378\u533a': 'Riverside Yard',
  '\u4e1c\u6e2f\u96c6\u6563\u533a': 'Eastport Exchange',
  '\u897f\u6c5f\u7801\u5934': 'West Quay',
  '\u4e1c\u6e7e\u7801\u5934': 'East Bay Dock',
  '\u5317\u5cad\u7ad9': 'North Ridge',
  '\u6cbf\u6c5f\u94c1\u8def': 'Riverside Mainline',
  '\u5317\u5cad\u652f\u7ebf': 'North Ridge Branch',
  '\u4e34\u6c5f\u6362\u88c5\u901a\u9053': 'Riverside Interchange',
  '\u6cbf\u6e2f\u516c\u8def': 'Port Road',
  '\u4e1c\u6e2f\u63a5\u9a73\u901a\u9053': 'Eastport Connector',
  '\u897f\u6c5f\u8fdb\u6e2f\u901a\u9053': 'West Quay Access',
  '\u6c5f\u6e7e\u822a\u9053': 'River Bay Channel',
  '\u4e1c\u6e7e\u8fdb\u6e2f\u901a\u9053': 'East Bay Access',
  '\u4eac\u6d25\u6caa\u94c1\u8def\u6837\u672c': 'Beijing–Shanghai Network',
  '\u5929\u6d25\u7ad9': 'Tianjin',
  '\u5317\u4eac\u5357\u7ad9': 'Beijing South',
  '\u4e0a\u6d77\u8679\u6865\u7ad9': 'Shanghai Hongqiao',
  '\u4eac\u6d25\u57ce\u9645': 'Beijing–Tianjin Intercity',
  '\u4eac\u6caa\u9ad8\u94c1': 'Beijing–Shanghai High-Speed Rail',
}
export function normalizeSnapshot(snapshot: Network): Network {
  const label = (value: string) =>
    Object.hasOwn(previousLabels, value) ? previousLabels[value] : value
  return {
    ...snapshot,
    name: label(snapshot.name),
    stations: snapshot.stations.map((station) => ({
      ...station,
      name: label(station.name),
    })),
    lines: snapshot.lines.map((line) => ({ ...line, name: label(line.name) })),
  }
}
let db: Promise<IDBDatabase> | undefined
function open() {
  db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('jingyou-networks', 1)
    req.onupgradeneeded = () =>
      req.result.createObjectStore('networks', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return db
}
export async function readNetworks(): Promise<Record<string, Network>> {
  const conn = await open()
  const records = await new Promise<unknown[]>((resolve, reject) => {
    const req = conn.transaction('networks').objectStore('networks').getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const result = { ...datasets }
  for (const record of records) {
    validate(record)
    if (Object.hasOwn(datasets, record.id))
      result[record.id] = normalizeSnapshot(record)
  }
  return result
}
export async function saveNetwork(n: Network) {
  validate(n)
  const conn = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = conn.transaction('networks', 'readwrite')
    tx.objectStore('networks').put(n)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}
