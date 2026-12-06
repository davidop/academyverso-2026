import {appendFileSync} from 'node:fs';
import {classifyBriefArtifact} from './brief-artifact-gate.mjs';

const repository=process.env.GITHUB_REPOSITORY;
const runId=process.env.GITHUB_RUN_ID;
const attempt=process.env.GITHUB_RUN_ATTEMPT;
const token=process.env.GH_TOKEN;
const output=process.env.GITHUB_OUTPUT;
if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository??'')||
 !/^\d+$/.test(runId??'')||!/^\d+$/.test(attempt??'')||!token||!output)
 throw new Error('Missing or invalid workflow artifact lookup context');

const artifacts=[];
let totalCount;
for(let page=1;page<=10;page++){
 const url=`https://api.github.com/repos/${repository}/actions/runs/${runId}/artifacts?per_page=100&page=${page}`;
 const response=await fetch(url,{headers:{accept:'application/vnd.github+json',authorization:`Bearer ${token}`,'x-github-api-version':'2022-11-28'}});
 if(!response.ok)throw new Error(`Artifact API failed with HTTP ${response.status}`);
 const body=await response.json();
 if(!Number.isInteger(body.total_count)||!Array.isArray(body.artifacts))throw new Error('Invalid artifact API response');
 if(totalCount!==undefined&&body.total_count!==totalCount)throw new Error('Artifact listing changed during pagination');
 totalCount=body.total_count;
 artifacts.push(...body.artifacts);
 if(artifacts.length>=totalCount)break;
 if(body.artifacts.length===0)throw new Error('Artifact listing ended before pagination was complete');
}
if(totalCount===undefined||artifacts.length!==totalCount)throw new Error('Artifact listing exceeded the bounded pagination window');

const result=classifyBriefArtifact({total_count:totalCount,artifacts},`planet-factory-brief-${attempt}`);
appendFileSync(output,`available=${result.available}\n`);
appendFileSync(output,`decision=${result.decision??''}\n`);
console.log(`Brief artifact check: ${result.reason}`);
