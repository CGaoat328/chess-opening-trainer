// Only the browser's standard mapping is recognized. Button indexes are physical
// positions, not vendor-specific printed letters. No held-button auto-repeat.
export const buttonActions={0:'confirm',1:'cancel',2:'hint',3:'switch',4:'previous',5:'next',12:'up',13:'down',14:'left',15:'right'} as const;
export type PadAction=(typeof buttonActions)[keyof typeof buttonActions];
export type PadState={armed:boolean;down:number[]};
export const emptyPad=():PadState=>({armed:false,down:[]});
export function padTransition(state:PadState,buttons:readonly {pressed:boolean}[]):{state:PadState;action:PadAction|null}{
 const down=buttons.flatMap((b,i)=>b.pressed?[i]:[]);
 const next={armed:state.armed||down.length===0,down};
 if(!state.armed)return {state:next,action:null};
 const fresh=down.filter(i=>!state.down.includes(i));
 // Simultaneous presses and chords are intentionally ignored.
 if(fresh.length!==1||down.length!==1)return {state:next,action:null};
 const action=buttonActions[fresh[0] as keyof typeof buttonActions]??null;
 return {state:next,action};
}
