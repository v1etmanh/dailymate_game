// Procedural foley uses the existing game mixer context, including offline.
import { AudioEngine } from './audio.js'

const textures = {
  sponge: [800, 3300, .16, .042],
  cloth:  [620, 1900, .16, .036],
  broom:  [1480, 5100, .078, .048],
  mop:    [460, 2300, .19, .046],
  water:  [610, 3450, .15, .043],
  fan:    [240, 870, .11, .019],
  crumbs: [740, 3700, .16, .05]
}
const noiseBank = new WeakMap()
function noise(c) {
  if(!noiseBank.has(c)){
    const b=c.createBuffer(1,c.sampleRate,c.sampleRate)
    const samples=b.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
    noiseBank.set(c,b)
  }
  return noiseBank.get(c)
}

function washFoley(c,kind,force=1) {
  const now=c.currentTime
  function tone(hz,to,delay,duration,volume,type='sine'){
    const src=c.createOscillator(), gain=c.createGain(), t=now+delay
    src.type=type
    src.frequency.setValueAtTime(hz,t)
    src.frequency.exponentialRampToValueAtTime(to,t+duration)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.004)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    src.connect(gain).connect(c.destination)
    src.start(t);src.stop(t+duration)
  }
  if(kind==='correct'){
    tone(659,659,0,.16,.075,'sine')
    tone(988,988,.11,.28,.08,'sine')
    tone(1319,1319,.11,.22,.025,'triangle')
    return
  }
  if(kind==='wrong'){
    tone(220,175,0,.13,.09,'triangle')
    tone(185,145,.15,.18,.095,'triangle')
    return
  }
  if(kind==='shine'){
    tone(784,784,0,.21,.038);tone(1175,1175,.075,.32,.029)
    return
  }
  if(kind==='dish'){
    tone(305,210,0,.083,.069)
    for(const hz of [1040,1770,2790]){
      tone(hz,hz*.995,0,.21,38/hz)
      tone(hz*.94,hz*.94,.064,.13,19/hz)
    }
    return
  }
  if(kind==='bubble'||kind==='sponge'||kind==='water'){
    const count=kind==='bubble'?5:kind==='water'?14:4
    for(let n=0;n<count;n++){
      const hz=330+Math.random()*670
      tone(hz*.58,hz,n*(kind==='water'?.05:.031)+Math.random()*.015,.041,force*(kind==='water'?.019:.036))
    }
    if(kind==='bubble')return
  }
  const [lo,hi,lowGain,highGain]=textures[kind]
  const duration=kind==='water'?.74:kind==='fan'?.64:kind==='crumbs'?.11:kind==='broom'?.215:.165
  const src=c.createBufferSource(), env=c.createGain()
  src.buffer=noise(c)
  src.playbackRate.value=.82+force*.21
  for(const [hz,volume] of [[lo,lowGain],[hi,highGain]]){
    const filter=c.createBiquadFilter(), gain=c.createGain()
    filter.type='bandpass'
    filter.Q.value=kind==='broom'?1.5:.86
    const pitch=hz*(.86+force*.18+Math.random()*.13)
    filter.frequency.setValueAtTime(pitch,now)
    filter.frequency.linearRampToValueAtTime(pitch*.72,now+duration)
    gain.gain.value=volume
    src.connect(filter).connect(gain).connect(env)
  }
  env.gain.setValueAtTime(0,now)
  env.gain.linearRampToValueAtTime(force,now+.022)
  // Irregular bristle contacts and sponge friction break up the noise bed.
  const gap=kind==='broom'?.006:kind==='sponge'?.012:.019
  for(let dt=.026;dt<duration*.76;dt+=gap){
    const level=kind==='broom'?.24+Math.random()*.85:.62+Math.random()*.35
    env.gain.linearRampToValueAtTime(force*level,now+dt)
  }
  env.gain.linearRampToValueAtTime(0,now+duration)
  env.connect(c.destination)
  src.start(now,Math.random()*.12)
  src.stop(now+duration)
}

function washSound(kind,force=1){
  if(!db.settings.sound||document.hidden)return
  const c=AudioEngine.washContext()
  if(!c)return
  if(c.state==='suspended')c.resume().catch(()=>{})
  washFoley(c,kind,force)
}

function washStrokeSound(drag,kind,p) {
  const now=performance.now()
  const length=Math.hypot(p.x-drag.last.x,p.y-drag.last.y)
  const elapsed=Math.max(8,now-(drag.soundTime??now-24))
  drag.soundTime=now
  drag.travel=(drag.travel||0)+length
  if(drag.travel<5||now-(drag.played??-100)<74)return
  drag.played=now
  drag.travel=0
  washSound(kind,.42+Math.min(.65,length/elapsed*.55))
}
export { washSound, washStrokeSound }
