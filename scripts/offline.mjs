import {readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const hash = bytes => createHash('sha256').update(bytes).digest('base64')
const files = {}
for (const file of readdirSync('dist',{recursive:true,withFileTypes:true})) {
  if (!file.isFile()) continue
  const path = file.parentPath.replaceAll('\\','/')+'/'+file.name
  const key = path.slice('dist/'.length)
  if (key !== 'sw.js') files[key] = hash(readFileSync(path))
}
const source = readFileSync('sw.js','utf8')
const manifest = JSON.stringify(files)
const version = hash(source+manifest)
writeFileSync('dist/sw.js', 'const FILES='+manifest+',VERSION='+JSON.stringify(version)+';\n'+source)
console.log('Offline files:',Object.keys(files).length)
