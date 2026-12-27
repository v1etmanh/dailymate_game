export function installOffline() {
  if (!('serviceWorker' in navigator)) return
  const status = document.createElement('output')
  status.id = 'offlineStatus'
  status.setAttribute('aria-live','polite')
  document.body.append(status)
  const show = (text:string) => {
    status.hidden = false
    status.textContent = text
  }
  const sw = navigator.serviceWorker
  let timer = 0
  function retry(){
    show('Chưa tải đủ để chơi ngoại tuyến. Sẽ thử lại khi có mạng và đủ dung lượng.')
    window.clearTimeout(timer)
    if(navigator.onLine) timer = window.setTimeout(register,60000)
  }
  function ready(){
    window.clearTimeout(timer)
    show('Đã sẵn sàng chơi ngoại tuyến')
    timer = window.setTimeout(()=>{ status.hidden=true },3500)
  }
  sw.addEventListener('message',({data})=>{
    if (data?.type==='offline-error') retry()
    if (data?.type==='offline-progress') show('Đang tải để chơi ngoại tuyến · '+data.percent+'%')
    if (data?.type==='offline-ready') ready()
  })
  async function register(){
    try {
      const existing = await sw.getRegistration()
      if(existing?.active && !navigator.onLine) {
        existing.active.postMessage('verify')
        return
      }
      const reg = await sw.register('./sw.js',{updateViaCache:'none'})
      if (reg.waiting) show('Bản mới sẽ áp dụng khi mở lại game')
      else if (reg.active && !reg.installing) reg.active.postMessage('verify')
      reg.addEventListener('updatefound',()=>{
        reg.installing?.addEventListener('statechange',()=>{
          if(reg.waiting && reg.active) show('Bản mới sẽ áp dụng khi mở lại game')
        })
      })
    } catch { retry() }
  }
  window.addEventListener('online',register)
  void register()
}
