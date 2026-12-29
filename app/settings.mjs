import {Menu,clipboard} from 'electron'
import {spawn} from 'node:child_process'
import {watch,existsSync} from 'node:fs'
import path from 'node:path'
import {ensureFile,instructions,ordered,syncClients} from './clients.mjs'

export function settings(root,list){
  let order=new Map(), error='', watcher, timer
  const accounts=()=>ordered(list(),order)
  function sync(){
    try{ order=syncClients(root,list); error='' }
    catch{error='配置未完全应用，请检查文件格式、名称和写入权限。'}
  }
  function start(win){
    sync()
    try{
      watcher=watch(root,(_,file)=>{
        if(file && !['dual-codex.toml','profiles.json'].includes(file.toLowerCase()))return
        clearTimeout(timer)
        timer=setTimeout(()=>{
          if(win.isDestroyed())return
          sync()
          win.webContents.send('clients-changed')
        },450)
      })
      watcher.on('error',()=>{if(!win.isDestroyed())win.webContents.send('notice','配置监听已停止，请重新打开程序')})
      win.once('closed',()=>{clearTimeout(timer);watcher.close()})
    }catch{error='配置目录不可用，请检查写入权限'}
  }
  function menu(win){
    const say=text=>{if(!win.isDestroyed())win.webContents.send('notice',text)}
    const edit=file=>{
      try{
        const editor=path.join(process.env.SystemRoot,'System32','notepad.exe')
        const child=spawn(editor,[file],{detached:true,stdio:'ignore'})
        child.once('error',()=>say('无法打开记事本'))
        child.unref()
      }catch{say('无法打开配置文件')}
    }
    const items=accounts().map(p=>({name:p.name,config:path.join(
      p.runtimeSource==='default'?list()[0].paths.codexHome:p.paths.codexHome,'config.toml')}))
    Menu.buildFromTemplate([
      {label:'打开配置文件',click:()=>{try{edit(ensureFile(root))}catch{say('无法创建配置文件')}}},
      {label:'复制给 AI 的配置说明',click:()=>{
        clipboard.writeText(instructions(root,items))
        say('已复制配置说明，粘贴到 AI 对话并写下需求即可')
      }},
      {type:'separator'},
      {label:'打开客户端设置',submenu:items.map(p=>({label:p.name.replaceAll('&','&&'),click:()=>{
        if(existsSync(p.config))edit(p.config)
        else say('该客户端还没有 config.toml')
      }}))}
    ]).popup({window:win})
  }
  return {start,menu,accounts,get error(){return error}}
}