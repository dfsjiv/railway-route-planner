/// <reference types="vite/client" />
import type { StyleSpecification } from 'maplibre-gl'
import boundaries from './data/china.geojson?url'
import mask from './data/outside.geojson?url'
import roads from './data/expressways.geojson?url'
import rails from './data/railways.geojson?url'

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
export const chinaStyle: StyleSpecification = {
  version: 8,
  sources: {
    outside: { type:'geojson', data:mask, tolerance:0 },
    borders: { type: 'geojson', data: boundaries },
    roads: { type: 'geojson', data: roads },
    rails: { type: 'geojson', data: rails },
    places: {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: cities.map(([name, x, y], priority) => ({
          type: 'Feature',
          properties: { name, priority },
          geometry: { type: 'Point', coordinates: [x, y] },
        })),
      },
    },
  },
  layers: [
    {id:'base',type:'background',paint:{'background-color':'#f7f6f1'}},
    {
      id:'roads',type:'line',source:'roads',
      paint:{
        'line-color':'#d5994e',
        'line-width':['interpolate',['linear'],['zoom'],2,0.28,5,0.85,9,2],
        'line-opacity':0.7,
      },
    },
    {
      id:'rails',type:'line',source:'rails',
      paint:{
        'line-color':'#536d83',
        'line-width':['interpolate',['linear'],['zoom'],2,0.5,5,1.1,9,2],
      },
    },
    {id:'outside',type:'fill',source:'outside',
      paint:{'fill-color':'#e6edf0', 'fill-antialias':false}},
    {
      id: 'borders',
      type: 'line',
      source: 'borders',
      paint: {
        'line-color': ['case', ['get', 'outer'], '#879aa8', '#aaa8ac'],
        'line-width': ['case', ['get', 'outer'], 1.1, 0.65],
      },
    },
    {
      id: 'cities',
      type: 'symbol',
      source: 'places',
      maxzoom: 9,
      filter: ['any', ['>=', ['zoom'], 5], ['!=', ['get', 'name'], 'Hohhot']],
      layout: {
        'text-field': ['concat', ['get', 'name'], '  •'],
        'text-font': ['Arial Bold'],
        'text-size': 12,
        'text-anchor': 'right',
        'text-offset': [0.17, 0],
        'text-padding': 6,
        'symbol-sort-key': ['get', 'priority'],
      },
      paint: {
        'text-color': '#354450',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.8,
      },
    },
  ],
}

