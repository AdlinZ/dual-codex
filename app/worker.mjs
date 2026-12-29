import {parentPort,workerData} from 'node:worker_threads'
import {detectProfileTargets} from '../scripts/lib/profile-store.mjs'
import {createHash} from 'node:crypto'
import path from 'node:path'
if(workerData.type==='detect') parentPort.postMessage(detectProfileTargets())
else {
  const {openIndex,refreshIndex,readDailySummary}=await import('../scripts/lib/session-index.mjs')
  const now=new Date()
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i-6,12)
    return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
  })
  const sources=new Map(), accounts={}
  for(const {home,id} of workerData.sources){
    const normalized=process.platform==='win32'?path.resolve(home).toLowerCase():path.resolve(home)
    if(!sources.has(normalized)){
      let db
      try {
        const key=createHash('sha256').update(home).digest('hex')
        db=openIndex(path.join(workerData.directory,key+'.sqlite'))
        const summary=refreshIndex(db,home,{retentionDays:7})
        if(summary.failedFiles) throw new Error('Incomplete data')
        sources.set(normalized,days.map(day=>readDailySummary(db,day).tokens.total))
      } catch {sources.set(normalized,null)}
      finally {db?.close()}
    }
    accounts[id]=sources.get(normalized)?.at(-1)??null
  }
  const values=[...sources.values()]
  const totals=values.includes(null)?null:days.map((_,i)=>values.reduce((sum,row)=>sum+row[i],0))
  parentPort.postMessage({accounts,days,totals,time:Date.now()})
}