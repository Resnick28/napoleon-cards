const icons={
 grid:'M3 4h7v16H3z M14 4h7v16h-7z',
 heart:'M12 21 3.8 13C-2 7 6 0 12 6c6-6 14 1 8.2 7Z',
 reset:'M3 11a9 9 0 1 1 2 7 M3 4v7h7',
 history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',
 help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M9 9a3 3 0 1 1 4 2.8c-.8.3-1 .8-1 2 M12 17h.01',
 layers:'m2 7 10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 hand:'M4 18 1 7l4-1 M8 18 6 4l4-.4 M11 19l2-16 9 1-2 16z',
 close:'M5 5l14 14 M19 5 5 19', check:'M4 12l5 5L20 6',
 next:'M5 12h14m-6-6 6 6-6 6',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10'
}
function glyph(key){return `<svg class="icon" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`}
const repeat=(n,f)=>Array.from({length:n},(_,k)=>f(k)).join('')
const faceColors=[
 ['#b3daca','#c0794d','#231a24','#263848'],['#f6b189','#b86942','#2b1c28','#d96644'],
 ['#8acbdd','#e7a777','#282330','#34738c'],['#e6acd7','#e09b68','#332032','#8b4284'],
 ['#ffc978','#94502e','#211d26','#2d5c4d'],['#bfb2e9','#f3b786','#58372c','#3667ae']]
function portrait(i){
 const [bg,skin,hair,shirt]=faceColors[i]
 const long=i===1||i===3||i===5,glasses=i===2||i===5,beard=i===0||i===4
 const fringe=[
 'M20 44Q13 29 23 19Q20 14 34 10Q57 1 68 8L63 14Q82 13 80 39L75 54 69 32Q60 20 42 29Q31 33 26 31L23 53Z',
 'M14 46Q9 8 47 10Q85 5 84 50L74 55Q71 28 56 23Q50 37 26 38L21 54Z',
 'M20 47Q12 41 16 35Q8 20 24 19Q24 9 37 12Q41 2 52 9Q68 0 73 17Q89 17 83 34L76 49 71 33Q66 28 62 31Q52 35 46 30Q35 36 28 31L24 50Z',
 'M16 49Q6 21 32 14Q76 -4 85 40L80 53 73 45Q70 32 50 24Q40 36 26 39L22 53Z',
 'M18 53Q10 20 30 16Q57 -1 75 19L85 14Q83 24 79 26Q85 30 76 53L72 35Q48 39 32 25Q25 29 24 48Z',
 'M17 55Q8 10 49 11Q86 6 84 54L75 51Q72 32 62 24Q53 40 25 35L22 52Z'
 ][i]
 return `<svg class="portrait" aria-hidden="true" viewBox="0 0 100 100">
 <path fill="${bg}" d="M0 0H100V100H0Z"/>
 <g fill="${hair}">${long?'<path d="M8 82Q16 64 14 39Q14 8 50 12Q86 8 86 43Q85 70 94 84L72 94H28Z"/>':''}${i===3?'<circle cx="60" cy="13" r="16"/>':''}</g>
 <path fill="${shirt}" d="M3 100Q9 75 49 75Q91 75 97 100Z"/>
 <path fill="${skin}" d="M39 64V79Q50 94 61 79V64"/>
 <path fill="#000" opacity=".16" d="M39 66V79Q49 84 61 76V65"/>
 <g fill="${skin}"><circle cx="22" cy="49" r="7"/><circle cx="78" cy="49" r="7"/><path d="M21 38Q21 14 50 14Q79 14 79 38L75 59Q68 77 50 77Q31 77 25 58Z"/></g>
 <path fill="${hair}" d="${fringe}"/>
 ${beard?`<path fill="${hair}" d="M24 47Q29 62 35 62Q49 50 65 62Q71 60 76 47L74 62Q69 79 50 80Q31 79 26 62Z"/>`:''}
 <g fill="none" stroke="${hair}" stroke-linejoin="round" stroke-linecap="round"><path stroke-width="3" d="M31 41q5 -4 11 -1M58 40q6 -3 11 1"/><path stroke-width="1.7" opacity=".45" d="M49 47l-2 7 5 1"/>
 ${glasses?'<path stroke-width="2.4" d="M24 44Q36 41 46 44V50Q36 63 26 51ZM54 44Q65 41 76 44L74 51Q64 63 54 50ZM46 46Q50 44 54 46"/>':''}</g>
 <g fill="#20181b"><ellipse cx="37" cy="48" rx="2.6" ry="3.4"/><ellipse cx="63" cy="48" rx="2.6" ry="3.4"/></g>
 ${long?'<g fill="#ffde85"><circle cx="18" cy="56" r="3.5"/><circle cx="82" cy="56" r="3.5"/></g><g fill="#bf442f" opacity=".3"><ellipse cx="32" cy="54" rx="6" ry="3"/><ellipse cx="68" cy="54" rx="6" ry="3"/></g>':''}
 <path fill="${beard?'#fdf6ea':'#842d30'}" d="M40 60Q50 64 60 60Q51 73 40 60Z"/><path fill="white" d="M42 61Q50 64 58 61Q50 68 42 61Z"/>
 <path d="M32 78L49 94 67 78" stroke="#fff" opacity=".5" stroke-width="3" fill="none"/></svg>`
}
const symPaths=['M16 1C12 8 1 11 1 19C1 26 10 29 14 23Q14 27 10 31H22Q18 27 18 23C22 29 31 26 31 19C31 11 20 8 16 1','M16 30C13 25 1 17 1 10C1 1 12 -1 16 7C20 -1 31 1 31 10C31 17 19 25 16 30','M16 0A8 8 0 0 1 22 13A8 8 0 1 1 18 24Q18 28 22 31H10Q14 28 14 24A8 8 0 1 1 10 13A8 8 0 0 1 16 0','M16 0 29 16 16 32 3 16Z']
const suit=i=>`<svg class="pip" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="${symPaths[i]}"/></svg>`
function court(rank,i){
 const half=`<path fill="var(--ink)" d="M5 69Q12 48 39 43L64 42Q91 48 95 70Z"/><path d="M19 70L30 49 62 69M78 70 68 49 41 68" stroke="#d9aa50" stroke-width="6" fill="none"/>
 <path fill="#201a21" d="M24 49L24 19Q46 5 73 19V49Z"/><path fill="#f5cea0" d="M33 20L35 41Q49 55 65 41L67 20Z"/>
 <path stroke="#282630" stroke-width="3" fill="none" d="M38 30h7M55 30h7M50 31l-2 6h4"/>
 ${rank==='K'?'<path fill="#3d2d26" d="M32 31Q40 43 49 39Q60 44 68 31V47L50 60 32 47Z"/>':'<path stroke="#bb3b38" stroke-width="2" d="M45 41h10"/>'}
 ${rank==='J'?'<path fill="#c54338" d="M19 17Q28 -3 59 7Q77 4 78 25Z"/>':'<path fill="#ebb647" stroke="#85632c" stroke-width="1" d="M23 5L37 13 49 1 61 13 78 5 70 23H30Z"/>'}
 <path fill="currentColor" transform="translate(44 10) scale(.35)" d="${symPaths[i]}"/><path fill="#c94b35" d="M6 69V26L18 18V69ZM94 69V26L82 18V69Z"/>`
 return `<svg class="royal" viewBox="0 0 100 138">${half}<g transform="rotate(180 50 69)">${half}</g></svg>`
}
function face(c){
 const i=c/12|0,rank=card(c).slice(0,-1),p=suit(i)
 let center=''
 if(rank==='A')center='<span class="ace">'+p+'</span>'
 else if(+rank){
  const n=+rank,rows=n<=3?n:n===4||n===5?2:n<=8?3:4
  for(let k=0;k<rows;k++)for(let x of n<4?[50]:[32,68])center+=`<span style="left:${x}%;top:${18+64*k/(rows-1)}%;--flip:${k>(rows-1)/2?'180deg':'0deg'}">${p}</span>`
  for(let y of ({5:[50],8:[34,66],9:[50],10:[29,71]}[n]||[]))center+=`<span style="left:50%;top:${y}%;--flip:${y>50?'180deg':'0deg'}">${p}</span>`
 }else center=court(rank,i)
 return `<span class="face s${i}" aria-hidden="true"><b>${rank}${p}</b>${center}<b>${rank}${p}</b></span>`
}
