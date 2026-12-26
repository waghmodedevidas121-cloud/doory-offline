/**
 * Swarkomal Music Events — 54-layer individually editable Marathi business card / banner template (1600x960).
 * Every ornament, icon, ribbon, crest, mic, music note, social handle, phone pill, and calligraphy text
 * is an independent Fabric object so users can move, recolor, resize, or edit anything.
 */

interface SwarkomalObject {
  id?: string
  src?: string
  slot?: { src?: string; [k: string]: unknown }
  [k: string]: unknown
}

const svgUri = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`

const GOLD_DEF = `<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFF4B8"/>
    <stop offset="38%" stop-color="#E6B242"/>
    <stop offset="72%" stop-color="#B07414"/>
    <stop offset="100%" stop-color="#FCE08B"/>
  </linearGradient>
</defs>`

const BG_STAGE_SVG = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 960">
  <defs>
    <radialGradient id="spot" cx="78%" cy="45%" r="48%">
      <stop offset="0%" stop-color="#6A0830"/>
      <stop offset="45%" stop-color="#350418"/>
      <stop offset="100%" stop-color="#070306"/>
    </radialGradient>
    <radialGradient id="spotL" cx="10%" cy="35%" r="35%">
      <stop offset="0%" stop-color="#2A0514" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#070306" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wave" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#E6B242" stop-opacity="0.32"/>
      <stop offset="60%" stop-color="#FFF4B8" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#E6B242" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="960" fill="url(#spot)"/>
  <rect width="1600" height="960" fill="url(#spotL)"/>
  <g fill="none" stroke="url(#wave)" stroke-width="1.8">
    <path d="M0,150 Q260,80 520,165 T1040,155"/>
    <path d="M0,166 Q260,96 520,181 T1040,171"/>
    <path d="M0,182 Q260,112 520,197 T1040,187"/>
    <path d="M0,340 Q180,295 360,350 T680,330"/>
    <path d="M0,356 Q180,311 360,366 T680,346"/>
  </g>
  <g fill="#FFE494" opacity="0.5">
    <circle cx="96" cy="110" r="3"/><circle cx="230" cy="72" r="2.2"/><circle cx="340" cy="145" r="4"/>
    <circle cx="620" cy="68" r="2.5"/><circle cx="840" cy="128" r="3.5"/><circle cx="960" cy="210" r="2.5"/>
    <circle cx="1050" cy="95" r="4"/><circle cx="1160" cy="140" r="2.5"/><circle cx="1450" cy="90" r="4.5"/>
    <circle cx="1520" cy="240" r="3"/><circle cx="1480" cy="490" r="3.5"/><circle cx="1390" cy="720" r="4"/>
    <circle cx="1040" cy="740" r="3"/><circle cx="160" cy="460" r="2.5"/><circle cx="760" cy="480" r="2"/>
    <circle cx="930" cy="610" r="3"/><circle cx="1540" cy="830" r="3.5"/><circle cx="1120" cy="880" r="2.5"/>
  </g>
</svg>`)

const SINGER_PLACEHOLDER_SVG = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 560">
  <defs>
    <radialGradient id="sbg" cx="50%" cy="42%" r="55%">
      <stop offset="0%" stop-color="#6B0A31"/>
      <stop offset="68%" stop-color="#2D0414"/>
      <stop offset="100%" stop-color="#0E0207"/>
    </radialGradient>
    <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF4B8"/>
      <stop offset="50%" stop-color="#E6B242"/>
      <stop offset="100%" stop-color="#B07414"/>
    </linearGradient>
  </defs>
  <circle cx="280" cy="280" r="274" fill="url(#sbg)"/>
  <circle cx="280" cy="205" r="68" fill="url(#sg)" opacity="0.28"/>
  <path d="M148,430 C156,332 212,292 280,292 C348,292 404,332 412,430 Z" fill="url(#sg)" opacity="0.24"/>
  <g transform="translate(245,155)" fill="url(#sg)">
    <rect x="14" y="0" width="42" height="68" rx="21"/>
    <path d="M4,54 C4,86 66,86 66,54" fill="none" stroke="url(#sg)" stroke-width="6" stroke-linecap="round"/>
    <line x1="35" y1="84" x2="35" y2="112" stroke="url(#sg)" stroke-width="6"/>
    <line x1="16" y1="112" x2="54" y2="112" stroke="url(#sg)" stroke-width="6" stroke-linecap="round"/>
  </g>
  <text x="280" y="346" text-anchor="middle" fill="#FFE8A3" font-family="Mukta, sans-serif" font-size="26" font-weight="700">गायिका / कलाकार फोटो</text>
  <text x="280" y="382" text-anchor="middle" fill="#F4D78B" font-family="Mukta, sans-serif" font-size="19" opacity="0.88">बदलण्यासाठी २ वेळा क्लिक करा</text>
</svg>`)

const THUMB_SVG = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 384">
  <defs>
    <radialGradient id="tbg" cx="76%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#6A0830"/>
      <stop offset="50%" stop-color="#2B0313"/>
      <stop offset="100%" stop-color="#070306"/>
    </radialGradient>
    <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF4B8"/>
      <stop offset="50%" stop-color="#E6B242"/>
      <stop offset="100%" stop-color="#B07414"/>
    </linearGradient>
  </defs>
  <rect width="640" height="384" fill="url(#tbg)"/>
  <circle cx="496" cy="172" r="124" fill="#3B051B" stroke="url(#tg)" stroke-width="4"/>
  <circle cx="496" cy="172" r="116" fill="none" stroke="url(#tg)" stroke-width="1" opacity="0.5"/>
  <circle cx="192" cy="48" r="24" fill="#12040A" stroke="url(#tg)" stroke-width="2"/>
  <text x="192" y="56" text-anchor="middle" fill="#F8D672" font-family="Georgia, serif" font-size="22" font-weight="700">SK</text>
  <text x="194" y="132" text-anchor="middle" fill="#F8D672" font-family="Mukta, serif" font-size="56" font-weight="700">स्वरकोमल</text>
  <text x="194" y="162" text-anchor="middle" fill="#FFF7E8" font-family="Mukta, sans-serif" font-size="19" font-weight="700">म्युझिक इव्हेंट्स</text>
  <rect x="46" y="176" width="296" height="30" rx="15" fill="#46061E" stroke="url(#tg)" stroke-width="1.5"/>
  <text x="194" y="196" text-anchor="middle" fill="#FFF8E8" font-family="Mukta, sans-serif" font-size="14" font-weight="700">लाईव्ह म्युझिक आणि कराओके शो</text>
  <rect x="20" y="226" width="346" height="50" rx="9" fill="#0D050A" stroke="#C99B3B" stroke-width="1.2"/>
  <rect x="20" y="286" width="310" height="44" rx="9" fill="#0D050A" stroke="#C99B3B" stroke-width="1.2"/>
  <rect x="20" y="338" width="330" height="30" rx="15" fill="#14050B" stroke="#C99B3B" stroke-width="1.4"/>
  <text x="185" y="358" text-anchor="middle" fill="#FFF8EB" font-family="Georgia, serif" font-size="15" font-weight="700">8600445235 / 9960067836</text>
  <text x="496" y="178" text-anchor="middle" fill="#FFE8A3" font-family="Mukta, sans-serif" font-size="16" font-weight="700">गायिका फोटो स्लॉट</text>
</svg>`)

const SVG_CORNER_TL = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">${GOLD_DEF}
  <path d="M12,160 C12,72 72,12 160,12 C110,22 72,56 58,98 C50,62 66,34 98,22 C52,32 22,74 18,128 C34,94 60,74 96,68 C62,84 40,116 34,154 Z" fill="url(#g)"/>
  <circle cx="32" cy="32" r="9" fill="url(#g)"/>
  <path d="M58,42 C72,30 94,30 106,42 C88,44 74,52 64,66 C58,56 56,48 58,42 Z" fill="url(#g)" opacity="0.88"/>
  <path d="M42,58 C30,72 30,94 42,106 C44,88 52,74 66,64 C56,58 48,56 42,58 Z" fill="url(#g)" opacity="0.88"/>
</svg>`)

const SVG_CREST = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 210">${GOLD_DEF}
  <path d="M88,48 L96,24 L110,38 L120,16 L130,38 L144,24 L152,48 Z" fill="url(#g)"/>
  <circle cx="96" cy="21" r="3.5" fill="#FFF4B8"/>
  <circle cx="120" cy="13" r="4.5" fill="#FFF4B8"/>
  <circle cx="144" cy="21" r="3.5" fill="#FFF4B8"/>
  <rect x="90" y="50" width="60" height="5" rx="2.5" fill="url(#g)"/>
  <circle cx="120" cy="126" r="64" fill="#0B0408" fill-opacity="0.72" stroke="url(#g)" stroke-width="3.5"/>
  <circle cx="120" cy="126" r="56" fill="none" stroke="url(#g)" stroke-width="1.4" stroke-dasharray="4 3"/>
  <path d="M54,126 C26,118 22,92 42,84 C32,100 40,114 56,118 Z" fill="url(#g)"/>
  <path d="M54,132 C22,140 24,168 48,172 C34,158 38,144 56,138 Z" fill="url(#g)"/>
  <path d="M186,126 C214,118 218,92 198,84 C208,100 200,114 184,118 Z" fill="url(#g)"/>
  <path d="M186,132 C218,140 216,168 192,172 C206,158 202,144 184,138 Z" fill="url(#g)"/>
  <path d="M82,190 Q120,206 158,190 Q120,196 82,190 Z" fill="url(#g)"/>
</svg>`)

const SVG_MIC = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130">${GOLD_DEF}
  <g transform="rotate(34 55 65)">
    <rect x="34" y="10" width="42" height="54" rx="21" fill="url(#g)" stroke="#5E3804" stroke-width="2"/>
    <line x1="36" y1="26" x2="74" y2="26" stroke="#4A2A02" stroke-width="2.5"/>
    <line x1="34" y1="36" x2="76" y2="36" stroke="#4A2A02" stroke-width="2.5"/>
    <line x1="36" y1="46" x2="74" y2="46" stroke="#4A2A02" stroke-width="2.5"/>
    <rect x="44" y="64" width="22" height="44" rx="6" fill="url(#g)"/>
    <rect x="40" y="62" width="30" height="8" rx="3" fill="#FFF4B8"/>
    <path d="M55,108 L55,124" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`)

const SVG_NOTES_CLUSTER = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">${GOLD_DEF}
  <path d="M46,72 L46,24 L94,14 L94,62" fill="none" stroke="url(#g)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46,35 L94,25" stroke="url(#g)" stroke-width="4.5"/>
  <ellipse cx="38" cy="74" rx="11" ry="8" transform="rotate(-18 38 74)" fill="url(#g)"/>
  <ellipse cx="86" cy="64" rx="11" ry="8" transform="rotate(-18 86 64)" fill="url(#g)"/>
  <path d="M126,88 L126,42 C142,46 146,58 136,68" fill="none" stroke="url(#g)" stroke-width="4.5" stroke-linecap="round"/>
  <ellipse cx="118" cy="90" rx="10" ry="7.5" transform="rotate(-18 118 90)" fill="url(#g)"/>
</svg>`)

const SVG_NOTES_SINGLE = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${GOLD_DEF}
  <path d="M36,74 L36,24 L76,16 L76,66" fill="none" stroke="url(#g)" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="28" cy="76" rx="11" ry="8" transform="rotate(-18 28 76)" fill="url(#g)"/>
  <ellipse cx="68" cy="68" rx="11" ry="8" transform="rotate(-18 68 68)" fill="url(#g)"/>
</svg>`)

const SVG_FLOURISH_L = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 36">${GOLD_DEF}
  <path d="M114,18 L24,18" stroke="url(#g)" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M18,18 C28,8 42,8 50,18 C42,28 28,28 18,18 Z" fill="url(#g)"/>
  <path d="M56,18 C64,10 74,10 80,18 C74,26 64,26 56,18 Z" fill="url(#g)" opacity="0.85"/>
  <circle cx="8" cy="18" r="4" fill="#FFF4B8"/>
</svg>`)

const SVG_FLOURISH_R = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 36">${GOLD_DEF}
  <path d="M6,18 L96,18" stroke="url(#g)" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M102,18 C92,8 78,8 70,18 C78,28 92,28 102,18 Z" fill="url(#g)"/>
  <path d="M64,18 C56,10 46,10 40,18 C46,26 56,26 64,18 Z" fill="url(#g)" opacity="0.85"/>
  <circle cx="112" cy="18" r="4" fill="#FFF4B8"/>
</svg>`)

const SVG_TREBLE_CLEF = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 150">${GOLD_DEF}
  <path d="M52,18 C36,24 30,48 44,64 C62,82 72,102 52,116 C34,126 18,112 22,94 C26,78 44,74 54,84 C60,92 54,104 44,102 C36,100 36,90 42,88" fill="none" stroke="url(#g)" stroke-width="7.5" stroke-linecap="round"/>
  <path d="M50,14 L42,132 C40,142 28,144 24,136" fill="none" stroke="url(#g)" stroke-width="6.5" stroke-linecap="round"/>
  <circle cx="24" cy="136" r="5" fill="#FFF4B8"/>
</svg>`)

const SVG_TAGLINE_RIBBON = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 82">${GOLD_DEF}
  <defs><linearGradient id="bgM" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1E030D"/><stop offset="50%" stop-color="#4A0720"/><stop offset="100%" stop-color="#1E030D"/></linearGradient></defs>
  <rect x="20" y="8" width="700" height="66" rx="33" fill="url(#bgM)" stroke="url(#g)" stroke-width="3"/>
  <rect x="28" y="15" width="684" height="52" rx="26" fill="none" stroke="url(#g)" stroke-width="1.1" opacity="0.65"/>
  <circle cx="12" cy="41" r="6" fill="url(#g)"/><circle cx="728" cy="41" r="6" fill="url(#g)"/>
</svg>`)

const SVG_ICO_WEDDING = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <polygon points="48,10 62,22 48,36 34,22" fill="url(#g)"/><line x1="34" y1="22" x2="62" y2="22" stroke="#5A3604" stroke-width="2"/>
  <circle cx="38" cy="60" r="21" fill="none" stroke="url(#g)" stroke-width="5.5"/><circle cx="58" cy="60" r="21" fill="none" stroke="url(#g)" stroke-width="5.5"/>
</svg>`)

const SVG_ICO_ANNIV = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <path d="M40,76 C22,62 12,50 12,37 C12,26 20,19 30,19 C36,19 41,22 44,27 C47,22 52,19 58,19 C68,19 76,26 76,37 C76,50 66,62 40,76 Z" fill="url(#g)"/>
  <path d="M68,80 C56,71 50,63 50,55 C50,48 55,44 61,44 C65,44 68,46 70,49 C72,46 75,44 79,44 C85,44 90,48 90,55 C90,63 84,71 68,80 Z" fill="#FFE89C" stroke="#5E3804" stroke-width="2"/>
</svg>`)

const SVG_ICO_BDAY = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <rect x="16" y="54" width="64" height="28" rx="5" fill="url(#g)"/><rect x="24" y="38" width="48" height="18" rx="4" fill="url(#g)"/>
  <path d="M24,48 Q32,54 40,48 T56,48 T72,48" fill="none" stroke="#4D2B02" stroke-width="3"/>
  <rect x="33" y="24" width="5" height="14" rx="2" fill="#FFF4B8"/><rect x="46" y="21" width="5" height="17" rx="2" fill="#FFF4B8"/><rect x="59" y="24" width="5" height="14" rx="2" fill="#FFF4B8"/>
  <ellipse cx="35.5" cy="19" rx="3" ry="5" fill="#FFCE4D"/><ellipse cx="48.5" cy="15" rx="3.2" ry="5.5" fill="#FFCE4D"/><ellipse cx="61.5" cy="19" rx="3" ry="5" fill="#FFCE4D"/>
</svg>`)

const SVG_ICO_CORP = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <rect x="14" y="36" width="22" height="46" rx="2" fill="url(#g)"/><rect x="36" y="16" width="26" height="66" rx="2" fill="url(#g)"/><rect x="62" y="30" width="20" height="52" rx="2" fill="url(#g)"/>
  <g fill="#2A1204">
    <rect x="20" y="44" width="4" height="5"/><rect x="27" y="44" width="4" height="5"/><rect x="20" y="55" width="4" height="5"/><rect x="27" y="55" width="4" height="5"/>
    <rect x="42" y="25" width="5" height="6"/><rect x="51" y="25" width="5" height="6"/><rect x="42" y="37" width="5" height="6"/><rect x="51" y="37" width="5" height="6"/>
    <rect x="42" y="49" width="5" height="6"/><rect x="51" y="49" width="5" height="6"/><rect x="42" y="61" width="5" height="6"/><rect x="51" y="61" width="5" height="6"/>
    <rect x="67" y="39" width="4" height="5"/><rect x="74" y="39" width="4" height="5"/><rect x="67" y="51" width="4" height="5"/><rect x="74" y="51" width="4" height="5"/>
  </g>
</svg>`)

const SVG_ICO_BABY = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <path d="M24,46 L24,20 C44,20 58,30 60,46 Z" fill="url(#g)"/>
  <path d="M22,48 L72,48 C70,64 58,72 44,72 C30,72 22,64 22,48 Z" fill="url(#g)"/>
  <path d="M72,48 L82,30 L88,30" fill="none" stroke="url(#g)" stroke-width="5" stroke-linecap="round"/>
  <circle cx="34" cy="79" r="7" fill="url(#g)"/><circle cx="60" cy="79" r="7" fill="url(#g)"/>
</svg>`)

const SVG_ICO_RECEPTION = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <circle cx="48" cy="24" r="6" fill="url(#g)"/>
  <path d="M18,64 C18,40 31,28 48,28 C65,28 78,40 78,64 Z" fill="url(#g)"/>
  <rect x="10" y="68" width="76" height="8" rx="4" fill="url(#g)"/>
</svg>`)

const SVG_ICO_OTHER = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GOLD_DEF}
  <circle cx="48" cy="48" r="34" fill="none" stroke="url(#g)" stroke-width="5"/>
  <circle cx="32" cy="48" r="5.5" fill="url(#g)"/><circle cx="48" cy="48" r="5.5" fill="url(#g)"/><circle cx="64" cy="48" r="5.5" fill="url(#g)"/>
</svg>`)

const SVG_ICO_INSTA = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><radialGradient id="ig" cx="30%" cy="107%" r="150%"><stop offset="0%" stop-color="#FDF497"/><stop offset="45%" stop-color="#FD5949"/><stop offset="60%" stop-color="#D6249F"/><stop offset="90%" stop-color="#285AEB"/></radialGradient></defs>
  <rect x="4" y="4" width="56" height="56" rx="15" fill="url(#ig)"/>
  <rect x="14" y="14" width="36" height="36" rx="10" fill="none" stroke="#FFFFFF" stroke-width="4"/>
  <circle cx="32" cy="32" r="9" fill="none" stroke="#FFFFFF" stroke-width="4"/><circle cx="43.5" cy="20.5" r="2.8" fill="#FFFFFF"/>
</svg>`)

const SVG_ICO_YT = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="4" y="12" width="56" height="40" rx="11" fill="#E52D27"/><polygon points="26,22 26,42 44,32" fill="#FFFFFF"/>
</svg>`)

const SVG_ICO_PHONE = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88">${GOLD_DEF}
  <circle cx="44" cy="44" r="40" fill="#18050B" stroke="url(#g)" stroke-width="5"/>
  <circle cx="44" cy="44" r="33" fill="none" stroke="url(#g)" stroke-width="1.5" opacity="0.7"/>
  <path d="M31,26 C29,26 25,30 25,34 C25,47 41,63 54,63 C58,63 62,59 62,57 L55,50 C53,48 51,49 49,51 C47,53 45,52 41,48 C37,44 36,42 38,40 C40,38 41,36 39,34 Z" fill="url(#g)"/>
</svg>`)

const SVG_HALO_RING = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 720">${GOLD_DEF}
  <defs><radialGradient id="flare" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/><stop offset="30%" stop-color="#FFE590" stop-opacity="0.75"/><stop offset="100%" stop-color="#FFE590" stop-opacity="0"/></radialGradient></defs>
  <circle cx="360" cy="360" r="326" fill="none" stroke="url(#g)" stroke-width="7" opacity="0.92"/>
  <circle cx="360" cy="360" r="312" fill="none" stroke="url(#g)" stroke-width="2" opacity="0.55"/>
  <circle cx="132" cy="130" r="46" fill="url(#flare)"/><path d="M132,78 L136,126 L184,130 L136,134 L132,182 L128,134 L80,130 L128,126 Z" fill="#FFF9D6"/>
  <circle cx="585" cy="592" r="52" fill="url(#flare)"/><path d="M585,536 L589,588 L641,592 L589,596 L585,648 L581,596 L529,592 L581,588 Z" fill="#FFF9D6"/>
</svg>`)

const SVG_DOUBLE_HEART = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 80">${GOLD_DEF}
  <path d="M36,64 C16,50 10,36 16,24 C22,12 36,14 42,26 C48,14 64,12 68,26 C72,38 56,52 36,64 Z" fill="none" stroke="url(#g)" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M72,56 C62,48 58,38 62,30 C66,22 76,24 80,32 C84,24 94,24 96,32 C98,40 88,50 72,56 Z" fill="none" stroke="url(#g)" stroke-width="2.8" stroke-linecap="round"/>
</svg>`)

export const SWARKOMAL_CATEGORY = {
  id: 'cat-events',
  slug: 'events',
  name: 'म्युझिक व बिझनेस कार्ड',
  sort_order: 4,
}

const imgObj = (
  id: string,
  name: string,
  src: string,
  left: number,
  top: number,
  width: number,
  height: number,
  angle = 0,
  extra: Partial<SwarkomalObject> = {},
): SwarkomalObject => ({
  id,
  type: 'Image',
  name,
  src,
  left,
  top,
  width,
  height,
  scaleX: 1,
  scaleY: 1,
  angle,
  originX: 'left',
  originY: 'top',
  ...extra,
})

const rectObj = (
  id: string,
  name: string,
  left: number,
  top: number,
  width: number,
  height: number,
  fill: string,
  stroke?: string,
  strokeWidth = 0,
  rx = 0,
  opacity = 1,
): SwarkomalObject => ({
  id,
  type: 'Rect',
  name,
  left,
  top,
  width,
  height,
  fill,
  ...(stroke ? { stroke, strokeWidth } : {}),
  rx,
  ry: rx,
  opacity,
  originX: 'left',
  originY: 'top',
  angle: 0,
  scaleX: 1,
  scaleY: 1,
})

const textObj = (
  id: string,
  name: string,
  text: string,
  left: number,
  top: number,
  width: number,
  fontFamily: string,
  fontSize: number,
  fontWeight = '700',
  fill = '#FFF8EB',
  textAlign = 'center',
  lineHeight = 1.18,
  angle = 0,
  shadow?: { color: string; blur: number; offsetX: number; offsetY: number },
): SwarkomalObject => ({
  id,
  type: 'Textbox',
  name,
  left,
  top,
  width,
  text,
  fontFamily,
  fontSize,
  fontWeight,
  fill,
  textAlign,
  lineHeight,
  originX: 'left',
  originY: 'top',
  angle,
  scaleX: 1,
  scaleY: 1,
  ...(shadow ? { effects: { shadow } } : {}),
})

const SERVICE_ITEMS: ReadonlyArray<readonly [string, string, string]> = [
  ['wedding', 'लग्न समारंभ', SVG_ICO_WEDDING],
  ['anniv', 'वर्धापन दिन', SVG_ICO_ANNIV],
  ['bday', 'वाढदिवस', SVG_ICO_BDAY],
  ['corp', 'कॉर्पोरेट इव्हेंट', SVG_ICO_CORP],
  ['baby', 'बेबी शॉवर', SVG_ICO_BABY],
  ['reception', 'रिसेप्शन', SVG_ICO_RECEPTION],
  ['other', 'इतर इव्हेंट्स', SVG_ICO_OTHER],
]

const serviceObjects: SwarkomalObject[] = SERVICE_ITEMS.flatMap(([slug, label, svgSrc], idx) => {
  const colW = 896 / 7
  const cx = 38 + colW * idx + colW / 2
  const items: SwarkomalObject[] = []
  if (idx > 0) {
    items.push(rectObj(`svc_div_${idx}`, `विभाजक रेषा ${idx}`, Math.round(38 + colW * idx), 566, 1.5, 102, '#C99B3B', undefined, 0, 0, 0.35))
  }
  items.push(imgObj(`ico_${slug}`, `✨ आयकॉन: ${label}`, svgSrc, Math.round(cx - 34), 562, 68, 68))
  items.push(textObj(`lbl_${slug}`, `लेबल: ${label}`, label, Math.round(cx - 60), 640, 120, 'Mukta', 18, '600', '#FFF4DC', 'center', 1.1))
  return items
})

export const SWARKOMAL_TEMPLATE = {
  id: 'tpl-swarkomal-music-events',
  slug: 'swarkomal-music-events-banner',
  title: 'स्वरकोमल म्युझिक इव्हेंट्स (५४ स्वतंत्र लेयर्स)',
  description: 'सुवर्ण मराठी कॅलिग्राफी, मुकुट लोगो, ७ सुवर्ण सेवा आयकॉन्स, सोशल मीडिया, मोबाईल पट्टी व १-क्लिक बदलण्यायोग्य गायिका फोटो स्लॉटसह.',
  category: SWARKOMAL_CATEGORY,
  preset_id: 'presentation-16-9',
  width: 1600,
  height: 960,
  thumbnail: THUMB_SVG,
  thumbnail_url: THUMB_SVG,
  orientation: 'landscape' as const,
  preset: 'presentation-16-9',
  page_count: 1,
  use_count: 120,
  created_at: '2026-12-26T00:00:00Z',
  tags: ['marathi', 'music', 'events', 'karaoke', 'singer', 'visiting-card', 'banner', 'gold'],
  is_featured: true,
  document: {
    schemaVersion: 1,
    width: 1600,
    height: 960,
    unit: 'px',
    pages: [
      {
        id: 'page-swarkomal-1',
        name: 'स्वरकोमल म्युझिक इव्हेंट्स',
        background: {
          type: 'image',
          src: BG_STAGE_SVG,
          fit: 'cover',
          opacity: 1,
        },
        objects: [
          imgObj('singer_photo_img', '🖼️ गायिका / कलाकार फोटो (बदलण्यासाठी क्लिक करा)', SINGER_PLACEHOLDER_SVG, 942, 114, 560, 560, 0, {
            scaleX: 1.12,
            scaleY: 1.12,
            slot: { cx: 1256, cy: 428, width: 628, height: 628, angle: 0, mask: 'circle', src: SINGER_PLACEHOLDER_SVG },
            field: { key: 'photo_singer', type: 'image', label: 'गायिका / कलाकार फोटो' },
          }),
          imgObj('singer_halo_ring', '✨ सुवर्ण गोल फ्रेम (Halo Ring)', SVG_HALO_RING, 902, 56, 708, 708),
          imgObj('notes_right_arc', '🎵 संगीत चिन्हे (उजवीकडे)', SVG_NOTES_CLUSTER, 1418, 128, 138, 104, 10),
          imgObj('notes_right_low', '🎵 संगीत चिन्ह (मध्य)', SVG_NOTES_SINGLE, 945, 345, 74, 74, -12),
          imgObj('corner_ornament_tl', '⚜️ कोपऱ्यातील सुवर्ण नक्षी', SVG_CORNER_TL, 8, 8, 142, 142),
          imgObj('sk_crest_frame', '👑 मुकुट व लोगो फ्रेम', SVG_CREST, 368, 14, 210, 184),
          textObj('sk_monogram_txt', 'लोगो अक्षरे (SK)', 'SK', 408, 92, 130, 'Cinzel Decorative', 62, '700', '#F9DA7E', 'center', 1.0, 0, { color: '#2B1402', blur: 8, offsetX: 0, offsetY: 3 }),
          imgObj('mic_icon', '🎤 सुवर्ण माइक', SVG_MIC, 632, 74, 96, 112),
          imgObj('notes_top_mid', '🎵 संगीत चिन्हे (वर)', SVG_NOTES_CLUSTER, 738, 42, 140, 105, -8),
          imgObj('notes_left', '🎵 संगीत चिन्हे (डावीकडे)', SVG_NOTES_SINGLE, 16, 286, 86, 86, -15),
          textObj('hero_title_shadow', 'मुख्य नाव सावली (स्वरकोमल)', 'स्वरकोमल', 54, 178, 840, 'Amita', 142, '700', '#5E3404', 'center', 1.08, 0, { color: '#000000', blur: 14, offsetX: 0, offsetY: 8 }),
          textObj('hero_title_main', 'मुख्य नाव (स्वरकोमल)', 'स्वरकोमल', 50, 172, 840, 'Amita', 142, '700', '#F8D672', 'center', 1.08, 0, { color: '#B87A14', blur: 12, offsetX: 0, offsetY: 2 }),
          imgObj('sub_flourish_l', '⚜️ उपशीर्षक नक्षी (डावी)', SVG_FLOURISH_L, 232, 344, 108, 32),
          textObj('sub_title_txt', 'उपशीर्षक (म्युझिक इव्हेंट्स)', 'म्युझिक इव्हेंट्स', 330, 332, 340, 'Noto Sans Devanagari', 42, '700', '#FFF7E8', 'center', 1.1, 0, { color: '#1A040A', blur: 6, offsetX: 0, offsetY: 2 }),
          imgObj('sub_flourish_r', '⚜️ उपशीर्षक नक्षी (उजवी)', SVG_FLOURISH_R, 662, 344, 108, 32),
          imgObj('tagline_banner_bg', '🎀 टॅगलाईन पट्टी', SVG_TAGLINE_RIBBON, 128, 396, 738, 82),
          imgObj('treble_clef_icon', '🎼 सुवर्ण संगीत चिन्ह (Treble Clef)', SVG_TREBLE_CLEF, 106, 368, 72, 120),
          textObj('tagline_txt', 'टॅगलाईन (लाईव्ह म्युझिक आणि कराओके शो)', 'लाईव्ह म्युझिक आणि कराओके शो', 182, 412, 650, 'Eczar', 36, '700', '#FFF8E8', 'center', 1.15, 0, { color: '#21030A', blur: 6, offsetX: 0, offsetY: 2 }),
          textObj('services_strip_txt', 'सेवा यादी ओळ', 'लग्न समारंभ  |  वाढदिवस  |  वर्धापन दिन  |  कॉर्पोरेट इव्हेंट  |  बेबी शॉवर  |  रिसेप्शन  |  इतर इव्हेंट्स', 42, 500, 898, 'Mukta', 23, '600', '#F8EED8', 'center', 1.2),
          rectObj('services_box_bg', '📦 सेवा बॉक्स फ्रेम', 38, 550, 896, 134, '#0D050A', '#C99B3B', 2, 22, 0.88),
          ...serviceObjects,
          rectObj('social_box_bg', '📦 सोशल मीडिया बॉक्स', 38, 704, 798, 128, '#0D050A', '#C99B3B', 2, 22, 0.88),
          imgObj('ico_instagram', '📷 इंस्टाग्राम आयकॉन', SVG_ICO_INSTA, 82, 718, 48, 48),
          textObj('lbl_instagram', 'इंस्टाग्राम लेबल', 'इंस्टाग्राम आयडी :', 166, 724, 210, 'Mukta', 27, '600', '#E8C164', 'left', 1.15),
          textObj('val_instagram', 'इंस्टाग्राम हँडल', 'Singerkomalg official', 392, 725, 420, 'Mukta', 27, '600', '#FFF8EB', 'left', 1.15),
          imgObj('ico_youtube', '▶️ युट्यूब आयकॉन', SVG_ICO_YT, 82, 774, 48, 48),
          textObj('lbl_youtube', 'युट्यूब लेबल', 'युट्यूब आयडी     :', 166, 778, 210, 'Mukta', 27, '600', '#E8C164', 'left', 1.15),
          textObj('val_youtube', 'युट्यूब चॅनेल नाव', 'Singer Komal Ghotakekar', 392, 779, 420, 'Mukta', 27, '600', '#FFF8EB', 'left', 1.15),
          rectObj('phone_box_bg', '📞 मोबाईल नंबर पट्टी', 42, 846, 842, 82, '#14050B', '#C99B3B', 2.2, 41, 0.92),
          imgObj('ico_phone_badge', '📞 सुवर्ण फोन आयकॉन', SVG_ICO_PHONE, 44, 842, 88, 88),
          textObj('lbl_phone', 'मोबाईल लेबल', 'मोबाईल :', 146, 864, 132, 'Mukta', 33, '700', '#E8C164', 'left', 1.1),
          textObj('val_phone', 'मोबाईल नंबर', '8600445235 / 9960067836', 274, 858, 595, 'Playfair Display', 43, '700', '#FFF9EC', 'left', 1.1, 0, { color: '#000000', blur: 6, offsetX: 0, offsetY: 2 }),
          textObj('quote_line_1', 'सुवर्ण सुविचार ओळ १', 'संगीत प्रत्येक क्षण खास बनवते,', 1024, 828, 430, 'Kalam', 31, '700', '#F4CA6C', 'center', 1.15, -7.5, { color: '#180308', blur: 6, offsetX: 0, offsetY: 2 }),
          textObj('quote_line_2', 'सुवर्ण सुविचार ओळ २', 'आठवणी आयुष्यभरासाठी जपते...!', 1028, 874, 445, 'Kalam', 31, '700', '#F4CA6C', 'center', 1.15, -7.5, { color: '#180308', blur: 6, offsetX: 0, offsetY: 2 }),
          imgObj('quote_heart_icon', '💛 सुवर्ण हार्ट नक्षी', SVG_DOUBLE_HEART, 1446, 842, 92, 68, -8),
        ] as SwarkomalObject[],
      },
    ],
  },
}
