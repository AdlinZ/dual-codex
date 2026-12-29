// Run the real renderer against temporary, synthetic session logs only.
import {app,dialog} from 'electron'
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import {createProfile} from './lib/profile-store.mjs'
import {setTimeout as pause} from 'node:timers/promises'
const tmp=mkdtempSync(path.join(os.tmpdir(),'dual-codex-preview-'))
const dest=path.resolve('dist/preview')
mkdirSync(dest,{recursive:true})
const root=path.join(tmp,'profiles')
const home=path.join(tmp,'default')
Object.assign(process.env,{CODEX_PROFILES_ROOT:root,CODEX_USAGE_ROOT:home,CODEX_HOME:home,CODEX_SQLITE_HOME:home,DUAL_CODEX_CACHE_DIR:path.join(tmp,'cache')})
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('force-device-scale-factor','2')
const second=createProfile(root,'工作空间')
for(const [index,dir] of [home,second.paths.codexHome].entries()){
  const folder=path.join(dir,'sessions')
  mkdirSync(folder,{recursive:true})
  const id='11111111-1111-4111-8111-11111111111'+index
  const cwd=path.join(tmp,'Demo-'+index)
  const lines=[{type:'session_meta',payload:{id,cwd}},{type:'turn_context',payload:{model:'gpt-6.3-astra',cwd}}]
  for(let d=0;d<7;d++){
    for(let i=0;i<8;i++){
      const now=new Date()
      now.setDate(now.getDate()-6+d)
      now.setHours(8+i,0,0,0)
      const n=[26,44,13,35,65,32,52][d]*[2,7,4,6,9,5,8,3][i]*(index?4:7)
      const usage={input_tokens:100*n,cached_input_tokens:68*n,output_tokens:9*n,total_tokens:109*n}
      const timestamp=now.toISOString()
      lines.push({type:'event_msg',timestamp,payload:{type:'task_started',turn_id:'demo-'+d+'-'+i}},
        {type:'turn_context',timestamp,payload:{turn_id:'demo-'+d+'-'+i,model:'gpt-6.3-astra',cwd}},
        {type:'event_msg',timestamp,payload:{type:'token_count',info:{last_token_usage:usage}}})
    }
  }
  writeFileSync(path.join(folder,'rollout-demo-'+id+'.jsonl'),lines.map(x=>JSON.stringify(x)).join('\n'))
}
const limit=setTimeout(()=>app.exit(2),45000)
app.once('browser-window-created',(_,win)=>{
  win.webContents.setBackgroundThrottling(false)
  win.setOpacity(0)
  win.webContents.once('did-finish-load',async()=>{
    const js=script=>win.webContents.executeJavaScript(script)
    async function waitFor(script){
      for(let i=0;i<120;i++){if(await js(script))return;await pause(100)}
      const status=await js("({rows:document.querySelectorAll('article').length,notice:document.querySelector('#notice')?.innerText,busy:document.querySelector('#today')?.disabled})")
      const registered=JSON.parse(readFileSync(path.join(root,'profiles.json'),'utf8')).profiles.length
      throw Error('Timed out waiting for '+script+' '+JSON.stringify({status,registered}))
    }
    async function capture(file){
      win.webContents.invalidate()
      await pause(400)
      writeFileSync(path.join(dest,file+'.png'),(await win.webContents.capturePage()).toPNG())
    }
    try{
      await waitFor("document.querySelectorAll('article').length===2 && !document.querySelector('#today').disabled")
      const total=await js("document.querySelector('h1').textContent")
      assert.equal(total,(52*44*11*109).toLocaleString('zh-CN'))
      await capture('home')
      await js("document.querySelector('#showPoster').click()")
      await waitFor("document.querySelector('#preview canvas')?.width===1200")
      await capture('export')
      const png=path.join(dest,'poster.png')
      dialog.showSaveDialog=async()=>({filePath:png,canceled:false})
      await js("document.querySelector('#savePoster').click()")
      await waitFor("!document.querySelector('#poster').open")
      assert(existsSync(png))
      assert.equal(readFileSync(png).readUInt32BE(20),1600)
      writeFileSync(path.join(root,'dual-codex.toml'),'clients=["Studio"]')
      await waitFor("document.querySelectorAll('article').length===3")
      console.log('Desktop preview passed',total)
      clearTimeout(limit)
      app.exit(0)
    }catch(e){console.error('::error::Desktop preview failed '+String(e).replaceAll(/[\r\n]+/g,' '));app.exit(1)}
  })
})
await import('../app/main.mjs')
