export function classifyBriefArtifact(payload,name){
 if(!payload||!Number.isInteger(payload.total_count)||!Array.isArray(payload.artifacts))
  throw new TypeError('Invalid workflow artifact response');
 if(payload.total_count!==payload.artifacts.length)
  throw new Error('Workflow artifact listing is incomplete');
 const matches=payload.artifacts.filter(item=>item?.name===name);
 if(matches.length>1)throw new Error('Duplicate design brief artifacts found');
 if(matches.length===0)return {available:false,decision:'hold',reason:'missing_brief'};
 if(typeof matches[0].expired!=='boolean')throw new TypeError('Invalid design brief expiry status');
 if(matches[0].expired)return {available:false,decision:'hold',reason:'expired_brief'};
 return {available:true,decision:null,reason:'brief_available'};
}
