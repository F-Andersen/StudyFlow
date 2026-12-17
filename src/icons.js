const paths={
cal:'M3 9h18M7 3v4m10-4v4M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 13h1m4 0h1m4 0h.1M7 17h1m4 0h1',
book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
road:'M4 13V5h6M4 9H2m4 0H4M14 5h3a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h7M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M3 3h7v4H3z',
bar:'M4 20v-7m8 7V4m8 16V9',plus:'M5 12h14M12 5v14',check:'m5 12 4 4 10-10',back:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',x:'M6 6l12 12M6 18 18 6',
time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
gear:'m10 2-.8 2.4-2 .9-2.3-1-2.2 3.8 1.8 1.7v4.4l-1.8 1.7 2.2 3.8 2.3-1 2 .9.8 2.4h4l.8-2.4 2-.9 2.3 1 2.2-3.8-1.8-1.7V9.8l1.8-1.7-2.2-3.8-2.3 1-2-.9L14 2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
cloud:'M6 18a5 5 0 0 1 0-10 6.5 6.5 0 0 1 12 2 4.25 4.25 0 1 1 .5 8M9 16l2 2 4-5',
play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',pause:'M8 5v14m8-14v14',
en:'M3 20 9 4l6 16M5 15h8M14 6h8m-4-3v3m2 0c-.5 4-2 6-5 8m0-5q2 4 7 6',
ai:'M12 6v12M12 7a3.5 3.5 0 0 0-7-1q-4 2-2 6-2 4 2 6a3.5 3.5 0 0 0 7 0 3.5 3.5 0 0 0 7 0q4-2 2-6 2-4-2-6a3.5 3.5 0 0 0-7 1M3 12q4 0 4 3M21 12q-4 0-4-3M12 11 8 8m4 8 4-2',
gym:'M4 7 2 9l5 5 2-2m6 0 2-2 5 5-2 2m-5-3-5-5M8 3l5 5-3 3-5-5zM14 13l5 5-3 3-5-5z',
edit:'M15 5l4 4M4 20l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L5 15Z',
sound:'M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8m3-11q7 7 0 14',
mark:'M5 4q0-1 2-1h10q2 0 2 1v17l-7-5-7 5z',
moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
repeat:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',
cup:'M4 7h13v6q0 6-6 6h-1q-6 0-6-6zM17 8h2a3 3 0 1 1 0 6h-2M3 22h15M8 2v2m5-2v2',
mic:'M9 5a3 3 0 1 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 1 0 14 0v-1M12 18v4',
layers:'m3 7 9-5 9 5-9 5zM3 12l9 5 9-5m-18 5 9 5 9-5',
head:'M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v8H5q-2 0-2-2zm18 0h-4v8h2q2 0 2-2z',
dots:'M5 12h.2M12 12h.2M19 12h.2',target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m0 0v4m0-4h-4',folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
ext:'M13 4h7v7m0-7-10 10M9 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5',
js:'M3 6l-3 6 3 6m18-12 3 6-3 6M15 4 9 20',py:'M10 4 3 12l7 8m4-16 7 8-7 8'}
function ic(n,s=19){return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="${n==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${['bar','pause','dots'].includes(n)?3:1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]||paths.book}"/></svg>`}
const brand='<svg width="37" height="37" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#6654e8"/><path d="m6 16 14-7 14 7-14 7Z" fill="#fff"/><path d="M10 20v6q10 8 20 0v-6l-10 5Z" fill="#d5cdff"/><path d="M33 16v9" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
function ico(k){return k==='js'?'<b class="jslogo">JS</b>':k==='py'?'<svg width="19" height="19" viewBox="0 0 24 24"><path id="pt" d="M5 6V4Q5 1 11 1t6 3v6q0 2-3 2H9q-4 0-4 5H4Q1 17 1 12t3-5h8V6Z" fill="#3169b6"/><path d="M5 6V4Q5 1 11 1t6 3v6q0 2-3 2H9q-4 0-4 5H4Q1 17 1 12t3-5h8V6Z" transform="rotate(180 12 12)" fill="#eba721"/><circle cx="8" cy="4" r="1.1" fill="white"/><circle cx="16" cy="20" r="1.1" fill="white"/></svg>':ic(k,18)}
const sleepy=`<svg width="98" height="72" viewBox="0 0 122 90" aria-hidden="true"><ellipse cx="57" cy="76" rx="52" ry="6" fill="#dfdbf6"/><path d="M16 74Q5 69 14 59Q38 30 55 35Q95 29 107 60Q110 70 98 74Z" fill="#bcb1ef"/><path d="M71 66Q85 61 88 47Q99 52 95 61Q91 74 68 74" fill="#9686dc"/><path d="M10 55Q10 26 15 26L30 39Q38 37 44 39L61 29Q65 26 62 54Q64 73 36 73Q8 74 10 55" fill="#9788d9"/><g stroke="#443465" stroke-width="2" fill="none" stroke-linecap="round"><path d="M19 55q4 5 8 0m17 0q4 5 8 0m-21 4q2 3 4 0 2 3 4 0M4 56l10 2m42 0 10-2m10-29h6l-6 6h6m7-24h10L89 19h10"/></g><ellipse cx="23" cy="70" rx="10" ry="5" fill="#c6bef3"/><ellipse cx="49" cy="70" rx="10" ry="5" fill="#c6bef3"/></svg>`
const cat=`<svg aria-hidden="true" class="cat" viewBox="0 0 320 290" fill="none">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#6352bd"/><stop offset="1" stop-color="#bb9dff"/></linearGradient></defs>
<path d="M74 248V128a106 106 0 0 1 212 0v120Z" fill="#f7f2ff"/><path d="M82 242V128a98 98 0 1 1 196 0v114" fill="url(#sky)"/>
<path d="M213 54a29 29 0 1 0 30 39 30 30 0 0 1-30-39" fill="#ffe59e"/>
<g fill="#fff5c3">${Array.from({length:26},(_,i)=>`<circle cx="${102+i*41%155}" cy="${i*31%92+77}" r="${i%4===0?2:1}"/>`).join('')}</g>
<path fill="#ada2ee" d="M82 142q7-6 13-5 12-24 34-7 16-2 22 15H82m196-19q-14-4-18 2-17-13-31 6-18-1-22 8h71"/>
<g fill="#6153ac">${[160,180,156,147,185,158,174].map((y,i)=>`<path d="M${82+28*i} 242V${y}h28V242"/><path stroke="#ffda99" stroke-width="4" stroke-dasharray="6 7" d="M${89+28*i} ${y+9}v43m10-45v38"/>`).join('')}</g>
<path d="M181 30v210M80 151h200" stroke="#f8f3ff" stroke-width="6"/>
<ellipse cx="164" cy="252" rx="145" ry="12" fill="#b2a1e2" opacity=".55"/>
<path d="M229 235Q316 266 296 200Q288 177 305 172" stroke="#30274c" stroke-width="18" stroke-linecap="round"/>
<path d="M119 240Q114 176 164 161Q248 152 269 232Q274 257 213 251L133 250Z" fill="#30274c"/>
<path d="M125 196Q99 184 108 146L111 102Q112 95 123 103L150 121Q171 115 189 121L220 101Q229 94 229 108L230 149Q241 205 177 211Q145 210 125 196Z" fill="#392f58"/>
<path d="M119 113l20 13-22 11zm101 0-20 13 22 11" fill="#e3919d"/>
<ellipse cx="131" cy="176" rx="8" ry="4" fill="#bd7695"/><ellipse cx="204" cy="176" rx="8" ry="4" fill="#bd7695"/>
<g stroke="#fff6e3" stroke-width="3" stroke-linecap="round"><path d="M132 165q7 8 15 0m40 0q7 8 15 0m-44 10q5 7 10 0 5 7 10 0M116 170l-23-4m23 11-22 3m126-10 24-5m-24 12 23 3"/></g>
<path d="m163 169 5 4 5-4Z" fill="#ffb5a9"/>
<path d="M151 220q42-32 99-17l-9 48q-49-9-90 12Q112 240 52 250l-17-47q62-12 116 17Z" fill="#fff4d8" stroke="#8654cb" stroke-width="5"/>
<path d="M151 221v38m-89-44q38-6 72 8m-65 4q33-5 65 7m35-10q26-13 57-10m-57 21q24-11 53-10" stroke="#c9a989" stroke-width="3" stroke-linecap="round"/>
<path d="M74 209q-2-18 16-18 19 1 17 20-9 16-33-2M205 211q-2-18 15-18t18 14q-10 16-33 4" fill="#41355e"/>
<path d="M32 217H19Q1 219 9 235Q13 241 33 239" stroke="#e48661" stroke-width="7"/><path d="M23 211h47l-4 36q0 9-19 9t-20-9z" fill="#f89c70"/><ellipse cx="47" cy="212" rx="23" ry="4" fill="#ffcf99"/><path d="M38 200q12-9 4-17t3-17m9 33q12-9 4-17" stroke="white" stroke-width="4" stroke-linecap="round"/></svg>`

