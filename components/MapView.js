'use client'
import { MapContainer, TileLayer, Polyline, Marker, useMapEvents, Popup } from 'react-leaflet'
import { useEffect, useState } from 'react'
import L from 'leaflet'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const photoIcon = L.divIcon({
  className: 'photo-marker',
  html: '<div style="width:28px;height:28px;border-radius:50%;background:#f97316;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;color:white;font-size:14px;">📷</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

function ClickHandler({ onClick }) {
  useMapEvents({ click(e) { onClick && onClick([e.latlng.lat, e.latlng.lng]) } })
  return null
}

export default function MapView({ points = [], editable = false, onChange, height = 400, photos = [], routes = null }) {
  const [internal, setInternal] = useState(points)
  useEffect(() => { setInternal(points) }, [JSON.stringify(points)])

  const handleClick = (latlng) => {
    if (!editable) return
    const next = [...internal, latlng]
    setInternal(next)
    onChange && onChange(next)
  }

  let center = [44.8378, 1.2348]
  let zoom = 9
  if (internal.length > 0) center = internal[0]
  else if (photos && photos.length > 0) {
    const valid = photos.filter(p => p.gps_lat && p.gps_lng)
    if (valid.length > 0) center = [parseFloat(valid[0].gps_lat), parseFloat(valid[0].gps_lng)]
  } else if (routes && routes.length > 0) {
    const r = routes.find(rt => rt.route_geojson?.coordinates?.length > 0)
    if (r) { center = [r.route_geojson.coordinates[0][1], r.route_geojson.coordinates[0][0]]; zoom = 7 }
  }

  const photosWithGps = (photos || []).filter(p => p.gps_lat && p.gps_lng)

  return (
    <div style={{ height, width: '100%' }} className="rounded-xl overflow-hidden border border-zinc-800">
      <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{y}/{x}.png" />
        {internal.length > 1 && <Polyline positions={internal} pathOptions={{ color: '#f97316', weight: 4, opacity: 0.9 }} />}
        {internal.length > 0 && <Marker position={internal[0]} />}
        {internal.length > 1 && <Marker position={internal[internal.length - 1]} />}
        {routes && routes.map((r, idx) => {
          if (!r.route_geojson?.coordinates) return null
          const pts = r.route_geojson.coordinates.map(c => [c[1], c[0]])
          const colors = ['#f97316', '#ef4444', '#eab308', '#22c55e', '#06b6d4', '#a855f7']
          return <Polyline key={r.id} positions={pts} pathOptions={{ color: colors[idx % 6], weight: 3, opacity: 0.7 }} />
        })}
        {photosWithGps.map(p => (
          <Marker key={p.id} position={[parseFloat(p.gps_lat), parseFloat(p.gps_lng)]} icon={photoIcon}>
            <Popup>
              <div style={{ width: 200 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6 }} />
                {p.caption && <div style={{ marginTop: 6, fontSize: 12 }}>{p.caption}</div>}
              </div>
            </Popup>
          </Marker>
        ))}
        {editable && <ClickHandler onClick={handleClick} />}
      </MapContainer>
      {editable && (
        <div className="text-xs text-zinc-400 mt-2 px-1">
          Cliquez sur la carte pour ajouter des points. {internal.length} point(s) — <button type="button" onClick={() => { setInternal([]); onChange && onChange([]) }} className="underline hover:text-orange-400">tout effacer</button>
        </div>
      )}
    </div>
  )
}
