import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import path from 'node:path'
import {parse} from 'smol-toml'
import {createProfile,normalizeProfileName} from '../scripts/lib/profile-store.mjs'

export const fileFor=root=>path.join(root,'dual-codex.toml')
export function ensureFile(root){
  mkdirSync(root,{recursive:true})
  const file=fileFor(root)
  if(!existsSync(file)) writeFileSync(file,`# Dual Codex 客户端配置
# 已有账号自动显示。把新名称写进 clients，保存后自动创建独立客户端。
# 例如 clients = ["工作", "个人"]。名称按此顺序置顶，未列出的账号排在后面。
# 移除名称只取消置顶，保留已有客户端和数据。改名会创建新客户端。
# 每个名称 1 到 40 个字符。首次打开请自行登录。不要填写密码或密钥。
# 每个客户端的 Codex 设置可从右上角菜单分别打开。

clients = []
`,{flag:'wx'})
  return file
}
const key=name=>name.toLowerCase()
export function syncClients(root,list){
  const data=parse(readFileSync(ensureFile(root),'utf8').replace(/^\uFEFF/,''))
  if(!Array.isArray(data.clients)||Object.keys(data).some(k=>k!=='clients')) throw Error('字段无效')
  const names=data.clients.map(normalizeProfileName)
  const order=new Map(names.map((name,i)=>[key(name),i]))
  if(order.size!==names.length) throw Error('名称重复')
  const known=new Set(list().map(p=>key(p.name)))
  for(const name of names) if(!known.has(key(name))) createProfile(root,name)
  return order
}
export function ordered(list,order){
  const rank=p=>order.get(key(p.name))??Infinity
  return list.slice().sort((a,b)=>rank(a)-rank(b))
}
export function instructions(root,list){
  return [
    '请按我的要求配置 Dual Codex。先确认我想新增的客户端名称或要修改的设置。',
    '客户端清单文件 '+fileFor(root),
    '新增独立 Codex 客户端时，在现有 clients 数组末尾追加名称，保留原有条目和注释。例如 clients = ["工作", "个人"]。名称不重复，最多 40 字。UTF-8 保存后运行中的 Dual Codex 会自动创建目录并刷新。不要直接编辑 profiles.json。',
    '修改已有客户端设置时，仅改指定客户端的 config.toml，保留无关配置。请勿读取或复制登录凭据。首次登录由我完成。',
    '当前客户端及对应配置路径',...list.map(p=>JSON.stringify([p.name,p.config]))
  ].join('\n')
}