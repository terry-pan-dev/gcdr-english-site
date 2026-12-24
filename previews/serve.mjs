// Run with node --experimental-strip-types previews/serve.mjs
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {getEvent} from '../src/data/events.ts';
const events=['shurangama-12-hour-2027','amitabha-retreat-2027'].map(getEvent);
createServer(async(req,res)=>{
 const path=req.url.split('?')[0];
 if(!['/registration.html','/lunch.html'].includes(path)){res.writeHead(404);res.end();return}
 const html=await readFile(new URL('.'+path,import.meta.url),'utf8');
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 res.end(html.replace('/*EVENTS*/[]',()=>JSON.stringify(events).replaceAll('<','\\u003c')));
}).listen(8765,'127.0.0.1');
