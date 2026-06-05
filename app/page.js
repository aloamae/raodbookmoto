'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Lock, MapPin, Calendar, Camera, Settings, LogOut, Bike, Share2, BarChart3, MessageSquare, Globe } from 'lucide-react'
import { toast } from 'sonner'

export default function HomePage() {
  const [auth, setAuth] = useState({ loading: true, authenticated: false, role: null })
  const [password, setPassword] = useState('')
  const [rides, setRides] = useState([])
  const [stats, setStats] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const fetchMe = async () => {
    const r = await fetch('/api/auth/me')
    const d = await r.json()
    setAuth({ loading: false, ...d })
    return d
  }
  const fetchData = async () => {
    const [rRes, sRes] = await Promise.all([fetch('/api/rides'), fetch('/api/stats')])
    if (rRes.ok) setRides((await rRes.json()).rides || [])
    if (sRes.ok) setStats((await sRes.json()).stats)
  }

  useEffect(() => {
    fetchMe().then(d => { if (d.authenticated) fetchData() })
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    const r = await fetch('/api/auth/group-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
    if (r.ok) { toast.success('Bienvenue !'); await fetchMe(); await fetchData() }
    else { const d = await r.json(); toast.error(d.error || 'Erreur') }
    setSubmitting(false)
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setAuth({ loading: false, authenticated: false, role: null })
    setRides([]); setStats(null)
  }

  const copyShareLink = (rideId, e) => {
    e.preventDefault(); e.stopPropagation()
    const url = `${window.location.origin}/share/${rideId}`
    navigator.clipboard.writeText(url)
    toast.success('Lien public copié !')
  }

  if (auth.loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Chargement…</div>

  if (!auth.authenticated) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-950 via-zinc-900 to-black" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(249,115,22,0.15),_transparent_60%)]" />
        <Card className="w-full max-w-md relative z-10 bg-zinc-900/80 backdrop-blur-xl border-zinc-800 shadow-2xl">
          <CardContent className="p-8 space-y-6">
            <div className="text-center space-y-3">
              <div className="inline-flex p-3 rounded-2xl bg-orange-500/10 border border-orange-500/30"><Bike className="w-8 h-8 text-orange-400" /></div>
              <h1 className="font-display text-5xl text-white">ROAD BOOK</h1>
              <p className="text-zinc-400 text-sm">Le carnet de route privé du groupe.</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe du groupe" className="pl-10 h-12 bg-zinc-950 border-zinc-800" required autoFocus />
              </div>
              <Button type="submit" disabled={submitting} className="w-full h-12 bg-orange-500 hover:bg-orange-600">{submitting ? '…' : 'Entrer'}</Button>
            </form>
            <div className="text-center pt-2 border-t border-zinc-800">
              <Link href="/admin" className="text-xs text-zinc-500 hover:text-orange-400 inline-flex items-center gap-1"><Settings className="w-3 h-3" /> Espace administrateur</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-500/10 border border-orange-500/30"><Bike className="w-5 h-5 text-orange-400" /></div>
            <h1 className="font-display text-2xl tracking-wide">ROAD BOOK</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/stats"><Button variant="ghost" size="sm" className="text-zinc-300"><BarChart3 className="w-4 h-4 mr-1" /> Stats</Button></Link>
            {auth.role === 'admin' && (
              <Link href="/admin"><Button variant="outline" size="sm" className="border-orange-500/40 text-orange-400 hover:bg-orange-500/10"><Settings className="w-4 h-4 mr-1.5" /> Admin</Button></Link>
            )}
            <Button onClick={handleLogout} variant="ghost" size="sm" className="text-zinc-400"><LogOut className="w-4 h-4" /></Button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-zinc-900">
        <div className="absolute inset-0 bg-gradient-to-b from-orange-500/5 via-transparent to-transparent" />
        <div className="container mx-auto px-4 py-12 md:py-16 relative">
          <h2 className="font-display text-5xl md:text-7xl mb-3">NOS SORTIES</h2>
          {stats && (
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-zinc-400">
              <span><span className="text-orange-400 font-bold text-2xl">{stats.total_rides}</span> sorties</span>
              <span><span className="text-orange-400 font-bold text-2xl">{stats.total_km}</span> km parcourus</span>
              <span><span className="text-orange-400 font-bold text-2xl">{stats.total_photos}</span> photos</span>
            </div>
          )}
        </div>
      </section>

      <main className="container mx-auto px-4 py-8">
        {rides.length === 0 ? (
          <div className="text-center py-20">
            <Camera className="w-12 h-12 mx-auto text-zinc-700 mb-4" />
            <p className="text-zinc-400 mb-2">Aucune sortie pour le moment.</p>
            {auth.role === 'admin' && <Link href="/admin" className="text-orange-400 hover:underline">Créer la première →</Link>}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rides.map(ride => (
              <Link key={ride.id} href={`/sortie/${ride.id}`}>
                <Card className="group overflow-hidden bg-zinc-900/50 border-zinc-800 hover:border-orange-500/50 transition-all hover:shadow-2xl hover:shadow-orange-500/10 cursor-pointer h-full">
                  <div className="relative aspect-[4/3] overflow-hidden bg-zinc-800">
                    {ride.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ride.cover_url} alt={ride.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    ) : <div className="w-full h-full flex items-center justify-center text-zinc-700"><Bike className="w-12 h-12" /></div>}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    {ride.is_public && (
                      <div className="absolute top-3 right-3 px-2 py-1 rounded-full bg-emerald-500/90 text-[10px] font-bold text-white flex items-center gap-1"><Globe className="w-3 h-3" /> PUBLIC</div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 p-4">
                      <h3 className="font-display text-2xl text-white mb-1">{ride.title}</h3>
                      <div className="flex items-center gap-3 text-xs text-zinc-300">
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(ride.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        {ride.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{ride.location}</span>}
                      </div>
                    </div>
                  </div>
                  <CardContent className="p-4 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3 text-zinc-400">
                      <span className="flex items-center gap-1.5"><Camera className="w-4 h-4" /> {ride.photo_count}</span>
                      <span className="flex items-center gap-1.5"><MessageSquare className="w-4 h-4" /> {ride.comment_count || 0}</span>
                      {ride.distance_km && <span className="text-orange-400 font-semibold">{ride.distance_km} km</span>}
                    </div>
                    {ride.is_public && (
                      <button onClick={(e) => copyShareLink(ride.id, e)} className="text-zinc-400 hover:text-orange-400" title="Copier le lien public"><Share2 className="w-4 h-4" /></button>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
