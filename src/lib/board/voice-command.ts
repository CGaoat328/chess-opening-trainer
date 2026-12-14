import {resolveControl,type ControlContext,type Intent} from './control-actions';
export type VoiceResult={kind:'ignore'|'stop'|'cancel'|'invalid'}|{kind:'stage';intent:Intent;key:string}|{kind:'execute';intent:Intent};
export type StagedVoice={key:string;intent:Intent};
export function voiceResult(text:string,context:ControlContext,pending:StagedVoice|null):VoiceResult{
 const phrase=text.toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
 if(!phrase.startsWith('chess '))return {kind:'ignore'};
 const command=phrase.slice(6);
 if(command==='stop listening'||command==='stop')return {kind:'stop'};
 if(command==='cancel')return {kind:'cancel'};
 if(command==='confirm')return pending?.key===context.key?{kind:'execute',intent:pending.intent}:{kind:'invalid'};
 const parsed=resolveControl(context,command.startsWith('play ')?command.slice(5):command);
 return parsed.kind==='move'||parsed.kind==='action'?{kind:'stage',intent:parsed,key:context.key}:{kind:'invalid'};
}
