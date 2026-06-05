'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { Card, CardContent } from '@/components/ui/card'
import { MapPin, Calendar, Camera, Bike, Route, Globe } from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[400px] rounded-xl bg-zinc-900 animate-pulse" /> })

export default function SharePage() {
  const params = useParams()
  const [ride, setRide] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lightbox, setLightbox] = useState(null)

  useEffect(() => {
    fetch(`/api/share/${params.id}`).then(r => r.ok ? r.json() : null).then(d => {
      setRide(d?.ride || null)
      setLoading(false)
    })
  }, [params.id])

  if (loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Chargement…</div>
  if (!ride) return (
    <div className="min-h-screen flex items-center justify-center p-4 text-center">
      <div>
        <h1 className="font-display text-4xl mb-2">SORTIE INTROUVABLE</h1>
        <p className="text-zinc-500">Cette sortie n'est pas publique ou le lien est invalide.</p>
      </div>
    </div>
  )

  const leafletPoints = ride.route_geojson?.coordinates?.map(c => [c[1], c[0]]) || []

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2"><Bike className="w-5 h-5 text-orange-400" /><span className="font-display text-xl">ROAD BOOK</span></div>
          <div className="text-xs text-emerald-400 flex items-center gap-1"><Globe className="w-3 h-3" /> Lien public</div>
        </div>
      </header>

      <section className="relative">
        {ride.cover_url ? (
          <div className="relative h-[60vh] min-h-[400px] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ride.cover_url} alt={ride.title} className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
          </div>
        ) : <div className="h-64 bg-gradient-to-br from-zinc-900 to-black" />}
        <div className="container mx-auto px-4 -mt-32 relative z-10">
          <h1 className="font-display text-5xl md:text-7xl mb-4">{ride.title}</h1>
          <div className="flex flex-wrap gap-4 text-zinc-300">
            <span className="flex items-center gap-2"><Calendar className="w-4 h-4 text-orange-400" />{new Date(ride.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
            {ride.location && <span className="flex items-center gap-2"><MapPin className="w-4 h-4 text-orange-400" />{ride.location}</span>}
            {ride.distance_km && <span className="flex items-center gap-2"><Route className="w-4 h-4 text-orange-400" />{ride.distance_km} km</span>}
            <span className="flex items-center gap-2"><Camera className="w-4 h-4 text-orange-400" />{ride.photos.length} photos</span>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 py-12 space-y-12">
        {ride.story && <Card className="bg-zinc-900/50 border-zinc-800"><CardContent className="p-6 md:p-8"><div className="whitespace-pre-wrap text-zinc-200 text-lg">{ride.story}</div></CardContent></Card>}
        {(leafletPoints.length > 1 || ride.photos.some(p => p.gps_lat)) && <MapView points={leafletPoints} photos={ride.photos} height={500} />}
        {ride.photos.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {ride.photos.map(p => (
              <button key={p.id} onClick={() => setLightbox(p)} className="group relative aspect-square overflow-hidden rounded-lg bg-zinc-900 border border-zinc-800 hover:border-orange-500/50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.caption || ''} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition" />
              </button>
            ))}
          </div>
        )}
      </main>

      {lightbox && (
        <div onClick={() => setLightbox(null)} className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 cursor-pointer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.url} alt={lightbox.caption || ''} className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  )
}
