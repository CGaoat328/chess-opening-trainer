import {readFileSync,appendFileSync} from 'node:fs';
let summary='# Dependency audit\n',failed=false;
for(const [label,path] of [['All locked dependencies','audit/all.json'],['Runtime dependencies','audit/runtime.json']]){
 try{
  const report=JSON.parse(readFileSync(path,'utf8'));
  if(report.error||!report.metadata?.vulnerabilities||!report.vulnerabilities)throw Error(report.error?.summary||'Invalid audit response');
  const counts=report.metadata.vulnerabilities;
  summary+='\n## '+label+'\n\n'+Object.entries(counts).map(([k,v])=>k+': '+v).join(' · ')+'\n\n';
  for(const [name,v] of Object.entries(report.vulnerabilities)){
   const fix=v.fixAvailable===true?'Compatible fix reported':v.fixAvailable?.name?'Upgrade '+v.fixAvailable.name+' to '+v.fixAvailable.version+(v.fixAvailable.isSemVerMajor?' (major)':''):'No automatic fix';
   summary+='- '+name+' ('+v.severity+', '+(v.isDirect?'direct':'transitive')+'): '+v.range+' — '+fix+'\n';
   for(const advisory of v.via||[])if(typeof advisory==='object')summary+='  - '+advisory.title+' — '+advisory.url+'\n';
  }
 }catch(e){summary+='\nAudit unavailable: '+label+' — '+String(e)+'\n';failed=true;}
}
console.log(summary);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
if(failed)process.exitCode=1;
