import {execFileSync} from 'node:child_process'
import {createReadStream,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const meta=JSON.parse(readFileSync('package.json','utf8'))
const file='DualCodex-v'+meta.version+'-windows-x64.zip'
execFileSync('tar.exe',['-a','-cf','dist/'+file,'-C','dist','DualCodex'],{stdio:'inherit'})
const hash=createHash('sha256')
for await(const chunk of createReadStream('dist/'+file))hash.update(chunk)
const line=hash.digest('hex')+'  '+file+'\n'
writeFileSync('dist/'+file+'.sha256',line)
console.log(line)
