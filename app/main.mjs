import {installPosters} from './poster-main.mjs'
import {settings} from './settings.mjs'
import { app, BrowserWindow, ipcMain, safeStorage, Menu } from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { Worker } from 'node:worker_threads'
import path from 'node:path'
import { defaultProfilesRoot, defaultSystemProfile, listProfiles, launchResolvedProfile } from '../scripts/lib/profile-store.mjs'

// Continue using the original Lite cache across the product rename.
app.setPath('userData',process.env.DUAL_CODEX_CACHE_DIR || path.join(app.getPath('appData'),'Dual Codex Day Lite'))
app.setAppUserModelId('DualCodex.Desktop')
const root = defaultProfilesRoot()
const system = defaultSystemProfile(root, {codexHome: process.env.CODEX_USAGE_ROOT || process.env.CODEX_HOME})
const profiles = () => [system, ...listProfiles(root)]
let window, discovery, counting
function background(job) {
  return new Promise((resolve,reject) => {
    const worker = new Worker(new URL('./worker.mjs',import.meta.url), {workerData:job})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',()=>reject(new Error('任务已停止')))
  })
}
function targets() {
  if (!discovery) discovery = background({type:'detect'}).catch(error=>{discovery=null; throw error})
  return discovery
}
const config=settings(root,profiles)
ipcMain.handle('accounts',()=>({items:config.accounts().map(({id,name})=>({id,name})),error:config.error}))
ipcMain.on('config-menu',()=>config.menu(window))
ipcMain.handle('today',()=>{
  if (counting) return counting
  counting = background({type:'today', directory:app.getPath('userData'),
    sources:profiles().map(p=>({id:p.id,home:p.usageSource==='default'?system.paths.codexHome:p.paths.codexHome}))})
    .finally(()=>{counting=null})
  return counting
})
ipcMain.handle('open',async (_,id)=>{
  const detected = await targets()
  if (!detected.desktop.available || !existsSync(detected.desktop.executable)) {
    discovery=null
    return '未找到 Codex 桌面客户端'
  }
  const profile=profiles().find(p=>p.id===id)
  if (!profile) return '账号已变更，请重新打开 Dual Codex'
  let providerApiKey
  if(profile.provider.type==='custom' && profile.provider.authMode==='environment') {
    try { providerApiKey=safeStorage.decryptString(readFileSync(path.join(profile.paths.root,'provider-key.bin'))) }
    catch { return '请在原版检查此账号的登录配置' }
  }
  let started
  launchResolvedProfile(root,profile,'desktop',{
    targets:detected, workingDirectory:app.getPath('documents'), providerApiKey,
    defaultCodexHome:system.paths.codexHome,defaultSqliteHome:system.paths.sqliteHome,
    spawnProcess(...args){
      const child=spawn(...args)
      started=new Promise(resolve=>{
        child.once('spawn',()=>resolve('已发送打开请求'))
        child.once('error',()=>resolve('打开失败，请重试'))
      })
      return child
    }
  })
  return started
})
if(!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance',()=>{window?.restore(); window?.focus()})
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(null)
    let height=592
    try { height+=Math.min(2,Math.max(0,profiles().length-2))*72 } catch {}
    window=new BrowserWindow({width:392,height,minWidth:340,minHeight:430,useContentSize:true,
      show:false,darkTheme:true,backgroundColor:'#10131a',icon:path.join(import.meta.dirname,'dual.ico'),
      webPreferences:{preload:path.join(import.meta.dirname,'bridge.cjs'),sandbox:true,contextIsolation:true}})
    config.start(window)
    installPosters(window,profiles,root)
    window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    window.webContents.on('will-navigate',event=>event.preventDefault())
    window.once('ready-to-show',()=>window.show())
    await window.loadFile(path.join(import.meta.dirname,'index.html'))
  })
  app.on('window-all-closed',()=>app.quit())
}
