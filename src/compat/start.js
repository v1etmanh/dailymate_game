import { $, btn, cleanup, closeSheet, esc, link, next, panel, pets } from '../ui/app.js'
import { AudioEngine } from '../services/audio.js'
import { GameApiService, topup } from '../services/api.js'
import { NAV_EN, PAGE_EN, isEn, journal, tr } from '../ui/extras.js'
import { bindGuestSwipe, chef, current, customers, home, orders, settings, wallet } from '../scenes/diner.js'
import { closeMarket3D, cook, market, paintDishWait, riverRun } from '../scenes/cook.js'
import { daily, draw, mountGacha, recipes, stopGachaAnim } from '../scenes/progress.js'
import { doctor, quiz } from '../scenes/doctor.js'
import { finishIntro, introState, maybeStartIntro, skipIntro } from '../scenes/intro.js'
import { fridge } from '../scenes/fridge.js'
import { getDish, guest, level, queue, save, warmth } from '../systems/model.js'
import { hall, scheduleHallArrival, stopHallTimer, tickPatience } from '../scenes/hall.js'
import { ico, uiSvg } from '../ui/visuals.js'
import { migrateDiner, paintShiftHud, syncCookPeek } from '../systems/shift.js'
import { mountMarketStage, stopMarketStage } from '../scenes/bear_rig.js'
import { benchLayout, mountPot } from '../scenes/seasoning.js'
import { munOpen, munPending } from '../scenes/mun.js'
import { openStarterBox } from '../systems/engine.js'
import { paintMeals } from '../scenes/service.js'
import { paintService } from '../scenes/trial.js'
import { paintShop, shop } from '../scenes/shop.js'
import { practice } from '../scenes/slicing.js'

$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet()}
addEventListener('keydown',e=>{if(e.key==='Escape')introState?.open?skipIntro():route==='river'?closeMarket3D():closeSheet()})

const pages={home:['Gian bếp',home],hall:['Sảnh quán',hall],orders:['Đơn hàng',orders],cook:['Cắt & nấu',cook],practice:['Thớt tập cắt',practice],fridge:['Tủ lạnh',fridge],market:['Chợ mua sỉ',market],river:['Đi chợ qua sông',riverRun],customers:['Sổ thực khách',customers],chef:['Đầu bếp',chef],shop:['Cửa hàng',shop],recipes:['Sổ công thức',recipes],draw:['Máy quay bí kíp',draw],doctor:['Bác sĩ Mèo',doctor],quiz:['Đi chợ ôn tập',quiz],daily:['Bản tin ngày',daily],journal:['Nhật ký quầy',journal],topup:['Nạp Chuông',topup],settings:['Cài đặt',settings]}
function links(){return Object.entries(pages).filter(([k])=>k!=='river').map(([k,[t]])=>link(isEn()?(PAGE_EN[k]||t):t,k,'side '+(k===route?'on':''))).join('')}
function go(p){
 const from=scenes.navigate(p)
 if(typeof introState==='object'&&introState.open&&route!=='home')finishIntro(true)
 render()
 if(route==='fridge'&&from!==route)document.querySelector('.fridgeFrame')?.classList.add('arriving')
}
function render(keep=false){
 handoff=null
 const y=keep?$('view').scrollTop:0
 closeSheet()
 document.body.classList.toggle('still',!db.settings.motion)
 $('device').classList.toggle('large',db.settings.large)
 $('rail').innerHTML=`<div class="brand"><b>${tr('Bếp Mèo','Cat Kitchen')}</b><small>${tr('Dịu Dàng','Cozy Diner')}</small></div>`+links()
 document.body.classList.toggle('riverMode',route==='river')
 $('view').className=route
 game.engine.scenes.render(route,()=>{ $('view').innerHTML=pages[route][1]() })
 const bar=[['home',ico('nav_home',30),tr('Trang chủ',NAV_EN.home)],['draw',uiSvg('draw_gift','ico'),tr('Đập hộp','Draw')],['customers',ico('nav_customers',30),tr('Thực khách',NAV_EN.customers)],['doctor',ico('nav_doctor',30),tr('Bác sĩ Mèo',NAV_EN.doctor)],['shop',ico('nav_shop',30),tr('Cửa hàng',NAV_EN.shop)]]
 $('bottom').innerHTML=bar.map(([p,i,t])=>link(`<b>${i}</b>${t}`,p,p===route?'active':'')).join('')
 $('reference').innerHTML=panel(`<h2>${esc(db.player.name)}</h2>${mascot('chef',125)}${wallet()}<p>Lv ${level()} · ${db.cat.xp} EXP</p>${db.served} ${tr('món','dishes')} · ${warmth()} ${tr('ấm cúng','warmth')}`)+panel(tr('Đơn đang chờ','Waiting Orders')+queue().map((o,i)=>o?btn(guest(o.guest).name+' · '+getDish(o.recipe).name,`seatIndex=${i};go('orders')`,'line'):'').join('')+next(tr('Vào bếp nấu','Start Cooking'),'cook'))
 if(!['home','hall'].includes(route))demo=null
 paintShiftHud();pets($('view'));paintMeals();syncCookPeek();cleanup()
 if($('kitchen'))$('kitchen').srcdoc=kitchen
 $('view').scrollTop=y;save()
 AudioEngine?.syncScene?.()
 if(munPending())munOpen()
}
const scenes=game.engine.scenes
for(const id of Object.keys(pages))scenes.register(id,{})
scenes.register('home',{enter:()=>{paintService();scheduleHallArrival()},exit:stopHallTimer})
scenes.register('hall',{enter:scheduleHallArrival,exit:stopHallTimer})
scenes.register('cook',{enter(){
  mountPot()
  paintDishWait(current())
  const tab=$('view').querySelector('.prepTab[aria-pressed=true]')
  if(tab)tab.parentElement.scrollLeft=tab.offsetLeft-tab.parentElement.offsetLeft-(tab.parentElement.clientWidth-tab.clientWidth)/2
 },exit:()=>benchLayout.disconnect()})
scenes.register('draw',{enter:mountGacha,exit:stopGachaAnim})
scenes.register('market',{enter:mountMarketStage,exit:stopMarketStage})
scenes.register('orders',{enter:()=>{scheduleHallArrival();bindGuestSwipe()},exit:stopHallTimer})
scenes.register('shop',{enter:paintShop})
migrateDiner()
patienceInterval=game.engine.start(tickPatience,save,()=>{
 const dest=location.hash.slice(1)
 if(route==='cook'&&['orders','hall'].includes(dest)){
  history.replaceState({},'','#home')
  go('home')
 }else go(dest)
})
GameApiService.init()
go(location.hash.slice(1))
maybeStartIntro()


if(db.introSeen&&!db.starterSpun&&!introState.open)openStarterBox()
