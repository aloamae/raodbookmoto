import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getSql, ensureMigrated } from '@/lib/db';
import { getPresignedUploadUrl, publicUrlForKey, deleteR2Object } from '@/lib/r2';
import { createToken, getSession, setSessionCookieHeader, clearSessionCookieHeader, authenticateAdmin, hashPassword } from '@/lib/auth';
import { parseGpx, distanceKmFromGeoJson } from '@/lib/gpx';

function json(data, init = {}) { return NextResponse.json(data, init); }
function isGroup(s) { return s && (s.role === 'group' || s.role === 'admin'); }
function isAdmin(s) { return s && s.role === 'admin'; }

async function handleRoute(request, { params }) {
  const { path = [] } = params;
  const route = `/${path.join('/')}`;
  const method = request.method;

  try {
    // ============ AUTH ============
    if (route === '/auth/me' && method === 'GET') {
      const s = await getSession(request);
      return json({
        authenticated: !!s,
        role: s?.role || null,
        admin_name: s?.name || null,
        configured: {
          db: !!process.env.DATABASE_URL,
          r2: !!(process.env.R2_ACCESS_KEY_ID && process.env.R2_BUCKET_NAME && process.env.R2_ENDPOINT),
          group_pwd: !!process.env.GROUP_PASSWORD,
          admin_pwd: !!process.env.ADMIN_PASSWORD,
        },
      });
    }

    if (route === '/auth/group-login' && method === 'POST') {
      const body = await request.json();
      const expected = process.env.GROUP_PASSWORD || 'moto2025';
      if (body.password !== expected) return json({ error: 'Mot de passe incorrect' }, { status: 401 });
      const token = await createToken({ role: 'group' });
      const r = json({ ok: true, role: 'group' });
      r.headers.set('Set-Cookie', setSessionCookieHeader(token));
      return r;
    }

    if (route === '/auth/admin-login' && method === 'POST') {
      const body = await request.json();
      await ensureMigrated();
      const user = await authenticateAdmin({ email: body.email || null, password: body.password });
      if (!user) return json({ error: 'Identifiants incorrects' }, { status: 401 });
      const token = await createToken({ role: 'admin', uid: user.id, name: user.name, email: user.email });
      const r = json({ ok: true, role: 'admin', name: user.name });
      r.headers.set('Set-Cookie', setSessionCookieHeader(token));
      return r;
    }

    if (route === '/auth/logout' && method === 'POST') {
      const r = json({ ok: true });
      r.headers.set('Set-Cookie', clearSessionCookieHeader());
      return r;
    }

    // ============ PUBLIC SHARE (no auth) ============
    if (route.startsWith('/share/') && method === 'GET') {
      await ensureMigrated();
      const sql = getSql();
      const id = path[1];
      const rideRows = await sql`SELECT * FROM rides WHERE id = ${id} AND is_public = TRUE`;
      if (rideRows.length === 0) return json({ error: 'Sortie introuvable ou non publique' }, { status: 404 });
      const ride = rideRows[0];
      const photos = await sql`SELECT id, r2_key, caption, sort_order, gps_lat, gps_lng FROM photos WHERE ride_id = ${id} ORDER BY sort_order ASC, created_at ASC`;
      return json({
        ride: {
          ...ride,
          cover_url: ride.cover_photo_key ? publicUrlForKey(ride.cover_photo_key) : null,
          photos: photos.map(p => ({ ...p, url: publicUrlForKey(p.r2_key) })),
        },
      });
    }

    const session = await getSession(request);

    // ============ STATS ============
    if (route === '/stats' && method === 'GET') {
      if (!isGroup(session)) return json({ error: 'Auth requise' }, { status: 401 });
      await ensureMigrated();
      const sql = getSql();
      const r = await sql`SELECT
        (SELECT COUNT(*)::int FROM rides) AS total_rides,
        (SELECT COALESCE(SUM(distance_km), 0)::int FROM rides) AS total_km,
        (SELECT COUNT(*)::int FROM photos) AS total_photos,
        (SELECT COUNT(*)::int FROM rides WHERE route_geojson IS NOT NULL) AS rides_with_route`;
      const allRoutes = await sql`SELECT id, title, route_geojson FROM rides WHERE route_geojson IS NOT NULL`;
      return json({ stats: r[0], routes: allRoutes });
    }

    // ============ RIDES ============
    if (route === '/rides' && method === 'GET') {
      if (!isGroup(session)) return json({ error: 'Auth requise' }, { status: 401 });
      await ensureMigrated();
      const sql = getSql();
      const rows = await sql`
        SELECT r.id, r.title, r.date, r.location, r.distance_km, r.cover_photo_key, r.is_public,
               (SELECT COUNT(*)::int FROM photos p WHERE p.ride_id = r.id) AS photo_count,
               (SELECT COUNT(*)::int FROM comments c WHERE c.ride_id = r.id) AS comment_count
        FROM rides r ORDER BY r.date DESC, r.created_at DESC`;
      return json({ rides: rows.map(r => ({ ...r, cover_url: r.cover_photo_key ? publicUrlForKey(r.cover_photo_key) : null })) });
    }

    if (route.startsWith('/rides/') && path.length === 2 && method === 'GET') {
      if (!isGroup(session)) return json({ error: 'Auth requise' }, { status: 401 });
      await ensureMigrated();
      const sql = getSql();
      const id = path[1];
      const rideRows = await sql`SELECT * FROM rides WHERE id = ${id}`;
      if (rideRows.length === 0) return json({ error: 'Sortie introuvable' }, { status: 404 });
      const ride = rideRows[0];
      const photos = await sql`SELECT id, r2_key, caption, sort_order, gps_lat, gps_lng FROM photos WHERE ride_id = ${id} ORDER BY sort_order ASC, created_at ASC`;
      const comments = await sql`SELECT id, author_name, content, created_at FROM comments WHERE ride_id = ${id} ORDER BY created_at DESC`;
      return json({
        ride: {
          ...ride,
          cover_url: ride.cover_photo_key ? publicUrlForKey(ride.cover_photo_key) : null,
          photos: photos.map(p => ({ ...p, url: publicUrlForKey(p.r2_key) })),
          comments,
        },
      });
    }

    // ============ COMMENTS ============
    if (route.startsWith('/rides/') && path[2] === 'comments' && method === 'POST') {
      if (!isGroup(session)) return json({ error: 'Auth requise' }, { status: 401 });
      await ensureMigrated();
      const sql = getSql();
      const id = path[1];
      const body = await request.json();
      if (!body.author_name || !body.content) return json({ error: 'Nom et message requis' }, { status: 400 });
      const cid = uuidv4();
      const rows = await sql`
        INSERT INTO comments (id, ride_id, author_name, content)
        VALUES (${cid}, ${id}, ${body.author_name.slice(0, 50)}, ${body.content.slice(0, 1000)})
        RETURNING id, author_name, content, created_at`;
      return json({ comment: rows[0] });
    }

    if (route.startsWith('/admin/comments/') && method === 'DELETE') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const sql = getSql();
      await sql`DELETE FROM comments WHERE id = ${path[2]}`;
      return json({ ok: true });
    }

    // ============ ADMIN: RIDES ============
    if (route === '/admin/rides' && method === 'POST') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const body = await request.json();
      await ensureMigrated();
      const sql = getSql();
      const id = uuidv4();
      const rows = await sql`
        INSERT INTO rides (id, title, date, location, distance_km, story)
        VALUES (${id}, ${body.title}, ${body.date}, ${body.location || null}, ${body.distance_km || null}, ${body.story || null})
        RETURNING *`;
      return json({ ride: rows[0] });
    }

    if (route.startsWith('/admin/rides/') && path.length === 3 && method === 'PUT') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const id = path[2];
      const body = await request.json();
      await ensureMigrated();
      const sql = getSql();
      const rows = await sql`
        UPDATE rides SET title=${body.title}, date=${body.date}, location=${body.location || null},
          distance_km=${body.distance_km || null}, story=${body.story || null},
          cover_photo_key=${body.cover_photo_key || null},
          route_geojson=${body.route_geojson ? JSON.stringify(body.route_geojson) : null}::jsonb,
          is_public=${!!body.is_public}, updated_at=NOW()
        WHERE id=${id} RETURNING *`;
      if (rows.length === 0) return json({ error: 'Sortie introuvable' }, { status: 404 });
      return json({ ride: rows[0] });
    }

    if (route.startsWith('/admin/rides/') && path.length === 3 && method === 'DELETE') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const id = path[2];
      await ensureMigrated();
      const sql = getSql();
      const photos = await sql`SELECT r2_key FROM photos WHERE ride_id = ${id}`;
      const ride = await sql`SELECT cover_photo_key FROM rides WHERE id = ${id}`;
      await sql`DELETE FROM rides WHERE id = ${id}`;
      for (const p of photos) { try { await deleteR2Object(p.r2_key); } catch {} }
      if (ride[0]?.cover_photo_key) { try { await deleteR2Object(ride[0].cover_photo_key); } catch {} }
      return json({ ok: true });
    }

    // GPX upload: PUT raw text body to /api/admin/rides/:id/gpx
    if (route.startsWith('/admin/rides/') && path[3] === 'gpx' && method === 'POST') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const id = path[2];
      const text = await request.text();
      const geojson = parseGpx(text);
      if (!geojson) return json({ error: 'GPX invalide ou sans points' }, { status: 400 });
      const km = distanceKmFromGeoJson(geojson);
      const sql = getSql();
      const rows = await sql`UPDATE rides SET route_geojson=${JSON.stringify(geojson)}::jsonb,
        distance_km=COALESCE(distance_km, ${km}), updated_at=NOW() WHERE id=${id} RETURNING *`;
      return json({ ride: rows[0], computed_km: km, points: geojson.coordinates.length });
    }

    // ============ ADMIN: UPLOAD URL ============
    if (route === '/admin/upload-url' && method === 'POST') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const body = await request.json();
      const ext = (body.filename || 'jpg').split('.').pop().toLowerCase();
      const safeExt = ext.replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
      const key = `roadbook/${body.ride_id || 'misc'}/${uuidv4()}.${safeExt}`;
      const url = await getPresignedUploadUrl(key, body.content_type || 'application/octet-stream');
      return json({ url, key, public_url: publicUrlForKey(key) });
    }

    // ============ ADMIN: PHOTOS ============
    if (route === '/admin/photos' && method === 'POST') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const body = await request.json();
      await ensureMigrated();
      const sql = getSql();
      const id = uuidv4();
      // Compute next sort_order
      const last = await sql`SELECT COALESCE(MAX(sort_order), -1) AS maxo FROM photos WHERE ride_id = ${body.ride_id}`;
      const nextOrder = (last[0]?.maxo ?? -1) + 1;
      const rows = await sql`
        INSERT INTO photos (id, ride_id, r2_key, caption, sort_order, gps_lat, gps_lng, taken_at)
        VALUES (${id}, ${body.ride_id}, ${body.r2_key}, ${body.caption || null}, ${nextOrder},
                ${body.gps_lat || null}, ${body.gps_lng || null}, ${body.taken_at || null})
        RETURNING *`;
      const ride = await sql`SELECT cover_photo_key FROM rides WHERE id = ${body.ride_id}`;
      if (ride[0] && !ride[0].cover_photo_key) {
        await sql`UPDATE rides SET cover_photo_key = ${body.r2_key}, updated_at = NOW() WHERE id = ${body.ride_id}`;
      }
      return json({ photo: { ...rows[0], url: publicUrlForKey(rows[0].r2_key) } });
    }

    if (route.startsWith('/admin/photos/') && path.length === 3 && method === 'DELETE') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const id = path[2];
      const sql = getSql();
      const rows = await sql`DELETE FROM photos WHERE id = ${id} RETURNING r2_key, ride_id`;
      if (rows[0]) {
        try { await deleteR2Object(rows[0].r2_key); } catch {}
        await sql`UPDATE rides SET cover_photo_key = NULL WHERE id = ${rows[0].ride_id} AND cover_photo_key = ${rows[0].r2_key}`;
      }
      return json({ ok: true });
    }

    // Reorder photos: PUT /api/admin/rides/:id/photos-order body: {order: [photoId,...]}
    if (route.startsWith('/admin/rides/') && path[3] === 'photos-order' && method === 'PUT') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const body = await request.json();
      const sql = getSql();
      for (let i = 0; i < body.order.length; i++) {
        await sql`UPDATE photos SET sort_order = ${i} WHERE id = ${body.order[i]}`;
      }
      return json({ ok: true });
    }

    // ============ ADMIN: USERS ============
    if (route === '/admin/users' && method === 'GET') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      await ensureMigrated();
      const sql = getSql();
      const users = await sql`SELECT id, email, name, created_at FROM admin_users ORDER BY created_at DESC`;
      return json({ users });
    }

    if (route === '/admin/users' && method === 'POST') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const body = await request.json();
      if (!body.email || !body.password) return json({ error: 'Email et mot de passe requis' }, { status: 400 });
      await ensureMigrated();
      const sql = getSql();
      const hash = await hashPassword(body.password);
      const id = uuidv4();
      try {
        const rows = await sql`INSERT INTO admin_users (id, email, password_hash, name)
          VALUES (${id}, ${body.email.toLowerCase()}, ${hash}, ${body.name || null}) RETURNING id, email, name, created_at`;
        return json({ user: rows[0] });
      } catch (e) {
        if (e.message?.includes('unique') || e.message?.includes('duplicate')) {
          return json({ error: 'Cet email existe déjà' }, { status: 409 });
        }
        throw e;
      }
    }

    if (route.startsWith('/admin/users/') && method === 'DELETE') {
      if (!isAdmin(session)) return json({ error: 'Admin requis' }, { status: 403 });
      const sql = getSql();
      await sql`DELETE FROM admin_users WHERE id = ${path[2]}`;
      return json({ ok: true });
    }

    return json({ error: `Route ${route} not found` }, { status: 404 });
  } catch (error) {
    console.error('API Error:', error);
    return json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export const GET = handleRoute;
export const POST = handleRoute;
export const PUT = handleRoute;
export const DELETE = handleRoute;
export const PATCH = handleRoute;
export const OPTIONS = handleRoute;
