// Stand-up-only YouStream gate. No video proxying; preserve upstream stream objects.
const ALLOWLIST = "https://kmortz24-star.github.io/Stand-up-Comedy/youstream-allowlist.json";
const MOVIE_CENTRAL = "https://raw.githubusercontent.com/kmortz24-star/Movie-Central/main/Catalog-Live.json";
const ID = /^(?:tt\d{7,10}|tmdb:\d+)$/;
let memo;
function json(body, status=200) {
  return new Response(JSON.stringify(body), {status, headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Access-Control-Allow-Origin":"*",
    "Access-Control-Allow-Methods":"GET, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type",
    "Cache-Control":"private, no-store"
  }});
}
async function allowed(fetcher) {
  if (memo && memo.until > Date.now()) return memo.value;
  const r = await fetcher(ALLOWLIST, {redirect:"error"});
  if (!r.ok) throw Error("allowlist unavailable");
  const a = await r.json();
  if (a.version !== 1 || !Array.isArray(a.movie) || !Array.isArray(a.series) ||
      a.movie.length < 100 || ![...a.movie,...a.series].every(x => typeof x === "string" && ID.test(x)))
    throw Error("invalid allowlist");
  if (!a.movie_tmdb || typeof a.movie_tmdb !== "object" || Array.isArray(a.movie_tmdb))
    throw Error("missing identity mapping");
  const mc = await fetcher(MOVIE_CENTRAL, {redirect:"error"});
  if (!mc.ok) throw Error("Movie Central catalog unavailable");
  const catalog = (await mc.json()).catalogs;
  const shared = new Set();
  for (const app of ["major","minor"]) {
    const rows = catalog?.[app];
    if (!rows || typeof rows !== "object" || Array.isArray(rows) || !Object.keys(rows).length)
      throw Error("invalid Movie Central catalog");
    for (const ids of Object.values(rows)) {
      if (!Array.isArray(ids) || !ids.every(x => /^\d+$/.test(String(x))))
        throw Error("invalid Movie Central IDs");
      for (const id of ids) shared.add(String(id));
    }
  }
  if (shared.size < 100) throw Error("incomplete Movie Central catalog");
  const movie = new Set(a.movie.filter(id => {
    const tmdb = id.startsWith("tmdb:") ? id.slice(5) : a.movie_tmdb[id];
    // Fail closed on unmapped IDs: can't prove they're absent from Movie Central.
    return /^\d+$/.test(String(tmdb ?? "")) && !shared.has(String(tmdb));
  }));
  const value = {movie, series:new Set(a.series)};
  memo = {value, until:Date.now()+900000};
  return value;
}
function permitted(a,type,id) {
  if (type === "movie") return a.movie.has(id);
  if (type === "series") {
    const m = id.match(/^((?:tt\d{7,10}|tmdb:\d+)):\d+:\d+$/);
    return !!m && a.series.has(m[1]);
  }
  return false;
}
function upstreamBase(env) {
  const u = new URL(env.YOUSTREAM_MANIFEST_URL);
  if (u.protocol !== "https:" || u.hostname !== "youstream.up.railway.app" ||
      u.username || u.password || u.search || u.hash ||
      !u.pathname.endsWith("/manifest.json")) throw Error("bad upstream configuration");
  return u.href.slice(0,-"manifest.json".length);
}
export function createHandler(fetcher=fetch) {
  return async function(request,env) {
    try {
      const url = new URL(request.url);
      const parts = url.pathname.split("/").filter(Boolean);
      // Secret token belongs only in Worker settings and the user's install link.
      if (!env.ACCESS_TOKEN || env.ACCESS_TOKEN.length < 24 || parts.shift() !== env.ACCESS_TOKEN)
        return json({error:"Not found"},404);
      if (request.method === "OPTIONS") return json({});
      if (request.method !== "GET") return json({error:"Method not allowed"},405);
      const isManifest = parts.length===1 && parts[0]==="manifest.json";
      const isStream = parts.length===3 && parts[0]==="stream" && parts[2].endsWith(".json");
      if (!isManifest && !isStream) return json({error:"Not found"},404);
      const a = await allowed(fetcher);
      if (isManifest) {
        const movies = [...a.movie].sort();
        const series = [...a.series].sort().map(x=>x+":");
        return json({id:"com.kevin.youstream.standup.only",version:"1.1.0",name:"YouStream · Stand-Up Only",
          description:"YouTube streams for approved stand-up titles not shared with Movie Central or Beyond.",
          types:["movie","series"],catalogs:[],idPrefixes:[...movies,...series],
          resources:[{name:"stream",types:["movie"],idPrefixes:movies},
                     {name:"stream",types:["series"],idPrefixes:series}]});
      }
      const type = parts[1], id = decodeURIComponent(parts[2].slice(0,-5));
      if (!permitted(a,type,id)) return json({streams:[]});
      const upstream = upstreamBase(env)+"stream/"+type+"/"+encodeURIComponent(id)+".json";
      const r = await fetcher(upstream,{redirect:"error",headers:{Accept:"application/json"}});
      if (!r.ok) return json({streams:[]});
      const data = await r.json();
      // Keep YouStream's playback URLs/ytIds and ordering; no changes to video playback.
      return json({streams:Array.isArray(data.streams)?data.streams:[]});
    } catch {
      // Fail closed. Never print private URLs or contact upstream on failed eligibility.
      return json({streams:[]},503);
    }
  };
}
export default {fetch:createHandler()};
