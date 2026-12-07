// The drawn pictures on the card designs: a room, a front door, a sofa, a
// terrace, a pendant lamp, hall tiles, a floor plan and a kitchen. Each is drawn
// in its own coordinate box and coloured from the card's palette, so a colour
// change recolours the picture too. No stock images anywhere.

import { mix } from './colour'
import { CARD_SANS } from './fonts'
import type { Palette } from './types'

export interface Drawing {
  /** The drawing's own coordinate box, "0 0 w h". */
  vb: string
  body: string
}

/** Place a drawing in a box on the card (nested svg, clipped to the box). */
export function place(d: Drawing, x: number, y: number, w: number, h: number, fit: string): string {
  return `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="${d.vb}" preserveAspectRatio="${fit}" overflow="hidden">${d.body}</svg>`
}

/** A sitting room seen through a doorway: window, framed print, armchair, plant. */
export function room(p: Palette): Drawing {
  const wall = mix(p.bg, '#ffffff', 0.4)
  const ch = p.chair
  const chd = mix(ch, '#000000', 0.14)
  return {
    vb: '0 0 460 721',
    body: `<rect width="460" height="721" fill="${wall}"/><rect y="560" width="460" height="161" fill="#c9b292"/>
<g stroke="#b89f7e" stroke-width="2"><line x1="0" y1="604" x2="460" y2="604"/><line x1="0" y1="652" x2="460" y2="652"/><line x1="0" y1="700" x2="460" y2="700"/></g>
<rect y="548" width="460" height="14" fill="#f4efe6"/>
<rect x="58" y="96" width="176" height="300" fill="#f7f4ee"/><rect x="70" y="108" width="152" height="276" fill="#d6e4ec"/>
<path d="M70 300 Q120 268 170 284 T222 270 V384 H70Z" fill="#b9cdb4"/>
<rect x="143" y="108" width="6" height="276" fill="#f7f4ee"/><rect x="70" y="238" width="152" height="6" fill="#f7f4ee"/>
<rect x="48" y="396" width="196" height="12" fill="#efe8dc"/>
<path d="M70 562 L222 562 L300 721 L120 721Z" fill="#ffffff" opacity=".24"/>
<rect x="292" y="168" width="112" height="140" fill="#2f3431"/><rect x="300" y="176" width="96" height="124" fill="#f4efe6"/>
<circle cx="348" cy="222" r="21" fill="${p.acc}"/><path d="M300 300 L338 254 L362 278 L380 260 L396 282 V300Z" fill="${mix(p.acc, '#000000', 0.28)}"/>
<rect x="262" y="392" width="164" height="146" rx="30" fill="${chd}"/>
<rect x="246" y="458" width="44" height="104" rx="18" fill="${ch}"/><rect x="398" y="458" width="44" height="104" rx="18" fill="${ch}"/>
<rect x="276" y="478" width="136" height="66" rx="14" fill="${mix(ch, '#ffffff', 0.14)}"/>
<rect x="264" y="558" width="10" height="30" fill="#3b2f25"/><rect x="414" y="558" width="10" height="30" fill="#3b2f25"/>
<g fill="#5f7d57"><ellipse cx="128" cy="452" rx="16" ry="44" transform="rotate(-24 128 452)"/><ellipse cx="160" cy="438" rx="15" ry="52" transform="rotate(8 160 438)"/><ellipse cx="190" cy="458" rx="14" ry="40" transform="rotate(32 190 458)"/></g>
<path d="M126 488 H196 L188 562 H134Z" fill="#c27b55"/>`,
  }
}

/** A Georgian front door with fanlight, six panels, brass and stone steps. */
export function door(p: Palette): Drawing {
  const tr = mix(p.ink, '#ffffff', 0.25)
  const dk = mix(p.door, '#000000', 0.3)
  const br = '#c9a45c'
  const fan = mix(p.bg, '#000000', 0.55)
  const bars = [30, 60, 90, 120, 150]
    .map((a) => {
      const r = (a * Math.PI) / 180
      return `<line x1="${(210 - 50 * Math.cos(r)).toFixed(1)}" y1="${(330 - 50 * Math.sin(r)).toFixed(1)}" x2="${(210 - 102 * Math.cos(r)).toFixed(1)}" y2="${(330 - 102 * Math.sin(r)).toFixed(1)}"/>`
    })
    .join('')
  return {
    vb: '0 0 420 720',
    body: `<rect x="34" y="150" width="352" height="16" fill="${tr}"/><rect x="48" y="166" width="324" height="30" fill="${tr}"/><rect x="34" y="196" width="352" height="10" fill="${tr}"/>
<rect x="54" y="206" width="42" height="484" fill="${tr}"/><rect x="324" y="206" width="42" height="484" fill="${tr}"/>
<rect x="48" y="206" width="54" height="12" fill="${tr}"/><rect x="318" y="206" width="54" height="12" fill="${tr}"/>
<path d="M108 330 A102 102 0 0 1 312 330 Z" fill="${fan}"/>
<g stroke="${tr}" stroke-width="5" fill="none"><path d="M108 330 A102 102 0 0 1 312 330"/><path d="M160 330 A50 50 0 0 1 260 330"/>${bars}</g>
<rect x="100" y="326" width="220" height="10" fill="${tr}"/>
<rect x="108" y="336" width="204" height="354" fill="${p.door}"/>
<g fill="none" stroke="${dk}" stroke-width="5"><rect x="128" y="354" width="74" height="78"/><rect x="218" y="354" width="74" height="78"/><rect x="128" y="452" width="74" height="98"/><rect x="218" y="452" width="74" height="98"/><rect x="128" y="576" width="74" height="96"/><rect x="218" y="576" width="74" height="96"/></g>
<circle cx="210" cy="404" r="13" fill="none" stroke="${br}" stroke-width="5"/><circle cx="210" cy="389" r="5" fill="${br}"/>
<rect x="176" y="557" width="68" height="12" rx="3" fill="${br}"/><circle cx="290" cy="520" r="7" fill="${br}"/>
<rect x="70" y="690" width="280" height="14" fill="#cfc6b3"/><rect x="40" y="704" width="340" height="16" fill="#bcb29e"/>`,
  }
}

/** A sofa against a plaster wall, with two framed prints, a floor lamp and a plant. */
export function sofa(p: Palette): Drawing {
  const s = p.sofa
  const sd = mix(s, '#000000', 0.2)
  const sl = mix(s, '#ffffff', 0.1)
  const fr = '#3b2a24'
  return {
    vb: '0 0 560 470',
    body: `<rect x="168" y="10" width="104" height="132" fill="${fr}"/><rect x="176" y="18" width="88" height="116" fill="#f6efe4"/>
<circle cx="220" cy="62" r="20" fill="${p.art}"/><path d="M176 134 Q210 96 264 118 V134Z" fill="${mix(p.art, '#000000', 0.3)}"/>
<rect x="292" y="44" width="92" height="92" fill="${fr}"/><rect x="300" y="52" width="76" height="76" fill="#f6efe4"/><path d="M312 118 L338 70 L364 118Z" fill="${p.acc}"/>
<path d="M40 64 H88 L104 122 H24Z" fill="#f4e7c9"/><line x1="64" y1="122" x2="64" y2="424" stroke="#2c2522" stroke-width="5"/><path d="M42 424 H86" stroke="#2c2522" stroke-width="6"/>
<rect x="112" y="232" width="368" height="104" rx="30" fill="${sd}"/>
<rect x="96" y="290" width="58" height="120" rx="24" fill="${s}"/><rect x="438" y="290" width="58" height="120" rx="24" fill="${s}"/>
<rect x="140" y="318" width="312" height="70" rx="16" fill="${sl}"/><rect x="110" y="376" width="372" height="30" rx="10" fill="${s}"/>
<rect x="124" y="404" width="10" height="24" fill="#2c2522"/><rect x="458" y="404" width="10" height="24" fill="#2c2522"/>
<rect x="164" y="262" width="78" height="70" rx="16" fill="${p.art}" transform="rotate(-8 203 297)"/>
<rect x="356" y="264" width="74" height="66" rx="16" fill="#f3ece0" transform="rotate(7 393 296)"/>
<g fill="#557150"><ellipse cx="520" cy="330" rx="11" ry="34" transform="rotate(-18 520 330)"/><ellipse cx="540" cy="322" rx="11" ry="38" transform="rotate(12 540 322)"/><ellipse cx="530" cy="300" rx="10" ry="30"/></g>
<path d="M508 360 H556 L550 428 H514Z" fill="#c9805a"/>
<rect x="60" y="430" width="480" height="12" rx="6" fill="${mix(p.bg, '#000000', 0.12)}"/>`,
  }
}

/** Four terraced houses with bay windows, fanlight doors and chimneys. */
export function houses(p: Palette): Drawing {
  const doors = ['#1f3b5c', '#3d5245', '#8e2b2b', '#d9a93a']
  const sl = '#4a4f57'
  const st = p.stone
  const night = p.night === '1'
  let g = ''
  for (let i = 0; i < 4; i++) {
    const x = i * 250
    const gl = (k: number) => (night && (i + k) % 3 !== 1 ? '#f0c96d' : p.glass)
    g += `<rect x="${x}" y="70" width="250" height="330" fill="${p.brick}"/><rect x="${x}" y="70" width="3" height="330" fill="${p.mortar}"/>`
    for (const [k, wx] of [x + 34, x + 148].entries()) {
      g += `<rect x="${wx - 6}" y="98" width="80" height="10" fill="${st}"/><rect x="${wx}" y="108" width="68" height="96" fill="${st}"/><rect x="${wx + 6}" y="114" width="56" height="84" fill="${gl(k)}"/><rect x="${wx + 6}" y="153" width="56" height="5" fill="${st}"/><rect x="${wx - 4}" y="204" width="76" height="8" fill="${st}"/>`
    }
    g += `<rect x="${x + 14}" y="236" width="128" height="14" fill="${sl}"/><rect x="${x + 20}" y="250" width="116" height="122" fill="${st}"/>
<rect x="${x + 28}" y="260" width="28" height="96" fill="${gl(2)}"/><rect x="${x + 64}" y="260" width="28" height="96" fill="${gl(2)}"/><rect x="${x + 100}" y="260" width="28" height="96" fill="${gl(2)}"/>
<rect x="${x + 162}" y="246" width="70" height="10" fill="${st}"/><path d="M${x + 170} 290 A27 27 0 0 1 ${x + 224} 290 Z" fill="${gl(1)}"/>
<rect x="${x + 170}" y="290" width="54" height="86" fill="${doors[i]}"/><circle cx="${x + 214}" cy="334" r="3" fill="#d6b25e"/><rect x="${x + 162}" y="374" width="70" height="8" fill="${st}"/>`
  }
  const ch = mix(p.brick, '#000000', 0.12)
  for (const cx of [250, 500, 750]) {
    g += `<rect x="${cx - 24}" y="16" width="48" height="40" fill="${ch}"/><rect x="${cx - 28}" y="12" width="56" height="8" fill="${st}"/><rect x="${cx - 16}" y="0" width="10" height="14" fill="#b5663f"/><rect x="${cx + 6}" y="2" width="10" height="12" fill="#b5663f"/>`
  }
  g += `<rect x="0" y="54" width="1000" height="16" fill="${sl}"/><rect x="0" y="384" width="1000" height="16" fill="${p.wall}"/>`
  return { vb: '0 0 1000 400', body: g }
}

/** A pendant lamp with its glow and light cone, over a sideboard with a vase. */
export function lamp(p: Palette, uid: string): Drawing {
  const a = `${uid}-glow`
  const b = `${uid}-cone`
  const cord = mix(p.bg, '#ffffff', 0.3)
  return {
    vb: '0 0 1000 721',
    body: `<defs><radialGradient id="${a}" cx="700" cy="330" r="380" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${p.acc}" stop-opacity=".42"/><stop offset=".5" stop-color="${p.acc}" stop-opacity=".1"/><stop offset="1" stop-color="${p.acc}" stop-opacity="0"/></radialGradient>
<linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.acc}" stop-opacity=".3"/><stop offset="1" stop-color="${p.acc}" stop-opacity="0"/></linearGradient></defs>
<rect width="1000" height="721" fill="url(#${a})"/><path d="M640 304 L760 304 L900 630 L500 630Z" fill="url(#${b})"/>
<line x1="700" y1="0" x2="700" y2="232" stroke="${cord}" stroke-width="3"/>
<path d="M610 302 C610 236 790 236 790 302 Z" fill="${p.shade}"/><rect x="690" y="226" width="20" height="14" rx="3" fill="${p.shade}"/>
<ellipse cx="700" cy="302" rx="90" ry="9" fill="${mix(p.shade, '#000000', 0.35)}"/><ellipse cx="700" cy="306" rx="26" ry="10" fill="#fff6dc"/>
<rect x="520" y="640" width="400" height="90" fill="${p.board}"/><rect x="510" y="630" width="420" height="12" fill="${mix(p.board, '#ffffff', 0.12)}"/>
<rect x="590" y="604" width="120" height="26" fill="${mix(p.board, '#ffffff', 0.2)}"/><rect x="600" y="582" width="96" height="22" fill="${mix(p.acc, '#000000', 0.45)}"/>
<path d="M800 630 C786 600 790 584 804 572 H824 C838 584 842 600 828 630Z" fill="${mix(p.acc, '#000000', 0.3)}"/>
<g stroke="${mix(p.bg, '#ffffff', 0.38)}" stroke-width="3" fill="none"><path d="M812 574 C806 530 790 500 770 480"/><path d="M816 574 C820 520 836 492 858 470"/><path d="M814 574 C814 530 812 506 816 470"/></g>`,
  }
}

/** Victorian hall tiles: octagons and small squares, with a border strip. */
export function tiles(p: Palette, uid: string): Drawing {
  const id = `${uid}-tile`
  let dots = ''
  for (let i = 0; i < 23; i++) dots += `<rect x="10" y="${i * 32 + 10}" width="14" height="14" transform="rotate(45 17 ${i * 32 + 17})"/>`
  return {
    vb: '0 0 440 721',
    body: `<defs><pattern id="${id}" width="92" height="92" patternUnits="userSpaceOnUse" x="39"><rect width="92" height="92" fill="${p.t2}"/><polygon points="27,0 65,0 92,27 92,65 65,92 27,92 0,65 0,27" fill="${p.t1}" stroke="${p.grout}" stroke-width="3"/></pattern></defs>
<rect width="440" height="721" fill="url(#${id})"/><rect x="0" y="0" width="34" height="721" fill="${p.t3}"/><g fill="${p.t2}">${dots}</g><rect x="34" y="0" width="5" height="721" fill="${p.grout}"/>`,
  }
}

/** A fine-line ground floor plan with door swings, stairs, kitchen and room names. */
export function plan(p: Palette): Drawing {
  const L = p.line
  const bg = p.bg
  const steps = Array.from({ length: 9 }, (_, i) => `<line x1="440" y1="${375 + i * 19}" x2="510" y2="${375 + i * 19}"/>`).join('')
  return {
    vb: '0 0 560 600',
    body: `<g fill="none" stroke="${L}" stroke-linecap="square">
<g stroke-width="1.6"><line x1="30" y1="22" x2="530" y2="22"/><line x1="30" y1="14" x2="30" y2="30"/><line x1="530" y1="14" x2="530" y2="30"/></g>
<rect x="238" y="11" width="84" height="22" fill="${bg}" stroke="none"/>
<rect x="30" y="50" width="500" height="520" stroke-width="9"/>
<g stroke-width="6"><line x1="300" y1="50" x2="300" y2="190"/><line x1="300" y1="240" x2="300" y2="330"/><line x1="30" y1="330" x2="110" y2="330"/><line x1="170" y1="330" x2="380" y2="330"/><line x1="430" y1="330" x2="530" y2="330"/><line x1="340" y1="330" x2="340" y2="420"/><line x1="340" y1="470" x2="340" y2="570"/></g>
<g fill="${bg}" stroke="none"><rect x="90" y="44" width="140" height="12"/><rect x="360" y="44" width="120" height="12"/><rect x="24" y="130" width="12" height="120"/><rect x="420" y="564" width="60" height="12"/></g>
<g stroke-width="1.6"><line x1="90" y1="46.5" x2="230" y2="46.5"/><line x1="90" y1="53.5" x2="230" y2="53.5"/><line x1="360" y1="46.5" x2="480" y2="46.5"/><line x1="360" y1="53.5" x2="480" y2="53.5"/><line x1="26.5" y1="130" x2="26.5" y2="250"/><line x1="33.5" y1="130" x2="33.5" y2="250"/></g>
<g stroke-width="1.6"><path d="M110 330 L110 270 A60 60 0 0 1 170 330"/><path d="M300 240 L350 240 A50 50 0 0 0 300 190"/><path d="M430 330 L430 380 A50 50 0 0 1 380 330"/><path d="M340 470 L290 470 A50 50 0 0 1 340 420"/><path d="M480 570 L480 510 A60 60 0 0 0 420 570"/></g>
<g stroke-width="1.6"><rect x="440" y="356" width="70" height="190"/>${steps}<path d="M475 530 V372 M466 384 L475 372 L484 384"/></g>
<g stroke-width="1.6"><rect x="305" y="55" width="220" height="48"/><rect x="477" y="103" width="48" height="182"/><circle cx="380" cy="79" r="9"/><circle cx="410" cy="79" r="9"/><rect x="485" y="170" width="32" height="46" rx="6"/></g>
<g stroke-width="1.6"><rect x="62" y="240" width="168" height="54" rx="10"/><rect x="62" y="240" width="168" height="16" rx="6"/><rect x="104" y="150" width="86" height="50" rx="6"/><rect x="236" y="110" width="46" height="46" rx="8"/>
<circle cx="185" cy="455" r="50"/><rect x="171" y="384" width="28" height="18" rx="4"/><rect x="171" y="508" width="28" height="18" rx="4"/><rect x="114" y="441" width="18" height="28" rx="4"/><rect x="238" y="441" width="18" height="28" rx="4"/></g>
</g>
<g fill="${L}" font-family="${CARD_SANS}" font-weight="600" text-anchor="middle"><text data-art="1" x="280" y="27.5" font-size="15" letter-spacing="1">7.60 m</text><text data-art="1" x="165" y="112" font-size="13" letter-spacing="2.5">LIVING ROOM</text><text data-art="1" x="388" y="214" font-size="13" letter-spacing="2.5">KITCHEN</text><text data-art="1" x="185" y="372" font-size="13" letter-spacing="2.5">DINING</text><text data-art="1" x="392" y="404" font-size="13" letter-spacing="2.5">HALL</text></g>`,
  }
}

/** A kitchen wall: window, wall and base units, tiles, a plant and a tap. */
export function kitchen(p: Palette): Drawing {
  const u = p.unit
  const ud = mix(u, '#000000', 0.18)
  const br = '#c3a15f'
  let tl = ''
  let doors = ''
  for (let y = 286; y <= 318; y += 16) tl += `<line x1="0" y1="${y}" x2="1000" y2="${y}"/>`
  for (let x = 0; x <= 1000; x += 44)
    tl += `<line x1="${x}" y1="270" x2="${x}" y2="286"/><line x1="${x + 22}" y1="286" x2="${x + 22}" y2="302"/><line x1="${x}" y1="302" x2="${x}" y2="318"/><line x1="${x + 22}" y1="318" x2="${x + 22}" y2="330"/>`
  for (let x = 0; x < 1000; x += 125)
    doors += `<line x1="${x}" y1="348" x2="${x}" y2="510"/><rect x="${x + 50}" y="364" width="26" height="5" rx="2" fill="${br}" stroke="none"/><rect x="${x + 56}" y="400" width="5" height="30" rx="2" fill="${br}" stroke="none"/>`
  return {
    vb: '0 0 1000 510',
    body: `<rect width="1000" height="510" fill="#efe9de"/>
<rect x="390" y="40" width="220" height="230" fill="#f8f5ef"/><rect x="402" y="52" width="196" height="206" fill="#cfe2ea"/>
<path d="M402 200 Q470 160 530 186 T598 170 V258 H402Z" fill="#a9c29f"/><rect x="497" y="52" width="6" height="206" fill="#f8f5ef"/>
<rect x="0" y="270" width="1000" height="60" fill="#f6f2ea"/><g stroke="#ddd5c7" stroke-width="1.5">${tl}</g>
<rect x="30" y="40" width="330" height="180" fill="${u}"/><rect x="640" y="40" width="330" height="180" fill="${u}"/>
<g stroke="${ud}" stroke-width="3"><line x1="140" y1="40" x2="140" y2="220"/><line x1="250" y1="40" x2="250" y2="220"/><line x1="750" y1="40" x2="750" y2="220"/><line x1="860" y1="40" x2="860" y2="220"/></g>
<g fill="${br}"><rect x="128" y="186" width="5" height="24" rx="2"/><rect x="147" y="186" width="5" height="24" rx="2"/><rect x="738" y="186" width="5" height="24" rx="2"/><rect x="867" y="186" width="5" height="24" rx="2"/></g>
<path d="M150 330 H194 L188 292 H156Z" fill="#c9805a"/><g fill="#5f7d57"><ellipse cx="164" cy="268" rx="9" ry="26" transform="rotate(-20 164 268)"/><ellipse cx="180" cy="262" rx="9" ry="30" transform="rotate(14 180 262)"/></g>
<rect x="700" y="294" width="22" height="36" rx="4" fill="#fbf8f2" stroke="${ud}" stroke-width="2"/><rect x="730" y="302" width="20" height="28" rx="4" fill="#fbf8f2" stroke="${ud}" stroke-width="2"/>
<rect x="800" y="252" width="66" height="78" rx="12" fill="#c8a27a" transform="rotate(-6 833 291)"/>
<path d="M500 324 V292 Q500 280 512 280 H526 Q536 280 536 292" stroke="#9a958c" stroke-width="6" fill="none"/>
<rect x="0" y="330" width="1000" height="18" fill="#d9cfbe"/><rect x="440" y="326" width="120" height="6" fill="#b9b4aa"/>
<rect x="0" y="348" width="1000" height="162" fill="${u}"/><line x1="0" y1="386" x2="1000" y2="386" stroke="${ud}" stroke-width="3"/><g stroke="${ud}" stroke-width="3">${doors}</g>`,
  }
}
