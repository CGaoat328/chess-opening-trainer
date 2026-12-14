<script lang="ts">
 import type {RatingDay} from '$lib/training-dashboard/model';
 let {days}:{days:RatingDay[]}=$props();
 let active=$state(-1);
 const w=720,h=230,left=54,right=18,top=16,bottom=34;
 let data=$derived.by(()=>{
  if(!days.length)return null;
  const first=Date.parse(days[0].date+'T00:00:00Z'),last=Date.parse(days[days.length-1].date+'T00:00:00Z');
  const low=Math.floor((Math.min(...days.map(d=>d.min))-10)/50)*50,high=Math.ceil((Math.max(...days.map(d=>d.max))+10)/50)*50;
  const x=(date:string)=>first===last?(left+w-right)/2:left+(Date.parse(date+'T00:00:00Z')-first)/(last-first)*(w-left-right);
  const y=(rating:number)=>h-bottom-(rating-low)/(high-low)*(h-top-bottom);
  return {low,high,x,y,line:days.map(d=>x(d.date)+','+y(d.average)).join(' '),ticks:Array.from({length:5},(_,i)=>Math.round(low+(high-low)*i/4))};
 });
 let index=$derived(active<0?days.length-1:Math.min(active,days.length-1));
 let point=$derived(days[index]);
</script>
{#if data&&point}
 <div class="chart">
  <svg viewBox="0 0 {w} {h}" role="img" aria-label="Recorded daily average ratings and daily high-low range from {days[0].date} to {days[days.length-1].date}">
   {#each data.ticks as rating}<line x1={left} x2={w-right} y1={data.y(rating)} y2={data.y(rating)} class="grid"/><text x={left-8} y={data.y(rating)+4} text-anchor="end">{rating}</text>{/each}
   {#each days as d}<line x1={data.x(d.date)} x2={data.x(d.date)} y1={data.y(d.min)} y2={data.y(d.max)} class="range"/>{/each}
   <polyline points={data.line} class="trend"/>
   <line x1={data.x(point.date)} x2={data.x(point.date)} y1={top} y2={h-bottom} class="cursor"/>
   <circle cx={data.x(point.date)} cy={data.y(point.average)} r="5" class="point"/>
   <text x={left} y={h-10}>{days[0].date}</text>{#if days.length>1}<text x={w-right} y={h-10} text-anchor="end">{days[days.length-1].date}</text>{/if}
  </svg>
  <div class="selection"><button disabled={index<=0} onclick={()=>active=index-1} aria-label="Previous rating day">←</button><label>Inspect recorded day <input type="range" min="0" max={days.length-1} value={index} disabled={days.length<2} oninput={e=>active=Number(e.currentTarget.value)}/></label><button disabled={index>=days.length-1} onclick={()=>active=index+1} aria-label="Next rating day">→</button></div>
  <p><strong>{point.date} · {point.average}</strong> average · {point.min}–{point.max} recorded range · {point.games} games</p>
 </div>
{/if}
<style>
 .chart{min-width:0}.chart svg{width:100%;max-height:270px;display:block;overflow:visible}text{fill:var(--text-dim);font-size:12px}.grid{stroke:var(--border);stroke-width:1}.range{stroke:var(--accent);opacity:.4;stroke-width:1.3}.trend{stroke:var(--accent);fill:none;stroke-width:2;stroke-linejoin:round}.cursor{stroke:var(--text-dim);stroke-dasharray:3 4}.point{fill:var(--accent);stroke:var(--panel);stroke-width:2}.selection{display:flex;align-items:center;gap:8px}.selection label{flex:1;display:grid;gap:4px;font-size:12px;min-width:0}.selection input{width:100%;accent-color:var(--accent)}button{font:inherit;background:var(--panel-raised);color:inherit;border:1px solid var(--border);border-radius:6px;padding:8px 14px}button:disabled{opacity:.5}p{font-size:13px;color:var(--text-dim)}strong{color:var(--text)}
</style>
