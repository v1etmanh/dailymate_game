export interface Scene {
  enter?(signal: AbortSignal): void
  exit?(): void
}

// A scene may render repeatedly. Resources owned by its previous DOM expire
// before that DOM is replaced, even when the route stays the same.
export class SceneManager {
  route = 'home'
  private current?: Scene
  navigate(target:string) {
    const from = this.route
    if(target==='history') {
      target='shop'
      history.replaceState({},'','#shop')
    }
    this.route=this.routes.has(target) ? target : 'home'
    if(location.hash!=='#'+this.route) history.pushState({from},'','#'+this.route)
    return from
  }
  private bindings = new AbortController()
  private routes = new Map<string, Scene>()
  register(name: string, scene: Scene) { this.routes.set(name, scene) }
  get signal() { return this.bindings.signal }
  leave() {
    this.bindings.abort()
    this.current?.exit?.()
    this.current = undefined
  }
  render(name: string, draw: () => void) {
    this.leave()
    this.bindings = new AbortController()
    this.current = this.routes.get(name)
    draw()
    this.current?.enter?.(this.signal)
  }
}

export class GameClock {
  private id?: number
  start(tick: () => void) {
    // No elapsed-time catch-up for diners. Cleaning uses wall time separately.
    return this.id ??= window.setInterval(tick, 1000)
  }
  patienceAfterTick(seconds:number, preparing:boolean) {
    return Math.max(0, seconds - (preparing ? 0.5 : 1))
  }
  stop() {
    window.clearInterval(this.id)
    this.id = undefined
  }
}

export class GameEngine {
  readonly scenes = new SceneManager()
  readonly clock = new GameClock()
  private lifetime?: AbortController
  start(tick: () => void, save: () => void, navigate: () => void) {
    if (this.lifetime) return
    this.lifetime = new AbortController()
    const options = {signal:this.lifetime.signal}
    window.addEventListener('popstate', navigate, options)
    window.addEventListener('pagehide', () => {
      this.clock.stop()
      save()
    }, options)
    window.addEventListener('pageshow', () => this.clock.start(tick), options)
    return this.clock.start(tick)
  }
  stop() {
    this.lifetime?.abort()
    this.lifetime = undefined
    this.clock.stop()
    this.scenes.leave()
  }
}
