import {workerData,parentPort} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {DatabaseSync,backup} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import path from 'node:path'
import {openIndex,refreshIndex,readIndexedEvents} from '../scripts/lib/session-index.mjs'
import {aggregateUsage,buildPeriodReview,filterUsageEvents} from '../electron/renderer/usage-analysis.mjs'
import {posterGroups,posterTimeline,estimateUsageEvent} from './poster-stats.mjs'
const pricing=JSON.parse(readFileSync(new URL('../config/pricing.json',import.meta.url),'utf8'))
const rates=JSON.parse(readFileSync(new URL('./poster-prices.json',import.meta.url),'utf8')).standardUSDPerMillion
Object.assign(pricing.models,rates)
pricing.longContext.modelPrefixes.push(...Object.keys(rates))
const estimate=e=>estimateUsageEvent(e,{pricing},{costMode:'standard',relayMultiplier:1})
const cache=new Map()
async function read(source){
  const home=path.resolve(source.home).toLowerCase()
  if(cache.has(home))return cache.get(home)
  const file=path.join(workerData.directory,'poster-'+createHash('sha256').update(home).digest('hex')+'.sqlite')
  if(!existsSync(file)&&existsSync(source.seed)){
    let original
    try{original=new DatabaseSync(source.seed,{readOnly:true});await backup(original,file)}
    catch{}finally{original?.close()}
  }
  const db=openIndex(file)
  try{
    if(refreshIndex(db,source.home).failedFiles)throw Error('Incomplete')
    const events=readIndexedEvents(db).map(e=>({...e,account:source.name}))
    cache.set(home,events)
    return events
  }finally{db.close()}
}
async function summarize(q){
  const selected=workerData.sources.filter(s=>q.id==='all'||s.id===q.id)
  if(!selected.length)throw Error('Source unavailable')
  const rows=new Set()
  for(const s of selected)rows.add(await read(s))
  const all=[...rows].flat()
  const sourceName=q.id==='all'?'全部账号':selected[0].name
  const projects=new Map(all.map(e=>[e.projectId,e.project]))
  const models=[...new Set(all.map(e=>e.model))]
  const base={sourceName,options:{models,projects:[...projects]},filters:[q.model,projects.get(q.project)].filter(Boolean).join(' · ')}
  const events=filterUsageEvents(all,{range:q.period?'all':q.range,model:q.model,projectId:q.project,customStart:q.start,customEnd:q.end})
  const groups=(field,label)=>posterGroups(events,field,label).slice(0,1)
  if(q.period){
    const {currentEvents,previousEvents,...report}=buildPeriodReview(events,{period:q.period,offset:q.offset,estimate})
    report.accounts=posterGroups(currentEvents,'account').slice(0,1).map(a=>({source:{name:a.label},aggregate:{total:a.total}}))
    report.tasks=posterGroups(currentEvents,'sessionId','project').slice(0,1)
    report.models=posterGroups(currentEvents,'model').slice(0,1)
    return {...base,report,reportPeriod:q.period}
  }
  return {...base,usageRange:q.range,rangeLabel:q.label,aggregate:aggregateUsage(events,estimate),
    projects:groups('projectId','project'),tasks:groups('sessionId'),models:groups('model'),
    timeline:posterTimeline(events,q.range)}
}
let latest,working=false
parentPort.on('message',async q=>{
  latest=q
  if(working)return
  working=true
  while(latest){
    const current=latest
    latest=null
    try{parentPort.postMessage({seq:current.seq,data:await summarize(current)})}
    catch{parentPort.postMessage({seq:current.seq,error:true})}
  }
  working=false
})