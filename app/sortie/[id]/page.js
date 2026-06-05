'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, MapPin, Calendar, Camera, Bike, Route, MessageSquare, Send, Trash2, Share2, Globe } from 'lucide-react'
import { toast } from 'sonner'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[400px] rounded-xl bg-zinc-900 animate-pulse" /> })

export default function SortiePage() {
  const params = useParams()
  const router = useRouter()
  const [ride, setRide] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lightbox, setLightbox] = useState(null)
  const [auth, setAuth] = useState({ role: null })
  const [authorName, setAuthorName] = useState('')
  const [commentText, setCommentText] = useState('')
  const [posting, setPosting] = useState(false)

  const load = async () => {
    const r = await fetch(`/api/rides/${params.id}`)
    if (r.status === 401) { router.push('/'); return }
    if (r.ok) setRide((await r.json()).ride)
    setLoading(false)
  }

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => setAuth(d))
    load()
    const stored = typeof window !== 'undefined' ? localStorage.getItem('roadbook_author') : ''
    if (stored) setAuthorName(stored)
  }, [params.id])

  const postComment = async (e) => {
    e.preventDefault()
    if (!authorName.trim() || !commentText.trim()) return
    setPosting(true)
    const r = await fetch(`/api/rides/${params.id}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author_name: authorName.trim(), content: commentText.trim() }),
    })
    if (r.ok) {
      localStorage.setItem('roadbook_author', authorName.trim())
      setCommentText('')
      toast.success('Commenté !')
      await load()
    } else { toast.error('Erreur') }
    setPosting(false)
  }

  const deleteComment = async (cid) => {
    if (!confirm('Supprimer ce commentaire ?')) return
    const r = await fetch(`/api/admin/comments/${cid}`, { method: 'DELETE' })
    if (r.ok) { toast.success('Supprimé'); await load() }
  }

  const copyShareLink = () => {
    const url = `${window.location.origin}/share/${params.id}`
    navigator.clipboard.writeText(url)
    toast.success('Lien public copié !')
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Chargement…</div>
  if (!ride) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Sortie introuvable</div>

  const leafletPoints = ride.route_geojson?.coordinates?.map(c => [c[1], c[0]]) || []

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center gap-3">
          <Link href="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Retour</Button></Link>
          <div className="flex items-center gap-2 ml-auto">
            {ride.is_public && (
              <Button onClick={copyShareLink} variant="outline" size="sm" className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                <Share2 className="w-4 h-4 mr-1" /> Partager
              </Button>
            )}
            <Bike className="w-4 h-4 text-orange-400" />
            <span className="font-display text-lg tracking-wide">ROAD BOOK</span>
          </div>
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
          {ride.is_public && <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/90 text-[10px] font-bold text-white mb-3"><Globe className="w-3 h-3" /> PUBLIC</div>}
          <h1 className="font-display text-5xl md:text-7xl mb-4">{ride.title}</h1>
          <div className="flex flex-wrap gap-4 text-zinc-300">
            <span className="flex items-center gap-2"><Calendar className="w-4 h-4 text-orange-400" />{new Date(ride.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
            {ride.location && <span className="flex items-center gap-2"><MapPin className="w-4 h-4 text-orange-400" />{ride.location}</span>}
            {ride.distance_km && <span className="flex items-center gap-2"><Route className="w-4 h-4 text-orange-400" />{ride.distance_km} km</span>}
            <span className="flex items-center gap-2"><Camera className="w-4 h-4 text-orange-400" />{ride.photos.length} photos</span>
            <span className="flex items-center gap-2"><MessageSquare className="w-4 h-4 text-orange-400" />{ride.comments?.length || 0} commentaires</span>
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 py-12 space-y-12">
        {ride.story && (
          <section>
            <h2 className="font-display text-3xl mb-4 text-orange-400">LE RÉCIT</h2>
            <Card className="bg-zinc-900/50 border-zinc-800"><CardContent className="p-6 md:p-8"><div className="whitespace-pre-wrap text-zinc-200 leading-relaxed text-lg">{ride.story}</div></CardContent></Card>
          </section>
        )}

        {(leafletPoints.length > 1 || ride.photos.some(p => p.gps_lat)) && (
          <section>
            <h2 className="font-display text-3xl mb-4 text-orange-400">L'ITINÉRAIRE</h2>
            <MapView points={leafletPoints} photos={ride.photos} height={500} />
            {ride.photos.some(p => p.gps_lat) && <p className="text-xs text-zinc-500 mt-2">📷 = position GPS extraite des photos. Cliquez pour voir l'aperçu.</p>}
          </section>
        )}

        {ride.photos.length > 0 && (
          <section>
            <h2 className="font-display text-3xl mb-4 text-orange-400">LA GALERIE</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {ride.photos.map(p => (
                <button key={p.id} onClick={() => setLightbox(p)} className="group relative aspect-square overflow-hidden rounded-lg bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 transition">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.caption || ''} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  {p.gps_lat && <div className="absolute top-1 right-1 p-1 rounded-full bg-orange-500/90 text-[10px]">📍</div>}
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="font-display text-3xl mb-4 text-orange-400">COMMENTAIRES</h2>
          <Card className="bg-zinc-900/50 border-zinc-800 mb-4">
            <CardContent className="p-4">
              <form onSubmit={postComment} className="space-y-3">
                <Input value={authorName} onChange={e => setAuthorName(e.target.value)} placeholder="Votre prénom" maxLength={50} className="bg-zinc-950 border-zinc-800" required />
                <Textarea value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Votre message…" maxLength={1000} rows={3} className="bg-zinc-950 border-zinc-800" required />
                <Button type="submit" disabled={posting} className="bg-orange-500 hover:bg-orange-600"><Send className="w-4 h-4 mr-1" /> {posting ? '…' : 'Poster'}</Button>
              </form>
            </CardContent>
          </Card>
          <div className="space-y-3">
            {(ride.comments || []).map(c => (
              <Card key={c.id} className="bg-zinc-900/30 border-zinc-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-sm font-bold">{c.author_name[0]?.toUpperCase()}</div>
                      <div>
                        <div className="font-semibold">{c.author_name}</div>
                        <div className="text-xs text-zinc-500">{new Date(c.created_at).toLocaleString('fr-FR')}</div>
                      </div>
                    </div>
                    {auth.role === 'admin' && <button onClick={() => deleteComment(c.id)} className="text-zinc-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                  <div className="text-zinc-200 whitespace-pre-wrap">{c.content}</div>
                </CardContent>
              </Card>
            ))}
            {(!ride.comments || ride.comments.length === 0) && <p className="text-zinc-500 text-center py-6">Soyez le premier à commenter !</p>}
          </div>
        </section>
      </main>

      {lightbox && (
        <div onClick={() => setLightbox(null)} className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 cursor-pointer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.url} alt={lightbox.caption || ''} className="max-w-full max-h-full object-contain" />
          {lightbox.caption && <div className="absolute bottom-8 left-0 right-0 text-center text-white">{lightbox.caption}</div>}
        </div>
      )}
    </div>
  )
}
