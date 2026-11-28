// v37 Skill Registry. Contracts are descriptive; they do not grant permissions by themselves.
export const SKILLS=[
 {id:'coding_agent',label:'Coding Agent',input:'coding task contract',permissions:['repo-read','branch-or-pr-via-confirmed-tool'],requiresConfirmation:true,evidence:['commit-or-diff','test-output'],health:'handoff-only'},
 {id:'research_agent',label:'Research Agent',input:'research question + sources',permissions:['read-only-research'],requiresConfirmation:false,evidence:['sources-or-artifact'],health:'available-by-route'},
 {id:'flybox',label:'FlyBox Game Agent',input:'observe/legal_actions/action',permissions:['local-game-action'],requiresConfirmation:false,evidence:['game-metric','adapter-return'],health:'native-neon-ready'},
 {id:'lava',label:'Lava Action Layer',input:'Action Envelope v2',permissions:['external-action-after-approval'],requiresConfirmation:true,evidence:['structured-result','human-or-tool-verification'],health:'manual-bridge'},
 {id:'human',label:'Human',input:'review/decision',permissions:['manual'],requiresConfirmation:false,evidence:['result-summary'],health:'available'},
 {id:'none',label:'Abstain',input:'ambiguous task',permissions:[],requiresConfirmation:false,evidence:['clarification-or-research'],health:'available'}
];
export function skill(id,overrides={}){const base=SKILLS.find(x=>x.id===id)||SKILLS.find(x=>x.id==='human');return {...base,...(overrides[id]?{health:overrides[id]}:{})}}
export function publicSkillRegistry(overrides={}){return {schema:'project-brain.skill-registry/2',skills:SKILLS.map(x=>({...x,...(overrides[x.id]?{health:overrides[x.id]}:{})})),note:'Health describes the current integration level. manual-bridge/handoff-only are not automatic executors; configured-unverified means credentials exist but no successful health/execute call has been observed.'}}
