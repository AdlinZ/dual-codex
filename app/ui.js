const $=s=>document.querySelector(s)
const today=$('#today'), statusLine=$('#notice'), counts=new Map()
const num=n=>n.toLocaleString('zh-CN')
const dateKey=()=>new Date().toLocaleDateString('sv-SE')
let cache,cacheKey
function draw(data){
  for(const [id,count] of counts){
    const n=data.accounts[id]
    count.textContent=Number.isFinite(n)?num(n)+' tokens':'暂无数据'
  }
  const values=data.totals
  $('h1').textContent=values?num(values[6]):'暂无数据'
  $('#delta').textContent=!values?'用量读取不完整':values[5]===0?'昨日 0 tokens':
    '较昨日 '+(values[6]>values[5]?'+':'')+((values[6]/values[5]-1)*100).toFixed(1)+'%'
  const sum=values?num(values.reduce((a,b)=>a+b,0))+' tokens':''
  const summary=$('#summary')
  summary.textContent=sum
  $('#bars').replaceChildren()
  values?.forEach((n,i)=>{
    const button=document.createElement('button'), bar=document.createElement('b')
    const label=data.days[i].slice(5).replace('-','/')
    bar.style.height=Math.max(3,65*n/Math.max(1,...values))+'px'
    button.append(bar,i===6?'今天':label)
    const detail=label+' · '+num(n)+' tokens'
    button.setAttribute('aria-label',detail)
    button.onmouseenter=button.onfocus=button.onclick=()=>summary.textContent=detail
    button.onmouseleave=button.onblur=()=>summary.textContent=sum
    $('#bars').append(button)
  })
}
async function refresh(){
  if(today.disabled) return
  today.disabled=true
  $('footer').textContent=cache?'正在更新本地用量…':'正在统计… 可直接打开账号'
  try{
    const data=await window.lite.today()
    if(!data.totals && cache) throw new Error()
    draw(data)
    if(data.totals){
      cache=data
      try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
    }
    $('footer').textContent=data.totals?'本地统计 · '+new Date(data.time).toTimeString().slice(0,5)+' 更新':'部分数据不可用，点击右上角重试'
  }catch{
    $('footer').textContent=cache?'更新失败 · 显示 '+new Date(cache.time).toLocaleString()+' 的统计':'读取失败，点击右上角重试'
    if(!cache){$('h1').textContent='暂无数据';$('#delta').textContent=''; for(const count of counts.values()) count.textContent='暂无数据'}
  }finally{today.disabled=false;if(pending){pending=false;reload()}}
}
$('#config').onclick=()=>window.lite.menu()
window.lite.onNotice(text=>{statusLine.textContent=text})
let pending=false,lastList=''
async function load(){
  const {items,error}=await window.lite.accounts()
  statusLine.textContent=error
  const signature=JSON.stringify(items)
  if(signature===lastList)return
  if(lastList && today.disabled){pending=true;return}
  lastList=signature
  counts.clear()
  cache=null
  $('main').replaceChildren()
  $('h1').textContent='…'
  $('#bars').replaceChildren()
  $('#summary').textContent=''
  $('#delta').textContent='正在读取本地用量'
  for(const {id,name} of items){
    const row=$('template').content.cloneNode(true)
    row.querySelector('i').textContent=Array.from(name)[0]
    const label=row.querySelector('strong')
    label.textContent=label.title=name
    counts.set(id,row.querySelector('span'))
    const open=row.querySelector('button')
    open.setAttribute('aria-label','打开 '+name)
    open.onclick=async()=>{
      open.disabled=true
      statusLine.textContent='正在打开 '+name+'…'
      try{statusLine.textContent=name+' · '+await window.lite.open(id)}
      catch{statusLine.textContent='无法打开，请检查客户端和账号配置'}
      finally{open.disabled=false}
    }
    $('main').append(row)
  }
  cacheKey='usage-'+[...counts.keys()].join(',')
  try{
    const saved=JSON.parse(localStorage.getItem(cacheKey))
    if(saved?.days?.[6]===dateKey()){draw(saved);cache=saved}
  }catch{}
  today.disabled=false
  today.onclick=refresh
  refresh()

}
window.addEventListener('focus',()=>{if(cache && Date.now()-cache.time>300000)refresh()})
const reload=()=>load().catch(()=>{statusLine.textContent='账号列表读取失败，请检查原版配置'})
window.lite.onChange(reload)
reload()