import fs from 'node:fs';
const f=JSON.parse(fs.readFileSync('content/fighters.json','utf8'));
const p=JSON.parse(fs.readFileSync('content/powers.json','utf8'));
const a=JSON.parse(fs.readFileSync('content/arenas.json','utf8'));
const checks=[['45 fighters',f.length===45],['15 pilot fighters',f.filter(x=>x.availability==='pilot').length===15],['150 powers',p.length===150],['25 pilot powers',p.filter(x=>x.availability==='pilot').length===25],['30 arenas',a.length===30],['15 pilot arenas',a.filter(x=>x.availability==='pilot').length===15],['unique ids',new Set([...f,...p,...a].map(x=>x.id)).size===f.length+p.length+a.length],['arena props/NPC/events',a.every(x=>x.uniqueProps.length>=5&&x.interactiveNPC.length>=3&&x.uniqueEvents.length>=2)]];
for(const [name,ok] of checks)console.log((ok?'PASS ':'FAIL ')+name);
if(checks.some(x=>!x[1]))process.exit(1);
