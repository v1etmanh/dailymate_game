// Only encode the assets selected by build.py. Keep the original PNGs editable.
import sharp from 'sharp'
import {readFile, mkdir} from 'node:fs/promises'
import {dirname} from 'node:path'
const files=JSON.parse(await readFile('.web/images.json','utf8'))
let before=0,after=0
for (const file of files) {
  const input=await readFile(file)
  const dest='.web/public/'+file.replace(/\.png$/,'.webp')
  await mkdir(dirname(dest),{recursive:true})
  const source=await sharp(input).metadata()
  const result=await sharp(input).webp({quality:88,alphaQuality:100,effort:5,smartSubsample:true}).toFile(dest)
  if(result.width!==source.width || result.height!==source.height ||
    (source.hasAlpha && !(await sharp(dest).metadata()).hasAlpha && !(await sharp(input).stats()).isOpaque)) {
    throw Error('Size or transparency mismatch: '+file)
  }
  before+=input.length
  after+=result.size
}
console.log('UI images:',files.length,before,'bytes to',after)
