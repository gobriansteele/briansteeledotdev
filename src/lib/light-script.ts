import { seasons, turns } from './season'

// Runs before first paint so the evening theme never flashes. Evening follows
// Minneapolis time (6pm to 6am) unless the visitor has flipped the switch.
// Also restores a visitor's choice to hide the machine's labels, and picks the
// bar: the 3D café from its front door, the café already at the counter (seen it
// this visit, following a section link, or preferring less motion), or the flat
// painting (no WebGL2, saving data, or by choice). The painting is the default
// markup, so it's also what shows without JavaScript. The season decides which
// trees are outside, in both; ?season=fall and friends show the others.
export const lightScript = `(function(){var d=document.documentElement.dataset,p=null,l=null;try{p=localStorage.getItem('light');l=localStorage.getItem('labels')}catch(e){}try{var h=+new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',hourCycle:'h23'}).format(new Date());if(p?p==='evening':(h>=18||h<6))d.evening='true'}catch(e){}if(l==='hidden')d.labels='hidden';try{var q=new URLSearchParams(location.search).get('season'),a={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'numeric',day:'numeric'}).formatToParts(new Date()).forEach(function(x){a[x.type]=+x.value});var m=a.month*100+a.day,o='winter';${JSON.stringify(turns)}.forEach(function(t){if(m>=t[0])o=t[1]});d.season=${JSON.stringify(seasons)}.indexOf(q)<0?o:q}catch(e){}try{var v=localStorage.getItem('view'),n=navigator.connection;if(v!=='painting'&&window.WebGL2RenderingContext&&(v==='cafe'||!(n&&n.saveData)))d.cafe=sessionStorage.getItem('arrived')||(location.pathname==='/'&&location.hash.length>1)||matchMedia('(prefers-reduced-motion: reduce)').matches?'bar':'street'}catch(e){}})()`
