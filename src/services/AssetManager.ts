// Static files live in Cache Storage. Only decoded data in use lives here.
export class AssetManager {
  private animations = new Map<Node,()=>void>()
  track(node:Node, dispose:()=>void) {
    this.animations.get(node)?.()
    this.animations.set(node,dispose)
  }
  releaseDetached() {
    for(const [node,dispose] of this.animations) {
      if(!node.isConnected) {
        dispose()
        this.animations.delete(node)
      }
    }
  }
  get activeAnimations() { return this.animations.size }
  private pending = new Map<string,Promise<unknown>>()
  load(path:string) {
    let task = this.pending.get(path)
    if (!task) {
      task = fetch(path).then(response => {
        if(!response.ok) throw Error(path+' '+response.status)
        return path.endsWith('.json') ? response.json() : response.text()
      }).catch(error => { this.release(path); throw error })
      this.pending.set(path, task)
    }
    return task
  }
  release(path:string) { this.pending.delete(path) }
  async catalog(paths: Record<string,string>) {
    const entries = await Promise.all(Object.entries(paths).map(async ([key,path]) =>
      [key,await this.load(path)] as const))
    for (const path of Object.values(paths)) this.release(path)
    return Object.fromEntries(entries)
  }
}
