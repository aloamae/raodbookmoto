'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, Bike, BarChart3, Camera, Map as MapIcon, Route } from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[500px] rounded-xl bg-zinc-900 animate-pulse" /> })

export default function StatsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/stats').then(r => r.ok ? r.json() : null).then(d => { setData(d); setLoading(false) })
  }, [])

  if (loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Chargement…</div>
  if (!data) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Auth requise. <Link href="/" className="underline ml-2">Retour</Link></div>

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center gap-3">
          <Link href="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Retour</Button></Link>
          <div className="flex items-center gap-2 ml-auto"><Bike className="w-4 h-4 text-orange-400" /><span className="font-display text-lg">ROAD BOOK</span></div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8 space-y-8">
        <h1 className="font-display text-5xl flex items-center gap-3"><BarChart3 className="w-10 h-10 text-orange-400" /> STATS DU GROUPE</h1>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Sorties', value: data.stats.total_rides, icon: Route },
            { label: 'Km cumulés', value: data.stats.total_km, icon: MapIcon },
            { label: 'Photos', value: data.stats.total_photos, icon: Camera },
            { label: 'Avec itinéraire', value: data.stats.rides_with_route, icon: MapIcon },
          ].map(s => (
            <Card key={s.label} className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-6">
                <s.icon className="w-6 h-6 text-orange-400 mb-2" />
                <div className="text-4xl font-bold">{s.value}</div>
                <div className="text-sm text-zinc-400 mt-1">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {data.routes && data.routes.length > 0 && (
          <div>
            <h2 className="font-display text-3xl mb-4 text-orange-400">CARTE SYNTHÈSE — toutes les routes</h2>
            <MapView routes={data.routes} height={550} />
          </div>
        )}
      </main>
    </div>
  )
}
