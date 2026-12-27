import {defineConfig} from 'vite'
import {resolve} from 'node:path'
export default defineConfig({
  root:'.web', base:'./',
  build:{outDir:resolve('dist'),emptyOutDir:true,target:'es2022',assetsInlineLimit:0},
  server:{host:'127.0.0.1'}
})
