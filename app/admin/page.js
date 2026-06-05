'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Lock, Plus, Upload, Trash2, ArrowLeft, Bike, Save, X, Image as ImageIcon, MapPin, Users, FileUp, ChevronUp, ChevronDown, Globe, Mail, UserPlus, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import exifr from 'exifr'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[400px] rounded-xl bg-zinc-900 animate-pulse" /> })

export default function AdminPage() {
  const [auth, setAuth] = useState({ loading: true, authenticated: false, role: null })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [tab, setTab] = useState('rides')
  const [rides, setRides] = useState([])
  const [users, setUsers] = useState([])
  const [editing, setEditing] = useState(null)

  const fetchMe = async () => {
    const r = await fetch('/api/auth/me')
    const d = await r.json()
    setAuth({ loading: false, ...d })
    return d
  }
  const fetchRides = async () => {
    const r = await fetch('/api/rides')
    if (r.ok) setRides((await r.json()).rides || [])
  }
  const fetchUsers = async () => {
    const r = await fetch('/api/admin/users')
    if (r.ok) setUsers((await r.json()).users || [])
  }

  useEffect(() => {
    fetchMe().then(d => { if (d.role === 'admin') { fetchRides(); fetchUsers() } })
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    const body = email ? { email, password } : { password }
    const r = await fetch('/api/auth/admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (r.ok) { toast.success('Connecté'); await fetchMe(); fetchRides(); fetchUsers() }
    else { const d = await r.json(); toast.error(d.error || 'Erreur') }
    setSubmitting(false)
  }

  if (auth.loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Chargement…</div>

  if (auth.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-zinc-950 to-black">
        <Card className="w-full max-w-md bg-zinc-900/80 backdrop-blur-xl border-zinc-800">
          <CardContent className="p-8 space-y-6">
            <div className="text-center space-y-3">
              <div className="inline-flex p-3 rounded-2xl bg-red-500/10 border border-red-500/30"><Lock className="w-8 h-8 text-red-400" /></div>
              <h1 className="font-display text-4xl text-white">ESPACE ADMIN</h1>
              <p className="text-zinc-400 text-sm">Login avec email (admin créé) ou juste mot de passe (master)</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (laisser vide pour master)" className="h-11 bg-zinc-950 border-zinc-800" />
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mot de passe" className="h-11 bg-zinc-950 border-zinc-800" required autoFocus />
              <Button type="submit" disabled={submitting} className="w-full h-11 bg-red-500 hover:bg-red-600">{submitting ? '…' : 'Se connecter'}</Button>
            </form>
            <div className="text-center pt-2 border-t border-zinc-800">
              <Link href="/" className="text-xs text-zinc-500 hover:text-orange-400 inline-flex items-center gap-1"><ArrowLeft className="w-3 h-3" /> Retour</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (editing) {
    return <RideEditor ride={editing} onClose={() => { setEditing(null); fetchRides() }} />
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Site</Button></Link>
            <h1 className="font-display text-2xl tracking-wide text-red-400">ADMIN</h1>
            {auth.admin_name && <span className="text-xs text-zinc-500">— {auth.admin_name}</span>}
          </div>
          <div className="flex gap-2">
            <Link href="/stats"><Button variant="ghost" size="sm"><BarChart3 className="w-4 h-4 mr-1" /> Stats</Button></Link>
            <Button onClick={() => setEditing({ _new: true, title: '', date: new Date().toISOString().slice(0, 10), location: '', distance_km: '', story: '' })} className="bg-orange-500 hover:bg-orange-600">
              <Plus className="w-4 h-4 mr-1" /> Nouvelle sortie
            </Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="rides">Sorties ({rides.length})</TabsTrigger>
            <TabsTrigger value="users">Admins ({users.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="rides" className="mt-6">
            {rides.length === 0 ? (
              <Card className="bg-zinc-900/50 border-zinc-800"><CardContent className="p-12 text-center text-zinc-400">Aucune sortie. Créez la première !</CardContent></Card>
            ) : (
              <div className="grid gap-3">
                {rides.map(r => (
                  <Card key={r.id} className="bg-zinc-900/50 border-zinc-800 hover:border-orange-500/30">
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-zinc-800 flex-shrink-0">
                        {r.cover_url ? <img src={r.cover_url} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><Bike className="w-6 h-6 text-zinc-600" /></div>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-lg truncate">{r.title}</h3>
                          {r.is_public && <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold flex items-center gap-1"><Globe className="w-3 h-3" /> PUBLIC</span>}
                        </div>
                        <div className="text-sm text-zinc-400 flex flex-wrap gap-3">
                          <span>{new Date(r.date).toLocaleDateString('fr-FR')}</span>
                          {r.location && <span>{r.location}</span>}
                          <span>{r.photo_count} photos</span>
                          <span>{r.comment_count || 0} commentaires</span>
                        </div>
                      </div>
                      <Button onClick={() => setEditing(r)} variant="outline" size="sm" className="border-zinc-700">Éditer</Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="users" className="mt-6">
            <UsersPanel users={users} onChange={fetchUsers} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}

function UsersPanel({ users, onChange }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [pwd, setPwd] = useState('')
  const [adding, setAdding] = useState(false)

  const addUser = async (e) => {
    e.preventDefault()
    setAdding(true)
    const r = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, name, password: pwd }) })
    if (r.ok) { toast.success('Admin ajouté'); setEmail(''); setName(''); setPwd(''); onChange() }
    else { const d = await r.json(); toast.error(d.error || 'Erreur') }
    setAdding(false)
  }

  const removeUser = async (id) => {
    if (!confirm('Supprimer cet admin ?')) return
    const r = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
    if (r.ok) { toast.success('Supprimé'); onChange() }
  }

  return (
    <div className="space-y-4">
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="w-5 h-5" /> Ajouter un admin</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addUser} className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="email@ex.com" className="bg-zinc-950 border-zinc-800" required />
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Prénom" className="bg-zinc-950 border-zinc-800" />
            <Input type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="Mot de passe" className="bg-zinc-950 border-zinc-800" required minLength={6} />
            <Button type="submit" disabled={adding} className="bg-orange-500 hover:bg-orange-600">{adding ? '…' : 'Ajouter'}</Button>
          </form>
          <p className="text-xs text-zinc-500 mt-3">💡 Le mot de passe master (env ADMIN_PASSWORD) reste valable sans email. Ces comptes-ci s'ajoutent par-dessus.</p>
        </CardContent>
      </Card>
      <div className="grid gap-2">
        {users.length === 0 ? <p className="text-zinc-500 text-center py-6">Aucun admin secondaire. Vous êtes le master via ADMIN_PASSWORD.</p> :
          users.map(u => (
            <Card key={u.id} className="bg-zinc-900/30 border-zinc-800">
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-zinc-500" />
                  <div>
                    <div className="font-semibold">{u.email}</div>
                    {u.name && <div className="text-xs text-zinc-500">{u.name}</div>}
                  </div>
                </div>
                <Button onClick={() => removeUser(u.id)} variant="ghost" size="sm" className="text-red-400 hover:bg-red-500/10"><Trash2 className="w-4 h-4" /></Button>
              </CardContent>
            </Card>
          ))
        }
      </div>
    </div>
  )
}

function RideEditor({ ride: initial, onClose }) {
  const isNew = !!initial._new
  const [form, setForm] = useState({
    title: initial.title || '',
    date: initial.date ? String(initial.date).slice(0, 10) : new Date().toISOString().slice(0, 10),
    location: initial.location || '',
    distance_km: initial.distance_km || '',
    story: initial.story || '',
    cover_photo_key: initial.cover_photo_key || null,
    is_public: !!initial.is_public,
  })
  const [routePoints, setRoutePoints] = useState([])
  const [photos, setPhotos] = useState([])
  const [rideId, setRideId] = useState(isNew ? null : initial.id)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!isNew && rideId) {
      fetch(`/api/rides/${rideId}`).then(r => r.json()).then(d => {
        if (d.ride) {
          setForm({
            title: d.ride.title || '', date: String(d.ride.date).slice(0, 10),
            location: d.ride.location || '', distance_km: d.ride.distance_km || '',
            story: d.ride.story || '', cover_photo_key: d.ride.cover_photo_key || null,
            is_public: !!d.ride.is_public,
          })
          if (d.ride.route_geojson?.coordinates) setRoutePoints(d.ride.route_geojson.coordinates.map(c => [c[1], c[0]]))
          setPhotos(d.ride.photos || [])
        }
      })
    }
  }, [isNew, rideId])

  const createRide = async () => {
    if (!form.title || !form.date) { toast.error('Titre et date requis'); return null }
    const r = await fetch('/api/admin/rides', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: form.title, date: form.date, location: form.location || null,
        distance_km: form.distance_km ? Number(form.distance_km) : null, story: form.story || null }) })
    if (!r.ok) { const d = await r.json(); toast.error(d.error || 'Erreur'); return null }
    const d = await r.json()
    setRideId(d.ride.id)
    toast.success('Sortie créée')
    return d.ride.id
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      let id = rideId
      if (isNew && !id) {
        id = await createRide()
        if (!id) { setSaving(false); return }
      }
      const geojson = routePoints.length > 1 ? { type: 'LineString', coordinates: routePoints.map(p => [p[1], p[0]]) } : null
      const r = await fetch(`/api/admin/rides/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: form.title, date: form.date, location: form.location || null,
          distance_km: form.distance_km ? Number(form.distance_km) : null, story: form.story || null,
          cover_photo_key: form.cover_photo_key || null, route_geojson: geojson, is_public: form.is_public }) })
      if (!r.ok) { const d = await r.json(); toast.error(d.error || 'Erreur'); setSaving(false); return }
      toast.success('Sauvegardé')
    } catch (e) { toast.error('Erreur: ' + e.message) }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!rideId) { onClose(); return }
    if (!confirm('Supprimer définitivement ?')) return
    const r = await fetch(`/api/admin/rides/${rideId}`, { method: 'DELETE' })
    if (r.ok) { toast.success('Supprimé'); onClose() }
  }

  const handleGpxFile = async (file) => {
    if (!rideId) { const id = await createRide(); if (!id) return }
    const text = await file.text()
    const r = await fetch(`/api/admin/rides/${rideId}/gpx`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text })
    if (!r.ok) { const d = await r.json(); toast.error(d.error || 'Erreur GPX'); return }
    const d = await r.json()
    toast.success(`GPX importé : ${d.points} points, ${d.computed_km} km`)
    if (d.ride.route_geojson?.coordinates) setRoutePoints(d.ride.route_geojson.coordinates.map(c => [c[1], c[0]]))
    if (d.ride.distance_km) setForm(f => ({ ...f, distance_km: d.ride.distance_km }))
  }

  const handleFiles = async (files) => {
    let id = rideId
    if (!id) {
      id = await createRide()
      if (!id) return
    }
    setUploading(true)
    try {
      for (const file of files) {
        // Extract EXIF GPS client-side
        let gps_lat = null, gps_lng = null, taken_at = null
        try {
          const exif = await exifr.parse(file, { gps: true })
          if (exif?.latitude) gps_lat = exif.latitude
          if (exif?.longitude) gps_lng = exif.longitude
          if (exif?.DateTimeOriginal) taken_at = new Date(exif.DateTimeOriginal).toISOString()
        } catch (e) { /* ignore */ }

        const presignRes = await fetch('/api/admin/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, content_type: file.type, ride_id: id }) })
        if (!presignRes.ok) { toast.error('Erreur signature'); continue }
        const { url, key } = await presignRes.json()
        const putRes = await fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
        if (!putRes.ok) { toast.error(`Échec ${file.name}`); continue }
        const regRes = await fetch('/api/admin/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ride_id: id, r2_key: key, gps_lat, gps_lng, taken_at }) })
        if (regRes.ok) {
          const d = await regRes.json()
          setPhotos(prev => [...prev, d.photo])
          if (!form.cover_photo_key) setForm(f => ({ ...f, cover_photo_key: key }))
        }
      }
      toast.success('Photos uploadées')
    } catch (e) { toast.error('Erreur: ' + e.message) }
    setUploading(false)
  }

  const deletePhoto = async (photoId) => {
    if (!confirm('Supprimer cette photo ?')) return
    const r = await fetch(`/api/admin/photos/${photoId}`, { method: 'DELETE' })
    if (r.ok) { setPhotos(prev => prev.filter(p => p.id !== photoId)); toast.success('Supprimée') }
  }

  const movePhoto = async (idx, dir) => {
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= photos.length) return
    const next = [...photos]
    ;[next[idx], next[newIdx]] = [next[newIdx], next[idx]]
    setPhotos(next)
    await fetch(`/api/admin/rides/${rideId}/photos-order`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: next.map(p => p.id) }) })
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-zinc-950/80 border-b border-zinc-900">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Button onClick={onClose} variant="ghost" size="sm"><X className="w-4 h-4 mr-1" /> Fermer</Button>
          <div className="flex gap-2">
            {rideId && <Button onClick={handleDelete} variant="outline" size="sm" className="border-red-500/40 text-red-400 hover:bg-red-500/10"><Trash2 className="w-4 h-4 mr-1" /> Supprimer</Button>}
            <Button onClick={handleSave} disabled={saving} className="bg-orange-500 hover:bg-orange-600"><Save className="w-4 h-4 mr-1" /> {saving ? '…' : 'Sauvegarder'}</Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl space-y-6">
        <h1 className="font-display text-4xl">{isNew ? 'NOUVELLE SORTIE' : 'ÉDITER LA SORTIE'}</h1>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div><Label>Titre *</Label><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="bg-zinc-950 border-zinc-800" /></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><Label>Date *</Label><Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="bg-zinc-950 border-zinc-800" /></div>
              <div><Label>Lieu</Label><Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="ex: Vallée du Lot" className="bg-zinc-950 border-zinc-800" /></div>
              <div><Label>Distance (km)</Label><Input type="number" value={form.distance_km} onChange={e => setForm({ ...form, distance_km: e.target.value })} className="bg-zinc-950 border-zinc-800" /></div>
            </div>
            <div><Label>Récit</Label><Textarea value={form.story} onChange={e => setForm({ ...form, story: e.target.value })} rows={8} placeholder="Racontez la sortie…" className="bg-zinc-950 border-zinc-800" /></div>
            <div className="flex items-center gap-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
              <Switch checked={form.is_public} onCheckedChange={v => setForm({ ...form, is_public: v })} />
              <div className="flex-1">
                <Label className="cursor-pointer flex items-center gap-2"><Globe className="w-4 h-4 text-emerald-400" /> Lien public actif</Label>
                <p className="text-xs text-zinc-500 mt-1">Si activé, la sortie est consultable via /share/{rideId || '<id>'} sans mot de passe.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader><CardTitle className="flex items-center gap-2"><ImageIcon className="w-5 h-5" /> Photos ({photos.length})</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <label className="block">
              <input type="file" multiple accept="image/*" onChange={e => handleFiles(Array.from(e.target.files || []))} disabled={uploading} className="hidden" />
              <div className="border-2 border-dashed border-zinc-700 hover:border-orange-500/50 rounded-xl p-8 text-center cursor-pointer transition">
                <Upload className="w-8 h-8 mx-auto text-zinc-500 mb-2" />
                <p className="text-zinc-300 font-medium">{uploading ? 'Upload en cours…' : 'Cliquez ou déposez vos photos'}</p>
                <p className="text-zinc-500 text-xs mt-1">Les coordonnées GPS EXIF sont extraites automatiquement</p>
              </div>
            </label>
            {photos.length > 0 && (
              <div className="space-y-2">
                {photos.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-3 p-2 bg-zinc-950 border border-zinc-800 rounded-lg">
                    <div className="w-16 h-16 rounded bg-zinc-800 overflow-hidden flex-shrink-0">
                      {p.url && <img src={p.url} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0 text-sm">
                      <div className="text-zinc-400 truncate">{p.r2_key.split('/').pop()}</div>
                      {p.gps_lat && <div className="text-xs text-emerald-400">📍 {Number(p.gps_lat).toFixed(4)}, {Number(p.gps_lng).toFixed(4)}</div>}
                    </div>
                    <button onClick={() => setForm(f => ({ ...f, cover_photo_key: p.r2_key }))} className={`px-2 py-1 rounded text-xs ${form.cover_photo_key === p.r2_key ? 'bg-orange-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}>Cover</button>
                    <button onClick={() => movePhoto(idx, -1)} disabled={idx === 0} className="p-1 text-zinc-500 hover:text-orange-400 disabled:opacity-30"><ChevronUp className="w-4 h-4" /></button>
                    <button onClick={() => movePhoto(idx, 1)} disabled={idx === photos.length - 1} className="p-1 text-zinc-500 hover:text-orange-400 disabled:opacity-30"><ChevronDown className="w-4 h-4" /></button>
                    <button onClick={() => deletePhoto(p.id)} className="p-1.5 rounded bg-red-500/20 hover:bg-red-500/40 text-red-400"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="w-5 h-5" /> Itinéraire</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <label className="block">
              <input type="file" accept=".gpx" onChange={e => { const f = e.target.files?.[0]; if (f) handleGpxFile(f); e.target.value = '' }} className="hidden" />
              <Button asChild variant="outline" className="border-zinc-700 cursor-pointer">
                <span><FileUp className="w-4 h-4 mr-1" /> Importer un GPX</span>
              </Button>
            </label>
            <p className="text-sm text-zinc-400">Ou cliquez sur la carte pour tracer l'itinéraire à la main.</p>
            <MapView points={routePoints} editable={true} onChange={setRoutePoints} height={450} />
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
