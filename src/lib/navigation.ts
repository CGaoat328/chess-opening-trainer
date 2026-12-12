export const navigation=[
 {name:'Play',links:[{path:'/play',label:'Local play',description:'Chess and checkers, computer or two players'}]},
 {name:'Study',links:[{path:'/analysis',label:'Analysis board',description:'Explore moves and engine lines'},{path:'/openings',label:'Opening catalogue',description:'Named openings and variations'},{path:'/repertoire',label:'My repertoire',description:'Prepare and practise preferred lines'},{path:'/personal-explorer',label:'Personal explorer',description:'Opening statistics from your games'}]},
 {name:'Train',links:[{path:'/train',label:'Opening trainer',description:'Practise openings against realistic replies'},{path:'/personal-puzzles',label:'Personal puzzles',description:'Review your mistakes and due exercises'}]},
 {name:'Library',links:[{path:'/my-games',label:'My games',description:'Import, record and replay games'},{path:'/review',label:'Chess review',description:'Review individual chess games'},{path:'/checkers-review',label:'Checkers review',description:'Compare recorded checkers moves'},{path:'/bulk-analysis',label:'Insights',description:'Bulk analysis and recurring weaknesses'}]},
 {name:'Settings',links:[{path:'/settings',label:'Board settings',description:'Appearance and interaction'},{path:'/backup',label:'Backup & restore',description:'Protect and transfer personal data'}]}
] as const;
