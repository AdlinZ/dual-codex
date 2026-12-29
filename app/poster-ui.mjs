import {createUsagePoster,createPeriodReportPoster} from './poster-canvas.mjs'
const el=id=>document.getElementById(id)
const dialog=el('poster'),view=el('preview'),save=el('savePoster')
const type=el('kind'),source=el('source'),range=el('range'),model=el('model'),project=el('project')
const from=el('from'),to=el('to')
let seq=0,data,canvas,offset=0,filename
function options(select,entries,label){
  const previous=select.value
  select.replaceChildren(new Option(label,''),...entries.map(([id,text])=>new Option(text,id)))
  if([...select.options].some(o=>o.value===previous))select.value=previous
}
function wait(text){
  view.classList.remove('zoom')
  view.textContent=text
  save.disabled=true
  data=canvas=null
}
function query(){
  seq++
  const period=type.value
  const custom=!period&&range.value==='custom'
  range.hidden=!!period
  el('period').hidden=!period
  el('dates').hidden=!custom
  el('next').disabled=offset===0
  el('offset').textContent=offset===0?(period==='month'?'本月':'本周'):(-offset)+(period==='month'?' 个月前':' 周前')
  if(custom&&(!from.value||!to.value||from.value>to.value))return wait('请选择有效的起止日期')
  wait('正在生成海报…')
  window.lite.poster({seq,id:source.value,range:range.value,label:custom?from.value+' 至 '+to.value:range.selectedOptions[0].text,
    start:from.value,end:to.value,model:model.value,project:project.value,period,offset})
}
function render(){
  if(!data)return
  const d=structuredClone(data)
  const masked=el('mask').checked
  if(masked){
    if(source.value!=='all')d.sourceName='个人账号'
    d.filters=[model.value,project.value?'已筛选项目':''].filter(Boolean).join(' · ')
    if(d.report){
      for(const a of d.report.accounts)a.source.name='已隐藏'
      for(const t of d.report.tasks)t.label='已隐藏'
    }else{
      for(const p of d.projects)p.label='已隐藏'
      for(const t of d.tasks)t.id='已隐藏'
    }
  }
  canvas=d.report?createPeriodReportPoster(d):createUsagePoster(d)
  canvas.setAttribute('aria-label','海报预览，点击放大')
  view.replaceChildren(canvas)
  const date=(d.report?.bounds.currentStart||new Date()).toLocaleDateString('sv-SE')
  filename=[d.sourceName,type.value||range.value,date].join('-')
  save.disabled=false
}
window.lite.onPoster(msg=>{
  if(!dialog.open||(msg.seq!=null&&msg.seq!==seq))return
  if(msg.error)return wait('无法生成海报，请关闭后重试')
  try{
    data=msg.data
    options(model,data.options.models.map(m=>[m,m]),'全部模型')
    options(project,data.options.projects,'全部项目')
    render()
  }catch(e){console.error(e);wait('海报绘制失败')}
})
el('showPoster').onclick=async()=>{
  const {items}=await window.lite.accounts()
  source.replaceChildren(new Option('全部账号','all'),...items.map(p=>new Option(p.name,p.id)))
  model.value=project.value=''
  offset=0
  to.value=from.value=new Date().toLocaleDateString('sv-SE')
  el('mask').checked=true
  dialog.showModal()
  query()
}
dialog.onclose=()=>{seq++;window.lite.closePoster();wait('');model.replaceChildren();project.replaceChildren()}
el('cancelPoster').onclick=()=>dialog.close()
el('mask').onchange=render
source.onchange=()=>{model.value=project.value='';query()}
type.onchange=()=>{offset=0;query()}
for(const item of [model,project,range,from,to])item.onchange=query
el('prev').onclick=()=>{offset--;query()}
el('next').onclick=()=>{offset=Math.min(0,offset+1);query()}
view.onclick=()=>{if(canvas)view.classList.toggle('zoom')}
save.onclick=async()=>{
  if(!canvas)return
  save.disabled=true
  const current=canvas
  try{
    const blob=await new Promise(resolve=>current.toBlob(resolve,'image/png'))
    if(await window.lite.savePoster(new Uint8Array(await blob.arrayBuffer()),filename)){
      dialog.close()
      el('notice').textContent='海报已保存'
    }
  }catch{el('saveError').textContent='保存失败，请重试'}
  finally{save.disabled=!canvas}
}