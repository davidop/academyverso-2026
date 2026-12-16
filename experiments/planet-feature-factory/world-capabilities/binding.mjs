import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const sha=/^[a-f0-9]{40}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;
export function eligible(pr,repo,defaultBranch) {
  return pr?.state==='open' && positive(pr.number) && pr.head?.repo?.full_name===repo && pr.base?.repo?.full_name===repo &&
    pr.base.ref===defaultBranch && pr.head.ref?.startsWith('planet-feature/') &&
    sha.test(pr.head.sha) && sha.test(pr.base.sha) && pr.labels?.some(l=>l.name==='agent-proposed');
}
export function eventCandidates(event,prs,repo,defaultBranch,manualNumber){
  if(event?.repository?.full_name!==repo) return [];
  const run=event.workflow_run;
  if(run){
    if(run.event!=='pull_request'||run.conclusion!=='success'||run.head_repository?.full_name!==repo||!sha.test(run.head_sha)||!run.head_branch?.startsWith('planet-feature/'))return [];
    return prs.filter(pr=>eligible(pr,repo,defaultBranch)&&pr.head.sha===run.head_sha&&pr.head.ref===run.head_branch);
  }
  return prs.filter(pr=>eligible(pr,repo,defaultBranch)&&pr.number===manualNumber);
}
export function sameBinding(pr,binding,repo,defaultBranch) {
  return eligible(pr,repo,defaultBranch)&&pr.number===binding.pr&&pr.head.sha===binding.head&&pr.base.sha===binding.base;
}
export async function api(path,{method='GET',body}={}){
  const res=await fetch('https://api.github.com/repos/'+process.env.GITHUB_REPOSITORY+'/'+path,{method,headers:{authorization:'Bearer '+process.env.GH_TOKEN,accept:'application/vnd.github+json','x-github-api-version':'2022-11-28','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  if(!res.ok){const e=Error('GitHub API '+method+' '+res.status);e.status=res.status;throw e;}
  return res.json();
}
export async function resolve(event,manualNumber){
  const repo=process.env.GITHUB_REPOSITORY,defaultBranch=event.repository.default_branch;
  if(event.repository.full_name!==repo)throw Error('Repository mismatch');
  let prs=[];
  if(event.workflow_run){
    const run=event.workflow_run;
    if(!sha.test(run.head_sha??'')||run.event!=='pull_request'||run.conclusion!=='success'||run.head_repository?.full_name!==repo)return null;
    // Query only PRs associated with the exact triggering head; fail on ambiguous matches.
    for(let page=1;page<=10;page++){
      const rows=await api('commits/'+run.head_sha+'/pulls?per_page=100&page='+page);
      prs.push(...rows);if(rows.length<100)break;if(page===10)throw Error('PR lookup exceeded bound');
    }
    const numbers=[...new Set(prs.filter(p=>positive(p.number)&&p.state==='open').map(p=>p.number))];
    if(numbers.length>20)throw Error('Too many candidate PRs');
    prs=await Promise.all(numbers.map(n=>api('pulls/'+n)));
  }else if(positive(manualNumber))prs=[await api('pulls/'+manualNumber)];
  const matches=eventCandidates(event,prs,repo,defaultBranch,manualNumber);
  if(matches.length>1)throw Error('Ambiguous PR association');
  if(matches.length===0)return null;
  const p=matches[0];
  return {pr:p.number,base:p.base.sha,head:p.head.sha,repository:repo,defaultBranch};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const event=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  const b=await resolve(event,Number(process.env.MANUAL_PR));
  if(!b){console.log('No eligible live PR; no publication.');appendFileSync(process.env.GITHUB_OUTPUT,'eligible=false\n');}
  else {appendFileSync(process.env.GITHUB_OUTPUT,'eligible=true\npr='+b.pr+'\nbase='+b.base+'\nhead='+b.head+'\n');}
}
