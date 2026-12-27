export interface Order { recipe:string; guest:string; prep?: {cut:number[]} }
export interface Shift { active:boolean; open:boolean }
export interface Save {
  version:1
  currencies: Record<string,number>
  fridgeGrams: Record<string,number>
  player: {id:string; name:string; token?:string}
  recipes: Record<string,unknown>
  counter: {queue:(Order|null)[]}
  shift?: Shift
  settings: {apiUrl?:string}
}
export class SaveManager {
  state!: Save
  constructor(readonly key = 'hotember.diner.academy.v2') {}
  read(): Save | null {
    const raw = localStorage.getItem(this.key)
    return raw ? JSON.parse(raw) : null
  }
  write(data:Save) {
    localStorage.setItem(this.key,JSON.stringify(data))
  }
  portable(data:Save) {
    const result = structuredClone(data)
    delete result.player.token
    delete result.settings.apiUrl
    return result
  }
  parse(raw:string):Save {
    const data = JSON.parse(raw)
    const record = (v:unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
    if (data?.version!==1 || !record(data.player) || typeof data.player.name!=='string'
      || !record(data.recipes) || !record(data.currencies) || !Number.isFinite(data.currencies.fish)
      || !record(data.fridgeGrams) || !Object.values(data.fridgeGrams).every(Number.isFinite)
      || (data.counter && !Array.isArray(data.counter.queue))) throw Error('Invalid save')
    data.settings ??= {}
    return this.portable(data)
  }
  backup() {
    const previous = localStorage.getItem(this.key)
    if(previous) localStorage.setItem(this.key+'.backup',previous)
  }
}
