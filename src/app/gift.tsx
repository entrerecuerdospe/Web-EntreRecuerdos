export function Gift({open=false}:{open?:boolean}){
 return <svg className={open?"parcel open":"parcel"} viewBox="0 0 550 450" aria-hidden="true">
 <defs>
 <g id="sprig" fill="var(--wine)">
 <path fill="none" stroke="var(--wine)" strokeWidth="2" d="M0 0Q65-58 88-175"/>
 <path d="M83-149Q74-195 112-220Q110-179 83-149M78-132Q53-142 52-196Q77-175 78-132M70-109Q85-147 125-145Q100-115 70-109M55-79Q21-110 36-155Q61-117 55-79M40-60Q83-103 118-87Q93-62 40-60M29-37Q2-47 4-107Q30-83 29-37"/>
 </g>
 </defs>
 <ellipse cx="280" cy="385" rx="215" ry="23" fill="var(--beige)" opacity=".5"/>
 <use href="#sprig" transform="translate(334 266) rotate(12)"/>
 <use href="#sprig" transform="translate(178 323) scale(-.72 .72) rotate(16)"/>
 <path fill="var(--blush)" d="M113 190L320 221V405L113 365Z"/>
 <path fill="var(--beige)" d="M320 221L449 163V348L320 405Z"/>
 <path fill="var(--rose)" d="M188 201L235 209V389L188 380Z"/>
 <path fill="var(--wine)" d="M362 203L394 188V373L362 387Z"/>
 <g className="lid">
 <path fill="var(--white)" d="M101 162L242 114L460 143L321 201Z"/>
 <path fill="var(--blush)" d="M101 162L321 201L460 143V190L321 251L101 209Z"/>
 <path fill="var(--ink)" opacity=".11" d="M321 201L460 143V190L321 251Z"/>
 <path fill="var(--wine)" d="M141 148L360 185L360 234L396 218V170L179 135Z"/>
 <path fill="var(--rose)" d="M185 177L325 125L375 132L235 186V232L185 224Z"/>
 <path fill="var(--wine)" d="M267 153C151 143 119 63 163 51C211 37 254 94 267 153M270 145C279 53 382 24 386 69C393 117 343 144 270 145"/>
 <path fill="var(--rose)" d="M264 152C211 133 134 108 163 51C136 54 112 84 116 105C121 130 198 160 264 152M272 147C331 137 397 99 382 57C408 79 425 94 409 115C388 144 330 155 272 147M272 143C139 111 159 264 36 221L56 249L24 260C169 318 150 143 272 154Z"/>
 <path fill="var(--wine)" d="M261 143C365 138 268 312 464 283L434 266L460 239C332 269 375 118 261 143Z"/>
 <path fill="var(--rose)" d="M251 155Q236 116 282 125Q303 131 284 159Z"/>
 </g>
 <g transform="translate(264 157) rotate(-13)">
 <path d="M0 0Q36 11 0 111Q-28 55 0 0" stroke="var(--muted)" fill="none"/>
 <path d="M-26 107L0 88L26 107V177H-26Z" fill="var(--white)"/>
 <circle cy="104" r="4" fill="var(--muted)"/>
 <path fill="var(--rose)" d="M0 156C-37 131 -7 119 0 135C10 117 35 134 0 156"/>
 </g>
 </svg>
}