// Imported names and group labels may be interpreted as spreadsheet formulas.
function cell(value:unknown){
 let text=String(value??'');
 if(/^\s*[=+@-]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export function statisticsCsv(rows:unknown[][]){
 return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
export function downloadStatistics(rows:unknown[][],filename:string){
 const url=URL.createObjectURL(new Blob([statisticsCsv(rows)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;
 a.download=filename;
 a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
