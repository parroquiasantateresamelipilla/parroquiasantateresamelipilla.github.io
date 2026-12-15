// Trae las últimas publicaciones de las redes de la parroquia y las guarda en el propio sitio:
//   redes.json (datos) y redes/ (fotos). Si una red falla, se conserva lo último que se guardó de ella.
// Con el secreto META_TOKEN lee Facebook e Instagram directamente desde Meta (datos al momento).
// Sin él usa Behold, cuyo plan gratuito solo se renueva una vez al día.
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';

const MAX = 8;
// Se toma solo la clave (EAA…), aunque se haya pegado con comillas, saltos de línea u otro texto
const PEGADO = process.env.META_TOKEN || '';
const TOKEN = (PEGADO.replace(/\s+/g, '').match(/EAA[A-Za-z0-9]{40,}/) || [''])[0];
if (PEGADO && !TOKEN) console.log(`::warning::META_TOKEN no contiene una clave de Meta válida (tiene ${PEGADO.length} caracteres). Se usa Behold.`);
const GRAPH = process.env.GRAPH_URL || 'https://graph.facebook.com';
const leer = f => JSON.parse(readFileSync(f, 'utf8'));
const prev = existsSync('redes.json') ? leer('redes.json') : { posts: [] };

async function json(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => null);
  // Nunca se imprime la dirección: puede llevar la clave
  if (!r.ok || !j) throw new Error(`respuesta ${r.status} ${j?.error?.message || ''}`);
  return j;
}
const graph = (ruta, params) => json(`${GRAPH}/${ruta}?${new URLSearchParams({ ...params, access_token: TOKEN })}`);

async function instagramMeta() {
  const yo = await graph('me', { fields: 'instagram_business_account' });
  const id = yo.instagram_business_account?.id;
  if (!id) throw new Error('la página de Facebook no tiene un Instagram profesional vinculado');
  const j = await graph(`${id}/media`, { fields: 'caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: MAX });
  return j.data.map(p => ({ red: 'Instagram', permalink: p.permalink, timestamp: p.timestamp, caption: p.caption || '', foto: p.thumbnail_url || p.media_url }));
}
async function facebookMeta() {
  const j = await graph('me/published_posts', { fields: 'message,full_picture,permalink_url,created_time', limit: MAX });
  return j.data.map(p => ({ red: 'Facebook', permalink: p.permalink_url, timestamp: p.created_time, caption: p.message || '', foto: p.full_picture }));
}
async function instagramBehold() {
  const j = await json(process.env.BEHOLD_URL || leer('data.json').general.instagramFeed);
  return (Array.isArray(j) ? j : j.posts).map(p => ({ red: 'Instagram', permalink: p.permalink, timestamp: p.timestamp, caption: p.caption || p.prunedCaption || '',
    foto: p.sizes?.medium?.mediaUrl || p.sizes?.large?.mediaUrl || p.thumbnailUrl || p.mediaUrl }));
}

const fuentes = TOKEN ? [['Instagram', instagramMeta], ['Facebook', facebookMeta]] : [['Instagram', instagramBehold]];
let posts = [], bien = 0;
for (const [red, f] of fuentes) {
  try { const p = await f(); posts.push(...p); bien++; console.log(`${red}: ${p.length} publicaciones`); }
  catch (e) { console.log(`::warning::${red} no respondió (${e.message}). Se conserva lo anterior.`); posts.push(...prev.posts.filter(p => p.red === red)); }
}
if (!bien) process.exit(0);

// Lo más nuevo primero; si lo mismo se publicó en ambas redes, queda una sola vez
const vistos = new Set();
posts = posts.filter(p => p.permalink && p.timestamp)
  .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
  .filter(p => { const k = p.caption.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 80); if (!k) return true; if (vistos.has(k)) return false; vistos.add(k); return true; })
  .slice(0, MAX);

// Las direcciones de las fotos vencen, por eso se guardan en el sitio
mkdirSync('redes', { recursive: true });
for (const p of posts) {
  const foto = p.foto; delete p.foto;
  if (p.img) continue; // conservada de antes
  const archivo = `redes/${createHash('sha1').update(p.permalink).digest('hex').slice(0, 12)}.jpg`;
  if (!existsSync(archivo) && foto) {
    try {
      const r = await fetch(foto, { signal: AbortSignal.timeout(30000) });
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('no es una imagen');
      writeFileSync(archivo, Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.log(`::warning::No se pudo guardar una foto (${e.message})`); }
  }
  p.img = existsSync(archivo) ? archivo : '';
}
const usadas = new Set(posts.map(p => p.img));
for (const f of readdirSync('redes')) if (!usadas.has(`redes/${f}`)) unlinkSync(`redes/${f}`);

writeFileSync('redes.json', JSON.stringify({ posts }, null, 1) + '\n');
