// Run after the production build. Compare real output paths, not just text references:
// dynamic names (e.g. fridge bins and recipe IDs) do not appear literally in source.
import {readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs'
function inventory(root) {
  const files=new Map()
  for (const item of readdirSync(root,{recursive:true,withFileTypes:true})) {
    if (!item.isFile()) continue
    const path=item.parentPath.replaceAll('\\','/')+'/'+item.name
    files.set(path.slice(root.length+1),statSync(path).size)
  }
  return files
}
const src=inventory('assets'), out=inventory('dist')
const files=JSON.parse(readFileSync('dist/sw.js','utf8').split('\n')[0].slice('const FILES='.length).split(',VERSION=')[0])
const ids=JSON.parse(readFileSync('dist/data/dishCatalog.json','utf8')).map(row=>row[0])
const sum=rows=>rows.reduce((s,n)=>s+n,0)
const used=new Set(JSON.parse(readFileSync('.web/images.json','utf8')))
const dishes=ids.map(id=>'assets/dishes/dish_'+id+'.webp')
for (const key of [...dishes,...Array.from(used, f=>f.replace(/\.png$/,'.webp'))]) {
  if(!out.get(key)||!files[key]) throw Error('Missing offline image '+key)
}
if([...out.keys()].some(k=>/\.(mp4|wav|png|mov|webm)$/i.test(k))) throw Error('Unexpected legacy media')
const rows=['Đường dẫn trong assets,Dung lượng byte,Ghi chú']
for(const [path,bytes] of src){
  if(!/\.(png|jpg|jpeg|wav|mp4|webm|mov|glb|blend|zip|webp|mp3|ogg)$/i.test(path) && !path.startsWith('market3d/ui/'))continue
  if(out.has('assets/'+path)||used.has('assets/'+path))continue
  const reason=path.startsWith('onboardVideo/')?'Mở đầu dùng bộ intro-comic':
    path.includes('/preview/')?'Bản xem trước':
    path.endsWith('.wav')?'Chợ dùng OGG':
    path.endsWith('.glb')?'Chợ dùng mobile.js':
    path.includes('/ui/')?'Bộ mẫu chợ':
    path.endsWith('.zip')||path.endsWith('.blend')?'Tệp sản xuất':
    path.startsWith('doctor/')&&path.split('/').length>2?'Ảnh gốc học viện':'Không có trong bản web'
  rows.push('"'+path.replaceAll('"','""')+'",'+bytes+','+reason)
}
writeFileSync('media-excluded.csv','\uFEFF'+rows.join('\r\n')+'\r\n')
console.log({excluded:rows.length-1,images:dishes.length,bytes:sum(dishes.map(f=>out.get(f))),
  png:used.size,uiBytes:sum(Array.from(used,f=>out.get(f.replace(/\.png$/,'.webp')))),
  release:sum([...out.values()])})
