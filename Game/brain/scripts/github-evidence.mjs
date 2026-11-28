// Project Brain v37 — read-only GitHub evidence verifier for coding-agent handoffs.
// It never creates branches, commits or PRs. It verifies that reported artifacts actually exist.
const clamp=(v,n=1000)=>String(v??'').slice(0,n);
const REPO_RE=/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const SHA_RE=/^[a-f0-9]{7,64}$/i;

function parsePr(url,repo){
  try{
    const u=new URL(url);
    if(u.protocol!=='https:'||u.hostname!=='github.com')return null;
    const p=u.pathname.split('/').filter(Boolean);
    if(p.length!==4||`${p[0]}/${p[1]}`!==repo||p[2]!=='pull'||!/^[1-9]\d*$/.test(p[3]))return null;
    return Number(p[3]);
  }catch{return null}
}

async function get(fetchImpl,url,token,timeoutMs=6000){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeoutMs);
  try{
    return await fetchImpl(url,{headers:{accept:'application/vnd.github+json','x-github-api-version':'2022-11-28',...(token?{authorization:`Bearer ${token}`}:{})},signal:ctrl.signal,cache:'no-store'});
  }finally{clearTimeout(timer)}
}

export function createGitHubEvidence({env=process.env,fetchImpl=globalThis.fetch}={}){
  const token=clamp(env.GITHUB_TOKEN||env.GH_TOKEN,4096).trim();

  async function verify(input={}){
    const repo=clamp(input.repo,220).trim();
    const commitSha=clamp(input.commitSha,80).trim();
    const prUrl=clamp(input.prUrl,1000).trim();
    if(!REPO_RE.test(repo))throw new Error('repo должен быть owner/repo');
    if(!SHA_RE.test(commitSha))throw new Error('commitSha должен быть Git SHA');
    const prNumber=prUrl?parsePr(prUrl,repo):null;
    if(prUrl&&!prNumber)throw new Error('PR URL должен соответствовать указанному GitHub repo');

    const api=`https://api.github.com/repos/${repo}`;
    const commitRes=await get(fetchImpl,`${api}/commits/${encodeURIComponent(commitSha)}`,token);
    let commit=null;
    if(commitRes.ok){
      const j=await commitRes.json();
      commit={exists:true,sha:clamp(j.sha,64),url:clamp(j.html_url,1000),message:clamp(j.commit?.message,500),author:clamp(j.commit?.author?.name,160)};
    }else commit={exists:false,httpStatus:commitRes.status};

    let pr=null;
    if(prNumber){
      const r=await get(fetchImpl,`${api}/pulls/${prNumber}`,token);
      if(r.ok){
        const j=await r.json();
        pr={exists:true,number:prNumber,url:clamp(j.html_url,1000),state:clamp(j.state,40),merged:!!j.merged,headSha:clamp(j.head?.sha,64),base:clamp(j.base?.ref,180),head:clamp(j.head?.ref,180)};
      }else pr={exists:false,number:prNumber,httpStatus:r.status};
    }

    let checks={available:false,total:0,completed:0,passing:0,allPassing:false,runs:[]};
    if(commit?.exists){
      const r=await get(fetchImpl,`${api}/commits/${encodeURIComponent(commit.sha)}/check-runs?per_page=100`,token);
      if(r.ok){
        const j=await r.json();
        const runs=Array.isArray(j.check_runs)?j.check_runs:[];
        const pass=new Set(['success','neutral','skipped']);
        checks={
          available:true,
          total:runs.length,
          completed:runs.filter(x=>x.status==='completed').length,
          passing:runs.filter(x=>x.status==='completed'&&pass.has(String(x.conclusion))).length,
          allPassing:runs.length>0&&runs.every(x=>x.status==='completed'&&pass.has(String(x.conclusion))),
          runs:runs.slice(0,30).map(x=>({name:clamp(x.name,180),status:clamp(x.status,40),conclusion:clamp(x.conclusion,40),url:clamp(x.html_url,1000)}))
        };
      }
    }

    const prMatches=!!pr?.exists&&(pr.headSha===commit?.sha||String(pr.headSha||'').startsWith(commitSha)||String(commit?.sha||'').startsWith(pr.headSha));
    const artifactVerified=!!commit?.exists&&(!prNumber||prMatches);
    const qaVerified=artifactVerified&&checks.allPassing;
    return {
      schema:'project-brain.github-evidence/1',repo,commit,pr,prMatches,checks,artifactVerified,qaVerified,
      verification:qaVerified?'github-checks-verified':artifactVerified?'github-artifact-verified':'unverified',
      checkedAt:new Date().toISOString(),authenticated:!!token,
      note:qaVerified?'Commit/PR exist and all discovered GitHub check runs passed.':'Artifact existence and test verification are reported separately; no write action was performed.'
    };
  }

  return {verify,configured:()=>({authenticated:!!token,mode:'read-only',host:'api.github.com'})};
}
