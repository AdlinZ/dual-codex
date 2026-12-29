import {app,dialog,ipcMain} from 'electron'
import {Worker} from 'node:worker_threads'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
export function installPosters(win,profiles,root){
  let worker
  function stop(){
    const old=worker
    worker=null
    old?.terminate()
  }
  win.on('closed',stop)
  ipcMain.on('poster-close',stop)
  ipcMain.on('poster-query',(_,query)=>{
    if(!worker){
      const list=profiles()
      const sources=list.map(p=>{
        const standard=p.usageSource==='default'
        const seed=standard?'codex-day.sqlite':'codex-day-profile-'+p.id+'.sqlite'
        return {name:p.name,id:p.id,home:standard?list[0].paths.codexHome:p.paths.codexHome,seed:path.join(path.dirname(root),'usage',seed)}
      })
      const instance=new Worker(new URL('./poster-worker.mjs',import.meta.url),{workerData:{sources,directory:app.getPath('userData')}})
      worker=instance
      instance.on('message',msg=>{if(worker===instance)win.webContents.send('poster-response',msg)})
      instance.on('error',()=>{if(worker===instance){worker=null;win.webContents.send('poster-response',{error:true})}})
    }
    worker.postMessage(query)
  })
  ipcMain.handle('poster-save',async(_,bytes,name)=>{
    if(!(bytes instanceof Uint8Array)||bytes.length>12*1024*1024||Buffer.from(bytes.subarray(0,8)).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid PNG')
    const filename='Dual-Codex-'+String(name).replace(/[^a-z0-9一-龥_-]/gi,'-').slice(0,100)+'.png'
    const {canceled,filePath}=await dialog.showSaveDialog(win,{title:'保存海报',defaultPath:path.join(app.getPath('pictures'),filename),filters:[{name:'PNG',extensions:['png']}]})
    if(canceled||!filePath)return false
    if(path.extname(filePath).toLowerCase()!=='.png')throw Error('PNG only')
    await writeFile(filePath,bytes)
    return true
  })
}