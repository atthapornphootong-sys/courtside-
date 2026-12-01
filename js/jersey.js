// Homeless jersey (back view) drawn as SVG: black body, white + teal trim, star side panels.
// Used for the live preview while a player types, and as the default picture on player cards.
const J_TEAL = '#3B93AB', J_WHITE = '#f4f4f4', J_BODY = '#0c0c0e';

function jStar(cx, cy, R){
  const pts = [];
  for(let i = 0; i < 10; i++){
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.42 : R;
    pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
  }
  return `<polygon points="${pts.join(' ')}" fill="${J_WHITE}"/>`;
}

function jCompass(cx, cy, R){
  const k = R * 0.2;
  return `<polygon points="${cx},${cy-R} ${cx+k},${cy-k} ${cx+R},${cy} ${cx+k},${cy+k} ${cx},${cy+R} ${cx-k},${cy+k} ${cx-R},${cy} ${cx-k},${cy-k}" fill="${J_WHITE}" stroke="${J_TEAL}" stroke-width="1.2"/>`;
}

function jerseySVG(number, name){
  const num = String(number ?? '').trim(), nm = String(name ?? '').trim().toUpperCase();
  const hasNum = num !== '';
  const stars = [[62,130,15],[68,168,11],[60,208,15],[68,248,10],[62,288,13],[54,152,5],[72,188,5],[54,230,5],[72,270,5]]
    .map(([x, y, r]) => jStar(x, y, r) + jStar(300 - x, y, r)).join('');
  const nameSize = nm.length <= 6 ? 30 : nm.length <= 9 ? 25 : nm.length <= 12 ? 20 : 16;
  const numSize = num.length > 1 ? 128 : 150;
  const label = hasNum ? `${nm ? nm + ' ' : ''}${num}` : 'Homeless jersey';
  return `<svg class="jersey" viewBox="0 0 300 340" role="img" aria-label="${esc(label)}">
    <path d="M78 8 L112 8 Q150 34 188 8 L222 8 C226 62 238 92 256 106 L262 326 Q150 340 38 326 L44 106 C62 92 74 62 78 8 Z" fill="${J_BODY}" stroke="#1d1d21" stroke-width="1"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M112 8 Q150 34 188 8" stroke="${J_WHITE}" stroke-width="5"/>
      <path d="M112 15 Q150 41 188 15" stroke="${J_TEAL}" stroke-width="2.5"/>
      <path d="M78 8 C74 62 62 92 44 106" stroke="${J_WHITE}" stroke-width="5"/>
      <path d="M84 12 C80 62 68 92 51 106" stroke="${J_TEAL}" stroke-width="2.5"/>
      <path d="M222 8 C226 62 238 92 256 106" stroke="${J_WHITE}" stroke-width="5"/>
      <path d="M216 12 C220 62 232 92 249 106" stroke="${J_TEAL}" stroke-width="2.5"/>
      <path d="M85 112 L87 322" stroke="${J_WHITE}" stroke-width="3"/><path d="M91 112 L93 322" stroke="${J_TEAL}" stroke-width="2"/>
      <path d="M215 112 L213 322" stroke="${J_WHITE}" stroke-width="3"/><path d="M209 112 L207 322" stroke="${J_TEAL}" stroke-width="2"/>
      <path d="M40 326 Q150 339 260 326" stroke="${J_WHITE}" stroke-width="4"/>
    </g>
    ${stars}${jCompass(150, 52, 13)}
    <text x="150" y="98" text-anchor="middle" font-family="'Barlow Condensed',sans-serif" font-weight="600" font-size="${nameSize}" letter-spacing="2" fill="${J_WHITE}">${esc(nm)}</text>
    <text x="150" y="236" text-anchor="middle" font-family="'Barlow Condensed',sans-serif" font-weight="600" font-size="${numSize}" fill="${J_WHITE}" stroke="${J_TEAL}" stroke-width="5" stroke-linejoin="round" paint-order="stroke" opacity="${hasNum ? 1 : 0.25}" ${num.length > 1 ? 'textLength="104" lengthAdjust="spacingAndGlyphs"' : ''}>${hasNum ? esc(num) : '00'}</text>
  </svg>`;
}
