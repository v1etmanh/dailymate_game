// Explicit maintenance command. Ordinary builds never contact a CDN.
import {mkdir, readFile, writeFile, rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import sharp from 'sharp'

const revision = '593c94b29948258cbabc8e437ceecffe624f7c65'
const repo = 'concop19/daily-mate-assets'
const cache = '.dish-cache'
const target = 'assets/dishes'
await mkdir(cache,{recursive:true})
await mkdir(target,{recursive:true})
const treePath = cache+'/tree.json'
async function download(url) {
  const response = await fetch(url,{signal:AbortSignal.timeout(25000)})
  if(!response.ok) throw Error('HTTP '+response.status)
  return Buffer.from(await response.arrayBuffer())
}
let tree
try {tree = JSON.parse(await readFile(treePath))} catch {
  tree = JSON.parse(await download('https://api.github.com/repos/'+repo+'/git/trees/'+revision+'?recursive=1'))
  await writeFile(treePath,JSON.stringify(tree))
}
if(tree.sha!==revision || tree.truncated) throw Error('Unexpected image index')
const catalog = JSON.parse(await readFile('data/dishes.json','utf8').then(s=>s.replace(/^\uFEFF/,''))).data
const files = tree.tree.filter(x=>/^food_anime\/dish_\d+\.jpg$/.test(x.path))
const ids = new Set(catalog.map(row=>String(row.id)))
if(files.length!==ids.size || files.some(f=>!ids.has(f.path.match(/dish_(\d+)/)[1]))) throw Error('Image IDs differ from catalog')
const hosts = ['https://concop19.github.io/daily-mate-assets/', 'https://raw.githubusercontent.com/'+repo+'/'+revision+'/', 'https://cdn.jsdelivr.net/gh/'+repo+'@'+revision+'/']
const valid = (file,bytes) => bytes.length===file.size && createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===file.sha
async function convert(file) {
  const name = file.path.split('/')[1]
  const dest = target+'/'+name.replace('.jpg','.webp')
  const src = cache+'/'+name
  let bytes = await readFile(src).catch(()=>null)
  if(!bytes || !valid(file,bytes)) {
    for(let n=0;n<hosts.length;n++) {
      try {
        bytes=await download(hosts[n]+file.path)
        if(!valid(file,bytes)) throw Error('Image mismatch')
        await writeFile(src,bytes)
        break
      } catch(err) {
        if(n===hosts.length-1) throw err
        await sleep(500*(n+1))
      }
    }
  }
  const webp = await sharp(bytes).rotate().resize(256,256,{fit:'inside',withoutEnlargement:true})
    .webp({quality:80,effort:5}).toBuffer()
  await writeFile(dest+'.part',webp)
  await rename(dest+'.part',dest)
  return webp.length
}
let index=0,done=0,size=0
const failed=[]
async function worker(){
  while(index<files.length){
    const file=files[index++]
    try {
      const length=await convert(file)
      size+=length
      if(++done%100===0) console.log(done,size)
    } catch(err) {
      failed.push(file.path)
      if(failed.length<=5) console.error(file.path,err.message,err.cause?.message)
      if(failed.length>=15 && done===0) throw err
    }
  }
}
await Promise.all(Array.from({length:10},worker))
console.log({done,size,failed:failed.length})
if(failed.length) process.exitCode=1
