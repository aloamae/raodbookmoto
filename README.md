# 🏍️ Road Book Moto

Carnet de route privé pour groupe de motards. Récits, photos géolocalisées, itinéraires GPX et carte interactive.

**Stack** : Next.js 14 (App Router) · Neon PostgreSQL · Cloudflare R2 · Leaflet/OpenStreetMap · Tailwind/shadcn · Vercel-ready

---

## ✨ Fonctionnalités

- 🔒 **Accès groupe protégé** par mot de passe partagé
- 👤 **Multi-admins** (master via env + comptes email/password en base avec bcrypt)
- 📷 **Galerie photos** uploadée vers R2 via URLs presignées (jamais d'expo des credentials)
- 🗺️ **Itinéraire** : import GPX (Garmin, Sygic, Calimoto, etc.) ou tracé manuel à la souris
- 📍 **EXIF GPS auto** : les photos avec coordonnées GPS apparaissent comme pins sur la carte
- 💬 **Commentaires** par sortie (avec persistance du nom dans localStorage)
- 🌍 **Lien public partageable** `/share/:id` (toggle par sortie)
- 📊 **Stats globales** : km cumulés, sorties, photos, carte synthèse multi-routes
- 🎨 **UI sombre moto** (orange/rouge, Bebas Neue)

---

## 🚀 Déploiement Vercel

### 1. Pousser sur Git

```bash
git add .
git commit -m "Road book moto"
git push
```

### 2. Variables d'environnement (Vercel → Settings → Environment Variables)

| Variable | Description | Exemple |
|---|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string | `postgresql://user:pwd@ep-xxx.neon.tech/db?sslmode=require` |
| `R2_ACCOUNT_ID` | Cloudflare account ID | (32 chars hex) |
| `R2_ACCESS_KEY_ID` | R2 token Access Key (Object Read & Write) | (32 chars hex) |
| `R2_SECRET_ACCESS_KEY` | R2 token Secret Access Key | (64 chars hex) |
| `R2_BUCKET_NAME` | Nom du bucket | `roadtripmoto` |
| `R2_PUBLIC_BASE_URL` | URL publique R2.dev (subdomain activé) | `https://pub-xxx.r2.dev` |
| `R2_ENDPOINT` | Endpoint S3 R2 | `https://<account>.r2.cloudflarestorage.com` |
| `GROUP_PASSWORD` | Mot de passe partagé du groupe | `motoCopains2025!` |
| `ADMIN_PASSWORD` | Master admin (login sans email) | `superSecret2025!` |
| `AUTH_SECRET` | Clé HMAC pour les cookies JWT (>32 chars) | `aléatoire-très-long...` |

💡 Pour générer un `AUTH_SECRET` aléatoire :
```bash
openssl rand -base64 48
```

### 3. CORS sur le bucket R2 (Cloudflare → R2 → bucket → Settings → CORS Policy)

```json
[
  {
    "AllowedOrigins": [
      "https://VOTRE-PROJET.vercel.app",
      "https://votre-domaine.com"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

⚠️ **Indispensable** sinon les uploads depuis le navigateur seront bloqués par le navigateur (CORS preflight).

### 4. Public access R2 (une seule fois)

Cloudflare Dashboard → R2 → bucket `roadtripmoto` → Settings → **R2.dev subdomain** → **Allow Access**.
L'URL `https://pub-XXXXXX.r2.dev` est celle à mettre dans `R2_PUBLIC_BASE_URL`.

---

## 🛠️ Développement local

```bash
yarn install
cp .env.example .env.local   # remplissez les valeurs
yarn dev                      # http://localhost:3000
```

Le schéma PostgreSQL est créé automatiquement au premier appel API (voir `lib/db.js` → `ensureMigrated`).

---

## 📁 Architecture

```
app/
├── api/[[...path]]/route.js    # tous les endpoints API
├── page.js                     # gate + liste des sorties
├── sortie/[id]/page.js         # détail (récit, carte, galerie, commentaires)
├── share/[id]/page.js          # version publique sans auth
├── stats/page.js               # KPI + carte synthèse
├── admin/page.js               # admin (rides + users)
└── layout.js
lib/
├── db.js                       # Neon + auto-migrations
├── r2.js                       # S3 client R2 + presigned URLs
├── auth.js                     # JWT cookie + bcrypt
└── gpx.js                      # parser GPX → GeoJSON
components/
├── MapView.js                  # Leaflet (route + photo pins)
└── ui/                         # shadcn
```

### Endpoints API principaux

- `POST /api/auth/group-login` `{password}` — cookie groupe
- `POST /api/auth/admin-login` `{password}` ou `{email,password}` — cookie admin
- `GET /api/rides` — liste (groupe)
- `GET /api/rides/:id` — détail + photos + commentaires (groupe)
- `GET /api/share/:id` — détail public si `is_public=true` (no auth)
- `GET /api/stats` — KPI + tous les itinéraires (groupe)
- `POST /api/admin/rides` — créer (admin)
- `PUT /api/admin/rides/:id` — éditer (admin) — accepte `is_public`, `route_geojson`
- `POST /api/admin/rides/:id/gpx` (text body) — import GPX → route_geojson + km
- `POST /api/admin/upload-url` `{filename, content_type, ride_id}` — URL presignée PUT R2
- `POST /api/admin/photos` `{ride_id, r2_key, gps_lat, gps_lng, taken_at}` — enregistrer après upload
- `PUT /api/admin/rides/:id/photos-order` `{order: [photoId,...]}` — réordonner
- `POST /api/rides/:id/comments` `{author_name, content}` — commenter (groupe)
- `POST /api/admin/users` / `GET /api/admin/users` / `DELETE /api/admin/users/:id` — gérer les admins secondaires

### Schéma PostgreSQL

```sql
rides(id uuid pk, title, date, location, distance_km, story,
      route_geojson jsonb, cover_photo_key, is_public bool,
      created_at, updated_at)

photos(id uuid pk, ride_id fk, r2_key, caption, sort_order,
       gps_lat, gps_lng, taken_at, created_at)

comments(id uuid pk, ride_id fk, author_name, content, created_at)

admin_users(id uuid pk, email unique, password_hash, name, created_at)
```

---

## 🔐 Modèle de sécurité

- **Cookies JWT HttpOnly** signés HMAC (jose). Cookie unique avec `role: "group" | "admin"`.
- **R2 jamais exposé côté client** : tous les accès passent par des presigned URLs générées côté serveur.
- **bcryptjs** pour les mots de passe des admins secondaires (10 rounds).
- **Master fallback** : `ADMIN_PASSWORD` env var permet de se connecter sans email.
- ⚠️ Les UUIDs des sorties non-publiques ne sont pas devinables, mais ne bypassent **pas** l'auth groupe pour `/sortie/:id`.

---

## 🚧 Idées d'évolutions

- Multi-langue (FR/EN)
- Export PDF d'une sortie
- Notifications email aux membres lors d'une nouvelle sortie
- Photos drag-and-drop reorder (actuellement boutons ↑↓)
- Itinéraire optimisé sur routes routables (OSRM/GraphHopper)
- Météo automatique du jour de la sortie

---

Made with 🏍️ for riders, by riders.
