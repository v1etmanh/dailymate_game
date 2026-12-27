import { installOffline } from './services/Offline'
import { GameEngine } from './engine/GameEngine'
import { SaveManager } from './services/SaveManager'
import { AssetManager } from './services/AssetManager'

const game = { engine:new GameEngine(), saves:new SaveManager(), assets:new AssetManager() }
async function boot() {
  const manifest = await game.assets.load('./catalog.json') as Record<string,string>
  // Existing inline commands and old saves use these two live bindings.
  Object.defineProperties(window,{
    route:{get:()=>game.engine.scenes.route,set:value=>{game.engine.scenes.route=value}},
    db:{get:()=>game.saves.state,set:value=>{game.saves.state=value}}
  })
  Object.assign(window, {game}, await game.assets.catalog(manifest))
  const loadModule = (path:string) => import(/* @vite-ignore */ new URL(path,document.baseURI).href)
  await loadModule('./mascot.js')
  await loadModule('./game/index.js')
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    installOffline()
  }
}
boot().catch(error => {
  document.getElementById('view')!.textContent = 'Chưa mở được bếp. Hãy kiểm tra kết nối và tải lại trang.'
  console.error(error)
})
