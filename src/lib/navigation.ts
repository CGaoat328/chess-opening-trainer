export const navigation=[
 {name:'Play',links:[{path:'/play',label:'Local play',description:'Chess and checkers, computer or two players'},{path:'/players',label:'Players & matches',description:'Saved players and head-to-head history'},{path:'/clock',label:'Chess clock',description:'Large-button clock for physical games'},{path:'/tournaments',label:'Tournaments',description:'Round-robin pairings and standings'}]},
 {name:'Analysis',links:[{path:'/analysis',label:'Analysis board',description:'Explore moves and engine lines'},{path:'/editor',label:'Board editor',description:'Set up a custom chess position'},{path:'/checkers-editor',label:'Checkers editor',description:'Compose custom English checkers positions'},{path:'/openings',label:'Opening catalogue',description:'Named openings and variations'},{path:'/repertoire',label:'My repertoire',description:'Prepare and practise preferred lines'},{path:'/personal-explorer',label:'Personal explorer',description:'Opening statistics from your games'}]},
 {name:'Train',links:[{path:'/dashboard',label:'Training dashboard',description:'Daily training priorities and rating history'},{path:'/train',label:'Opening trainer',description:'Practise openings against realistic replies'},{path:'/personal-puzzles',label:'Personal puzzles',description:'Review your mistakes and due exercises'},{path:'/endgames',label:'Endgame practice',description:'Basic checkmates and conversion practice'},{path:'/learn',label:'Learn chess',description:'Learn from zero experience: first game basics and special moves'},{path:'/guided-learning',label:'Guided games & notation',description:'Interactive first-game demonstrations and notation practice'},{path:'/curriculum',label:'Opening curriculum',description:'Prioritized personal repertoire and observed openings'}]},
 {name:'Statistics',links:[{path:'/statistics',label:'Statistics',description:'Results, rating history and custom breakdowns'}]},
 {name:'Library',links:[{path:'/my-games',label:'My games',description:'Import, record and replay games'},{path:'/cards',label:'My cards',description:'Saved positions, answers and personal practice'},{path:'/review',label:'Chess review',description:'Review individual chess games'},{path:'/checkers-review',label:'Checkers review',description:'Compare recorded checkers moves'},{path:'/bulk-analysis',label:'Insights',description:'Bulk analysis and recurring weaknesses'}]},
 {name:'Community',links:[{path:'/community',label:'Community',description:'Friends, bots, local leaderboards and shared games'}]},
 {name:'Connect',links:[{path:'/rooms',label:'Shared TV rooms',description:'Pair phones, controllers and a TV for shared play or study'}]},
 {name:'Settings',links:[{path:'/settings',label:'Board settings',description:'Appearance and interaction'},{path:'/accounts',label:'My accounts',description:'Public identities for personal analysis'},{path:'/backup',label:'Backup & restore',description:'Protect and transfer personal data'}]}
] as const;

export function activityLabel(path:string){
 for(const group of navigation)for(const link of group.links)if(link.path===path)return link.label;
}

// Search vocabulary is separate from navigation labels, so alternate terms
// locate an existing workspace without introducing additional destinations.
const aliases:Record<string,string>={
 '/play':'play computer bot opponent offline local checkers draughts quick game',
 '/checkers-review':'draughts checkers analysis review practice retry mistake tactics PDN',
 '/checkers-editor':'draughts checkers custom position setup FEN',
 '/bulk-analysis':'stockfish game review analysis queue batch engine insights',
 '/personal-puzzles':'tactics mistakes puzzles blunders exercises',
 '/repertoire':'opening preparation lines variations recall gaps',
 '/players':'family contact individual progression aliases player',
 '/tournaments':'round robin standings pairings tiebreak competition',
 '/backup':'export restore recovery data transfer',
 '/accounts':'chess.com lichess usernames identities',
 '/rooms':'TV remote controller shared room'
};
/** Search existing destinations without renaming routes or duplicating navigation. */
export function findTools(query:string){
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return navigation.flatMap(group=>group.links.map(link=>({...link,group:group.name}))).filter(link=>{
  const haystack=[link.label,link.description,link.path,link.group,aliases[link.path]??''].join(' ').toLowerCase();
  return terms.every(term=>haystack.includes(term));
 });
}
