export const STAGE_LABELS=Object.freeze([
 'planet:admission','planet:design','planet:build','planet:review',
 'planet:held','planet:rejected','planet:ready'
]);

export function parseReplayIssueNumber(value){
 if(typeof value!=='string'||!/^[1-9]\d*$/.test(value))throw Error('Invalid replay issue number');
 const number=Number(value);
 if(!Number.isSafeInteger(number))throw Error('Invalid replay issue number');
 return number;
}

export function validateReplayTarget(issue){
 const labels=Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
 if(!issue||issue.pull_request||issue.state!=='open'||!Number.isSafeInteger(issue.number)||issue.number<1||typeof issue.body!=='string'||!labels.includes('cosmic-object')||labels.some(name=>name.startsWith('planet:'))){
  throw Error('Invalid replay target');
 }
 return issue;
}

export function canMarkReplayHeld(issue){
 const labels=Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
 return issue?.state==='open'&&labels.includes('cosmic-object')&&labels.some(name=>['planet:admission','planet:design','planet:build','planet:review','planet:held'].includes(name));
}
