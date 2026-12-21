import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8').replace(/^\uFEFF/,'')
const assets=Object.fromEntries(['../index.html','../script.js','../styles.css','login.html','studio.html','studio.js','options.js'].map(path=>[path.split('/').pop(),read(path)]))
writeFileSync(new URL('bundle.mjs',import.meta.url),'const assets='+JSON.stringify(assets)+';\n'+read('options.js')+'\n'+read('worker.mjs'))
