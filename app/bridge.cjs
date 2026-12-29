const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('lite',{
  poster:q=>ipcRenderer.send('poster-query',q),
  closePoster:()=>ipcRenderer.send('poster-close'),
  onPoster:fn=>ipcRenderer.on('poster-response',(_,msg)=>fn(msg)),
  savePoster:(bytes,name)=>ipcRenderer.invoke('poster-save',bytes,name),
  menu:()=>ipcRenderer.send('config-menu'),
  onChange:fn=>ipcRenderer.on('clients-changed',()=>fn()),
  onNotice:fn=>ipcRenderer.on('notice',(_,text)=>fn(text)),
  accounts:()=>ipcRenderer.invoke('accounts'),
  open:id=>ipcRenderer.invoke('open',id),
  today:()=>ipcRenderer.invoke('today')
})