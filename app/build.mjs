import electron from 'electron'
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Resource,Data} from 'resedit'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..')
const out=path.resolve(process.argv[2]||'dist/DualCodex')
const app=path.join(out,'resources/app')
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Build on Windows x64')
const runtime=path.dirname(electron)
const {version}=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'))
const parts=version.split('.').map(Number)
mkdirSync(out,{recursive:true})
cpSync(runtime,out,{recursive:true,filter:p=>!['electron.exe','default_app.asar'].includes(path.basename(p))&&(!p.endsWith('.pak')||path.basename(path.dirname(p))!=='locales'||/^(en-US|zh-CN)\.pak$/.test(path.basename(p)))})
const binary=NtExecutable.from(readFileSync(path.join(runtime,'electron.exe')),{ignoreCert:true})
const resources=NtExecutableResource.from(binary)
const icons=Data.IconFile.from(readFileSync(path.join(import.meta.dirname,'dual.ico'))).icons.map(item=>item.data)
for(const group of Resource.IconGroupEntry.fromEntries(resources.entries)){
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries,group.id,group.lang,icons)
}
const productName='Dual Codex'
for(const v of Resource.VersionInfo.fromEntries(resources.entries)){
  v.setFileVersion(...parts,0,1033)
  v.setProductVersion(...parts,0,1033)
  v.setStringValues({lang:1033,codepage:1200},{ProductName:productName,FileDescription:productName,OriginalFilename:'DualCodex.exe',InternalName:'DualCodex',CompanyName:''})
  v.outputToResourceEntries(resources.entries)
}
resources.outputResource(binary)
writeFileSync(path.join(out,'DualCodex.exe'),Buffer.from(binary.generate()))
for(const file of ['app/poster-prices.json','app/poster-ui.mjs','app/poster.css','app/poster-main.mjs','app/poster-worker.mjs','app/poster-stats.mjs','app/poster-canvas.mjs','electron/renderer/usage-analysis.mjs','config/pricing.json','app/main.mjs','app/settings.mjs','app/clients.mjs','app/bridge.cjs','app/index.html','app/ui.js','app/worker.mjs','app/dual.ico','app/dual.svg','scripts/lib/profile-store.mjs','scripts/lib/profile-transfer.mjs','scripts/lib/session-index.mjs','node_modules/smol-toml','LICENSE']){
  cpSync(path.join(root,file),path.join(app,file),{recursive:true})
}
writeFileSync(path.join(app,'package.json'),JSON.stringify({name:'dual-codex',productName,version,main:'app/main.mjs'}))
