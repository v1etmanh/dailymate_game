// The existing templates and Chrome scenarios still call names such as go()
// and assign db/seatIndex. Keep a live bridge for these during migration.
import ts from 'typescript'
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {dirname} from 'node:path'
const groups = [
  'banh weather economy briefing rotation guidance',
  'mun model engine api audio app visuals extras dialogue diner trial',
  'service hall slicing seasoning bear_rig cook fridge progress',
  'doctor lessons academy shop intro shift wash_art scrub wash_audio wash playtest start'
]
const paths = []
for(const name of groups.join(' ').split(' ')) {
  const path = ['systems','scenes','ui','services','compat']
    .map(dir => dir+'/'+name+'.js').find(file => existsSync('src/'+file))
  if(!path) throw Error('Missing '+name)
  const source = readFileSync('src/'+path,'utf8')
  const ast = ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)
  const bindings = new Map()
  for(const stmt of ast.statements) {
    if(ts.isFunctionDeclaration(stmt) && stmt.name) bindings.set(stmt.name.text,true)
    if(ts.isVariableStatement(stmt)) {
      for(const d of stmt.declarationList.declarations) {
        if(!ts.isIdentifier(d.name)) throw Error('Unsupported declaration in '+path)
        bindings.set(d.name.text,!(stmt.declarationList.flags & ts.NodeFlags.Const))
      }
    }
  }
  const descriptors = [...bindings].map(([key,mutable]) =>
    key+':{configurable:true,get:()=>'+key+(mutable?',set:value=>{'+key+'=value}':'')+'}')
  const out = '.web/public/game/'+path
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,'\nObject.defineProperties(globalThis,{\n'+descriptors.join(',\n')+'\n})\n'+source)
  paths.push('./'+path)
}
writeFileSync('.web/public/game/index.js', paths.map(p=>'import '+JSON.stringify(p)).join('\n'))
