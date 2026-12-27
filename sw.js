// FILES and VERSION are injected by scripts/offline.mjs. A new worker only
// activates after all files are verified and the previous tabs have closed.
const scope = self.registration.scope
const prefix = 'hotember:' + scope + ':'
const nameFor = version => prefix + version
const current = nameFor(VERSION)
const url = path => new URL(path,scope).href
const announce = async data => {
  for (const client of await clients.matchAll({includeUncontrolled:true})) {
    if (client.url.startsWith(scope)) client.postMessage(data)
  }
}
async function fill() {
  const cache = await caches.open(current)
  const previous = (await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current)
  const sources = []
  for(const key of previous) {
    const old = await caches.open(key)
    const info = await old.match(url('.version'))
    if(info) sources.push([old,await info.json()])
  }
  // Enumerate cache keys once. Reopening the game must not read thousands
  // of image bodies to determine whether the release is complete.
  const present = new Set((await cache.keys()).map(request=>request.url))
  const files = Object.entries(FILES).filter(([path])=>!present.has(url(path)))
  // pop() processes the main game first, then the larger image collection.
  files.sort(([a],[b])=>Number(b.startsWith('assets/dishes/'))-Number(a.startsWith('assets/dishes/')))
  let done=0
  async function worker() {
    while(files.length) {
      const [path,hash]=files.pop()
      const href=url(path)
      let response
      for(const [old,manifest] of sources) {
        if(manifest[path]===hash) response=await old.match(href)
        if(response) break
      }
      response ??= await fetch(href,{cache:'no-cache',integrity:'sha256-'+hash})
      if(!response.ok) throw Error(path)
      await cache.put(href,response)
      if(++done%20===0) await announce({type:'offline-progress',percent:Math.floor(100*done/total)})
    }
  }
  const total=files.length
  if(!total && await cache.match(url('.version'))) return
  const results=await Promise.allSettled(Array.from({length:6},worker))
  if(results.some(r=>r.status==='rejected')) throw Error('Incomplete release')
  await cache.put(url('.version'),new Response(JSON.stringify(FILES)))
}
let pending
function verify() {
  pending ??= fill().catch(async err=>{
    await announce({type:'offline-error'})
    throw err
  }).finally(()=>{pending=null})
  return pending
}
self.addEventListener('install',event=>event.waitUntil(verify()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith(prefix)&&k!==current) await caches.delete(k)
  await clients.claim()
  await announce({type:'offline-ready'})
})()))
self.addEventListener('message',event=>{
  if(event.data==='verify') event.waitUntil(verify().then(()=>announce({type:'offline-ready'})))
})
async function serve(request,path) {
  const cache=await caches.open(current)
  const key=url(path)
  if(path==='daily_feed.json' && navigator.onLine) {
    try {
      const fresh=await fetch(request)
      if(fresh.ok) return fresh
    } catch {}
  }
  const saved=await cache.match(key)
  if(!saved) return fetch(request)
  // Media elements may seek within cached audio while disconnected.
  const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range')||'')
  if(!range) return saved
  const blob=await saved.blob()
  const start=Number(range[1]), end=Math.min(blob.size-1,Number(range[2]||blob.size-1))
  if(start>end) return new Response(null,{status:416})
  return new Response(blob.slice(start,end+1,blob.type),{status:206,headers:{
    'Content-Range':'bytes '+start+'-'+end+'/'+blob.size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
  }})
}
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(scope)) return
  const path=decodeURIComponent(req.url.slice(scope.length).split(/[?#]/)[0])||'index.html'
  if(Object.hasOwn(FILES,path)) event.respondWith(serve(req,path))
})
