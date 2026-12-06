/// <reference types="vite/client" />
import type { StyleSpecification } from 'maplibre-gl'
import boundaries from './data/china.geojson?url'
import relief from './data/relief.webp'

// Province seat coordinates from DataV. Earlier labels get collision priority.
const cities: [string, number, number][] = [
  ['Urumqi', 87.62, 43.79],
  ['Harbin', 126.64, 45.76],
  ['Lhasa', 91.13, 29.66],
  ['Guangzhou', 113.28, 23.13],
  ['Chengdu', 104.07, 30.66],
  ['Xi’an', 108.95, 34.26],
  ['Wuhan', 114.3, 30.58],
  ['Kunming', 102.71, 25.04],
  ['Lanzhou', 103.82, 36.06],
  ['Taipei', 121.51, 25.04],
  ['Haikou', 110.33, 20.03],
  ['Shenyang', 123.43, 41.8],
  ['Hohhot', 111.67, 40.82],
  ['Zhengzhou', 113.67, 34.76],
  ['Chongqing', 106.5, 29.53],
  ['Changsha', 112.98, 28.19],
  ['Nanning', 108.32, 22.82],
  ['Yinchuan', 106.28, 38.47],
  ['Fuzhou', 119.31, 26.08],
  ['Xining', 101.78, 36.62],
  ['Guiyang', 106.71, 26.58],
  ['Hong Kong', 114.17, 22.32],
  ['Macao', 113.55, 22.2],
  ['Changchun', 125.32, 43.89],
  ['Taiyuan', 112.55, 37.86],
  ['Nanchang', 115.89, 28.68],
  ['Hefei', 117.28, 31.86],
  ['Nanjing', 118.77, 32.04],
  ['Hangzhou', 120.15, 30.29],
  ['Jinan', 117, 36.68],
  ['Shijiazhuang', 114.5, 38.05],
]
const regions: [string, number, number][] = [
  ['CHINA', 96, 36.4],
  ['MONGOLIA', 103, 46.9],
  ['RUSSIA', 114, 54.6],
  ['INDIA', 79.3, 23.9],
  ['KAZAKHSTAN', 69, 47.8],
  ['JAPAN', 138.6, 36.3],
  ['PAKISTAN', 68, 29],
  ['MYANMAR', 95.8, 21],
  ['PHILIPPINES', 122.9, 13.1],
  ['THAILAND', 101, 15.9],
  ['VIETNAM', 107.8, 16.2],
]

export const chinaStyle: StyleSpecification = {
  version: 8,
  sources: {
    terrain: {
      type: 'image',
      url: relief,
      coordinates: [
        [-5, 79],
        [180, 79],
        [180, -46],
        [-5, -46],
      ],
    },
    borders: { type: 'geojson', data: boundaries },
    places: {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [...regions, ...cities].map(([name, x, y], priority) => ({
          type: 'Feature',
          properties: { name, priority, city: priority >= regions.length },
          geometry: { type: 'Point', coordinates: [x, y] },
        })),
      },
    },
  },
  layers: [
    {
      id: 'base',
      type: 'background',
      paint: { 'background-color': '#bdd9df' },
    },
    { id: 'terrain', type: 'raster', source: 'terrain' },
    {
      id: 'borders',
      type: 'line',
      source: 'borders',
      paint: {
        'line-color': ['case', ['get', 'outer'], '#718480', '#969781'],
        'line-width': ['case', ['get', 'outer'], 1.2, 0.75],
        'line-opacity': 0.87,
      },
    },
    {
      id: 'cities',
      type: 'symbol',
      source: 'places',
      minzoom: 2.5,
      filter: [
        'all',
        ['==', ['get', 'city'], true],
        ['any', ['>=', ['zoom'], 5], ['!=', ['get', 'name'], 'Hohhot']],
      ],
      layout: {
        'text-field': ['concat', ['get', 'name'], '  •'],
        'text-font': ['Arial'],
        'text-size': 12,
        'text-anchor': 'right',
        'text-offset': [0.17, 0],
        'text-padding': 6,
        'symbol-sort-key': ['get', 'priority'],
      },
      paint: {
        'text-color': '#485655',
        'text-halo-color': '#fffff1',
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'regions',
      type: 'symbol',
      source: 'places',
      maxzoom: 5.7,
      filter: ['==', ['get', 'city'], false],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Arial Bold'],
        'text-size': ['case', ['==', ['get', 'name'], 'CHINA'], 18, 12],
        'text-letter-spacing': 0.22,
        'text-padding': 10,
        'symbol-sort-key': ['get', 'priority'],
      },
      paint: {
        'text-color': [
          'case',
          ['==', ['get', 'name'], 'CHINA'],
          '#485546',
          '#738080',
        ],
        'text-halo-color': 'rgba(255,255,255,0.65)',
        'text-halo-width': 1.5,
      },
    },
  ],
}
