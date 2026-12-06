import type {LayerSpecification, LineLayerSpecification} from 'maplibre-gl'

export const detailZoom = 7

function street(id: string, classes: string[], color: string, widths: number[], minzoom: number): LineLayerSpecification {
  return {
    id, type:'line',source:'detail','source-layer':'transportation', minzoom,
    filter:['all',['==',['geometry-type'],'LineString'],['in',['get','class'],['literal',classes]]],
    layout:{'line-join':'round','line-cap':'round'},
    paint:{
      'line-color':color,
      'line-width':['interpolate',['exponential',1.45],['zoom'],7,widths[0],12,widths[1],16,widths[2],19,widths[3]],
    },
  }
}
const local=['minor','service','track','busway']
const arterial=['primary','secondary','tertiary']
const highway=['motorway','trunk']
const railroad=['rail','transit']

// All external vector layers are drawn below the local country mask.
export const streetLayers:LayerSpecification[]=[
  {id:'parks',type:'fill',source:'detail','source-layer':'landcover',minzoom:detailZoom,
    filter:['in',['get','class'],['literal',['wood','grass','farmland']]],
    paint:{'fill-color':'#dcebd4'}},
  {id:'lakes',type:'fill',source:'detail','source-layer':'water',minzoom:detailZoom,
    paint:{'fill-color':'#b4dce8'}},
  {id:'rivers',type:'line',source:'detail','source-layer':'waterway',minzoom:detailZoom,
    paint:{'line-color':'#b4dce8','line-width':['interpolate',['linear'],['zoom'],7,0.8,16,3]}},
  {id:'buildings',type:'fill',source:'detail','source-layer':'building',minzoom:14,
    paint:{'fill-color':'#e7e4dc','fill-outline-color':'#d4d0c6'}},
  street('roads-lanes-edge',local,'#c9c6bc',[0,2.3,8,29],11),
  street('roads-lanes',local,'#ffffff',[0,1,6,27],11),
  street('roads-main-edge',arterial,'#b8ad98',[0.7,3.8,13,44],8),
  street('roads-main',arterial,'#fffcdf',[0.2,2,11,41],8),
  street('roads-highway-edge',highway,'#bc7d31',[1.35,5,15,48],detailZoom),
  street('roads-highway',highway,'#ffcf76',[0.65,3.3,13,45],detailZoom),
  street('rails-track',railroad,'#536d83',[1.15,2.2,3.8,6],detailZoom),
  {id:'rails-ties',type:'line',source:'detail','source-layer':'transportation',minzoom:10,
    filter:['in',['get','class'],['literal',railroad]],
    paint:{'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],10,0.8,18,2],
      'line-dasharray':[6,5]}},
  {id:'roads-label',type:'symbol',source:'detail','source-layer':'transportation_name',minzoom:9,
    filter:['in',['get','class'],['literal',[...highway,...arterial,...local]]],
    layout:{'symbol-placement':'line','symbol-spacing':260,'text-font':['Arial'],
      'text-field':['coalesce',['get','ref'],['get','name:en'],''],'text-size':11},
    paint:{'text-color':'#70511c','text-halo-color':'#ffffff','text-halo-width':1.7}},
  {id:'towns',type:'symbol',source:'detail','source-layer':'place',minzoom:9,
    filter:['in',['get','class'],['literal',['city','town','village','suburb','neighbourhood']]],
    layout:{'text-field':['coalesce',['get','name:en'],''],'text-font':['Arial Bold'],
      'text-size':['match',['get','class'],'city',15,'town',13,11],'text-padding':6},
    paint:{'text-color':'#384751','text-halo-color':'white','text-halo-width':1.8}},
]

