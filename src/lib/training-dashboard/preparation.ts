import type {Quality} from '$lib/bulk-analysis/model';
import type {QueueLimit,QueueOrder} from '$lib/bulk-analysis/queue';
export type AnalysisPreset={quality:Quality;limit:QueueLimit;order:QueueOrder};
export const ANALYSIS_PRESETS={phone:{quality:100,limit:5,order:'newest'},standard:{quality:300,limit:10,order:'newest'},deep:{quality:800,limit:5,order:'newest'}} as const satisfies Record<string,AnalysisPreset>;
export type AnalysisPresetName=keyof typeof ANALYSIS_PRESETS;
export function analysisPreset(value:string|null):AnalysisPreset|null{
 if(value==='phone'||value==='standard'||value==='deep')return {...ANALYSIS_PRESETS[value]};
 return null;
}
export function preparationState(input:{accounts:number;games:number;pending:number;unverified:number}):'accounts'|'import'|'analysis'|'practice'{
 if(!input.accounts)return 'accounts';
 if(!input.games)return 'import';
 return input.pending+input.unverified>0?'analysis':'practice';
}
