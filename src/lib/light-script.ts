// Runs before first paint so the evening theme never flashes. Evening follows
// Minneapolis time (6pm to 6am) unless the visitor has flipped the switch.
// Also restores a visitor's choice to hide the machine's labels.
export const lightScript = `(function(){var d=document.documentElement.dataset,p=null,l=null;try{p=localStorage.getItem('light');l=localStorage.getItem('labels')}catch(e){}try{var h=+new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',hourCycle:'h23'}).format(new Date());if(p?p==='evening':(h>=18||h<6))d.evening='true'}catch(e){}if(l==='hidden')d.labels='hidden'})()`
