import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {ensureFile,syncClients,ordered,instructions} from '../app/clients.mjs'
import {defaultSystemProfile,listProfiles,buildLaunchPlan} from './lib/profile-store.mjs'
import {estimateUsageEvent} from '../app/poster-stats.mjs'

function fixture(t){
  const root=mkdtempSync(path.join(os.tmpdir(),'dual-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const file=ensureFile(root)
  const list=()=>[defaultSystemProfile(root,{codexHome:path.join(root,'default')}),...listProfiles(root)]
  return {root,file,list}
}
test('Repeated edits preserve independent profiles and never delete them',t=>{
  const {list,file,root}=fixture(t)
  assert.equal(syncClients(root,list).size,0)
  writeFileSync(file,'clients=["Studio","Lab"]')
  syncClients(root,list)
  const first=list()
  syncClients(root,list)
  assert.deepEqual(list().map(p=>p.id),first.map(p=>p.id))
  writeFileSync(file,'clients=["Lab"]')
  const order=syncClients(root,list)
  assert.equal(ordered(list(),order)[0].name,'Lab')
  assert.equal(list().length,3)
  const dirs=first.map(p=>buildLaunchPlan(p,'desktop',{targets:{desktop:{available:true,executable:'mock.exe'}},environment:{},defaultCodexHome:first[0].paths.codexHome}).environment.CODEX_HOME)
  assert.equal(new Set(dirs).size,3)
  assert(existsSync(path.join(dirs[1],'config.toml')))
  assert(!instructions(root,[{name:'Lab',config:'example',secret:'not-for-output'}]).includes('not-for-output'))
})
test('Invalid entries fail before profile creation',t=>{
  const {list,file,root}=fixture(t)
  for(const invalid of ['clients=["X","x"]','clients=["A"," "]','clients=["A",1]','clients=[','unknown=[]']){
    writeFileSync(file,invalid)
    assert.throws(()=>syncClients(root,list))
    assert.equal(list().length,1)
  }
})
test('Poster estimates distinguish cached, regular and unpriced usage',()=>{
  const {standardUSDPerMillion:models}=JSON.parse(readFileSync('app/poster-prices.json'))
  const price=model=>estimateUsageEvent({model,input:100000,cachedInput:50000,output:1000},{pricing:{models}},{costMode:'standard',relayMultiplier:1})
  assert.equal(price('unlisted').priced,false)
  assert(Math.abs(price('gpt-6.3-astra').total-0.46)<1e-8)
})
test('The release version matches the public docs',()=>{
  const {version}=JSON.parse(readFileSync('package.json'))
  assert.equal(JSON.parse(readFileSync('package-lock.json')).version,version)
  for(const file of ['README.md','CHANGELOG.md','site/index.html'])assert(readFileSync(file,'utf8').includes('v'+version))
})
