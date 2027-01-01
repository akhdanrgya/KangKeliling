import type { HeatCells } from '@/lib/heat';
import type { Point } from '@/lib/types';

export type MapMarker = Point & { id: string; name: string; sound: string };
export type MapState = {
  markers: MapMarker[];
  selectedId: string | null;
  me: Point | null;
  heat: HeatCells | null;
  route: [number, number][] | null;
};
/** Perintah kamera; `key` baru menjalankannya sekali. */
export type Camera = { key: string; points: Point[]; zoom?: number };
export type MapEvent = { type: 'ready' } | { type: 'select'; id: string | null } | { type: 'failed' };
export type KangMapProps = MapState & { camera: Camera | null; onSelect: (id: string | null) => void };

const LIB = 'https://unpkg.com/maplibre-gl@5.24.2/dist/maplibre-gl';

// Satu halaman peta untuk Android, iOS, dan web. MapLibre + OpenFreeMap tidak
// butuh API key dan jalan di Expo Go.
export const MAP_HTML = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${LIB}.css" crossorigin="anonymous" integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Passion+One:wght@700&display=swap">
<style>
html,body,#map{margin:0;height:100%;background:#EEF1F7}
.kang{border:0;padding:0;background:none;cursor:pointer;font:700 17px/1 "Passion One",sans-serif}
.kang span{display:block;position:relative;padding:7px 11px 6px;border-radius:9px;background:#14213D;color:#FCA311;white-space:nowrap;border:2px solid #fff}
.kang span::after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#14213D}
.kang.on{z-index:3}
.kang.on span{background:#FCA311;color:#14213D;font-size:20px}
.kang.on span::after{border-top-color:#FCA311}
.kang:focus-visible{outline:3px solid #14213D;outline-offset:3px;border-radius:9px}
.far .kang:not(.on) span{top:22px;width:14px;height:14px;padding:0;border-radius:50%;background:#FCA311;border:3px solid #14213D;font-size:0}
.far .kang:not(.on) span::after{display:none}
.far .kang:not(.on){padding:8px}
.me{width:18px;height:18px;border-radius:50%;background:#1D6FE8;border:3px solid #fff;box-shadow:0 0 0 6px rgba(29,111,232,.22)}
</style></head><body><div id="map"></div>
<script src="${LIB}.js" crossorigin="anonymous" integrity="sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF"></script>
<script>
(function(){
  var post=function(m){var t=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(t);else parent.postMessage(t,'*')};
  if(!window.maplibregl){post({type:'failed'});return}
  var EMPTY={type:'FeatureCollection',features:[]};
  var map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/positron',center:[106.853,-6.23],zoom:15,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false});
  map.touchZoomRotate.disableRotation();
  var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var markers={},me=null,lastCamera=null;
  var far=function(){document.getElementById('map').classList.toggle('far',map.getZoom()<14.7)};
  map.on('zoom',far);
  map.on('click',function(){post({type:'select',id:null})});
  function glide(m,to){
    cancelAnimationFrame(m.raf);
    var from=m.marker.getLngLat(),start=performance.now();
    if(calm||Math.abs(from.lng-to[0])+Math.abs(from.lat-to[1])>.005){m.marker.setLngLat(to);return}
    (function step(now){
      var k=Math.max(0,Math.min(1,(now-start)/1000));
      m.marker.setLngLat([from.lng+(to[0]-from.lng)*k,from.lat+(to[1]-from.lat)*k]);
      if(k<1)m.raf=requestAnimationFrame(step);
    })(start);
  }
  function render(s){
    var seen={};
    s.markers.forEach(function(v){
      seen[v.id]=1;
      var m=markers[v.id];
      if(!m){
        var b=document.createElement('button');b.type='button';b.className='kang';
        b.appendChild(document.createElement('span'));
        b.onclick=function(e){e.stopPropagation();post({type:'select',id:v.id})};
        m=markers[v.id]={el:b,to:'',marker:new maplibregl.Marker({element:b,anchor:'bottom',offset:[0,-4]}).setLngLat([v.lng,v.lat]).addTo(map)};
      }
      m.el.firstChild.textContent=v.sound;
      m.el.setAttribute('aria-label',v.name);
      m.el.classList.toggle('on',v.id===s.selectedId);
      var key=v.lng+','+v.lat;
      if(m.to!==key){m.to=key;glide(m,[v.lng,v.lat])}
    });
    Object.keys(markers).forEach(function(id){if(!seen[id]){cancelAnimationFrame(markers[id].raf);markers[id].marker.remove();delete markers[id]}});
    if(s.me){
      if(!me){var d=document.createElement('div');d.className='me';d.setAttribute('aria-label','Lokasimu');me=new maplibregl.Marker({element:d}).setLngLat([s.me.lng,s.me.lat]).addTo(map)}
      else me.setLngLat([s.me.lng,s.me.lat]);
    }
    map.getSource('heat').setData(s.heat||EMPTY);
    map.getSource('route').setData(s.route?{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:s.route}}:EMPTY);
    var c=s.camera;
    if(c&&c.key!==lastCamera&&c.points.length){
      lastCamera=c.key;
      if(c.points.length===1)map.easeTo({center:[c.points[0].lng,c.points[0].lat],zoom:c.zoom||16,animate:!calm});
      else{
        var box=new maplibregl.LngLatBounds();
        c.points.forEach(function(p){box.extend([p.lng,p.lat])});
        map.fitBounds(box,{padding:{top:110,bottom:60,left:85,right:85},maxZoom:17,animate:!calm});
      }
    }
  }
  window.kang=render;
  if(!window.ReactNativeWebView)addEventListener('message',function(e){if(e.source===parent&&e.data&&e.data.kang)render(e.data.kang)});
  map.on('style.load',function(){
    var label=map.getStyle().layers.find(function(l){return l.type==='symbol'});
    map.addSource('heat',{type:'geojson',data:EMPTY});
    map.addSource('route',{type:'geojson',data:EMPTY});
    map.addLayer({id:'heat',type:'fill',source:'heat',paint:{'fill-color':['get','color'],'fill-opacity':['interpolate',['linear'],['zoom'],14,.5,16.5,.25],'fill-antialias':false}},label&&label.id);
    var round={'line-cap':'round','line-join':'round'};
    map.addLayer({id:'route-edge',type:'line',source:'route',layout:round,paint:{'line-color':'#fff','line-width':9}});
    map.addLayer({id:'route',type:'line',source:'route',layout:round,paint:{'line-color':'#1D6FE8','line-width':5}});
    far();post({type:'ready'});
  });
  setTimeout(function(){if(!map.isStyleLoaded()&&!map.getSource('heat'))post({type:'failed'})},15000);
})();
</script></body></html>`;
