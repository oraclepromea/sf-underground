/* SF Underground - Phase 7 cast portraits (classic script, file:// safe, no build step).
   Original stylised portraits drawn as SVG in code. No downloaded images, no real people.
   Each cast member is built from their data config (skin, hair, outfit, crew colour, accessories). */
(function () {
  'use strict';

  function hexToRgb(hex) {
    var h = String(hex || '#888888').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function shade(hex, f) {
    var c = hexToRgb(hex), t = f < 0 ? 0 : 255, p = Math.abs(f);
    return 'rgb(' + Math.round((t - c[0]) * p + c[0]) + ',' + Math.round((t - c[1]) * p + c[1]) + ',' + Math.round((t - c[2]) * p + c[2]) + ')';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var FACE = 'M 100 52 C 128 52 148 72 148 102 C 148 124 140 148 122 162 C 114 168 108 172 100 172 C 92 172 86 168 78 162 C 60 148 52 124 52 102 C 52 72 72 52 100 52 Z';
  var CAP = 'M 50 106 C 46 62 72 38 100 38 C 128 38 154 62 150 106 C 144 80 128 64 100 64 C 72 64 56 80 50 106 Z';
  var FRINGE = 'M 48 98 C 52 58 74 38 100 38 C 126 38 148 58 152 98 C 140 74 122 64 100 64 C 78 64 60 74 48 98 Z';

  function hairBack(c, id) {
    var hair = c.hair || '#15110f', out = '';
    if (c.hairStyle === 'bob') {
      out += '<path d="M 46 108 C 42 58 70 32 100 32 C 130 32 158 58 154 108 L 158 150 Q 154 166 140 164 L 134 150 L 132 96 L 68 96 L 66 150 L 60 164 Q 46 166 42 150 Z" fill="' + hair + '"/>';
    } else if (c.hairStyle === 'locs') {
      out += '<path d="M 46 112 C 40 56 68 30 100 30 C 132 30 160 56 154 112 L 158 168 Q 150 182 138 174 L 132 160 L 134 100 L 66 100 L 68 160 L 62 174 Q 50 182 42 168 Z" fill="' + hair + '"/>';
      out += '<g stroke="' + shade(hair, 0.28) + '" stroke-width="2.4" fill="none" opacity=".7">';
      out += '<path d="M 50 116 L 54 164"/><path d="M 58 108 L 60 166"/><path d="M 150 116 L 146 164"/><path d="M 142 108 L 140 166"/>';
      out += '</g>';
    } else if (c.hairStyle === 'ponytail') {
      out += '<path d="M 140 76 C 184 84 198 128 178 170 C 180 132 170 108 138 98 Z" fill="' + hair + '"/>';
      out += '<path d="M 144 84 Q 160 82 166 94" stroke="' + (c.outfitTrim || '#ff9d3c') + '" stroke-width="4" fill="none" stroke-linecap="round"/>';
    } else if (c.hairStyle === 'bun') {
      out += '<circle cx="100" cy="32" r="18" fill="' + hair + '"/>';
      out += '<path d="M 84 44 Q 100 38 116 44" stroke="' + (c.outfitTrim || '#7fdcff') + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    }
    return out;
  }

  function outfit(c, id) {
    var col = c.outfitColor || '#182338', trim = c.outfitTrim || c.color || '#19e3ff', out = '';
    var g = 'url(#fit_' + id + ')';
    var style = c.outfit || 'jacket';
    /* hood behind the neck */
    if (style === 'hoodie') {
      out += '<path d="M 62 184 C 58 158 82 150 100 150 C 118 150 142 158 138 184 C 132 200 118 202 116 184 L 84 184 C 82 202 68 200 62 184 Z" fill="' + shade(col, -0.25) + '"/>';
    }
    /* shoulders / torso */
    out += '<path d="M 10 244 C 14 202 44 182 76 176 L 124 176 C 156 182 186 202 190 244 Z" fill="' + g + '"/>';
    /* shoulder seams */
    out += '<path d="M 44 188 C 50 206 52 224 52 244" stroke="' + shade(col, -0.3) + '" stroke-width="2.4" fill="none"/>';
    out += '<path d="M 156 188 C 150 206 148 224 148 244" stroke="' + shade(col, -0.3) + '" stroke-width="2.4" fill="none"/>';
    if (style === 'hoodie') {
      /* collar rim, drawstrings, pocket */
      out += '<path d="M 82 180 Q 100 194 118 180" stroke="' + shade(col, -0.4) + '" stroke-width="4" fill="none"/>';
      out += '<path d="M 90 190 L 86 222" stroke="' + trim + '" stroke-width="3.2" stroke-linecap="round"/>';
      out += '<path d="M 110 190 L 114 222" stroke="' + trim + '" stroke-width="3.2" stroke-linecap="round"/>';
      out += '<path d="M 70 236 C 74 222 84 216 100 216 C 116 216 126 222 130 236" stroke="' + shade(col, -0.3) + '" stroke-width="2.6" fill="none"/>';
      out += '<path d="M 56 196 Q 72 190 84 186" stroke="' + trim + '" stroke-width="2.6" fill="none" opacity=".7"/>';
    } else if (style === 'work') {
      /* mechanic jacket: inner tee, collar flaps, zip, chest pockets */
      out += '<path d="M 80 177 L 100 208 L 120 177 L 112 175 L 100 196 L 88 175 Z" fill="#0d1420"/>';
      out += '<path d="M 68 180 L 94 200 L 84 214 L 58 190 Z" fill="' + trim + '"/>';
      out += '<path d="M 132 180 L 106 200 L 116 214 L 142 190 Z" fill="' + trim + '"/>';
      out += '<path d="M 100 208 L 100 244" stroke="' + shade(trim, -0.35) + '" stroke-width="2.6" stroke-dasharray="3 4"/>';
      out += '<rect x="58" y="220" width="26" height="16" rx="3" fill="none" stroke="' + shade(col, 0.18) + '" stroke-width="2.2"/>';
      out += '<rect x="116" y="220" width="26" height="16" rx="3" fill="none" stroke="' + shade(col, 0.18) + '" stroke-width="2.2"/>';
    } else if (style === 'overalls') {
      /* hi-vis overalls: bib, straps, reflectors */
      out += '<path d="M 78 200 L 122 200 L 126 244 L 74 244 Z" fill="' + shade(col, 0.16) + '"/>';
      out += '<path d="M 70 180 L 80 202 M 130 180 L 120 202" stroke="' + shade(col, 0.16) + '" stroke-width="9" stroke-linecap="round"/>';
      out += '<rect x="78" y="214" width="44" height="7" fill="#ffe066"/>';
      out += '<rect x="78" y="226" width="44" height="4" fill="#ffe066" opacity=".7"/>';
      out += '<circle cx="84" cy="204" r="2.6" fill="' + trim + '"/><circle cx="116" cy="204" r="2.6" fill="' + trim + '"/>';
    } else if (style === 'blazer') {
      /* blazer: shirt V, lapels, accent pocket square */
      out += '<path d="M 82 177 L 100 226 L 118 177 Z" fill="#0c111b"/>';
      out += '<path d="M 82 177 L 100 226 L 86 232 L 66 188 Z" fill="' + shade(col, 0.14) + '"/>';
      out += '<path d="M 118 177 L 100 226 L 114 232 L 134 188 Z" fill="' + shade(col, 0.14) + '"/>';
      out += '<path d="M 66 188 L 86 232 M 134 188 L 114 232" stroke="' + trim + '" stroke-width="2.2" fill="none" opacity=".8"/>';
      out += '<rect x="138" y="216" width="16" height="9" rx="2" fill="' + trim + '"/>';
    } else if (style === 'racer') {
      /* racing suit with accent chevrons and a chest patch */
      out += '<path d="M 50 188 L 70 180 L 62 244 L 40 244 Z" fill="' + trim + '" opacity=".22"/>';
      out += '<path d="M 150 188 L 130 180 L 138 244 L 160 244 Z" fill="' + trim + '" opacity=".22"/>';
      out += '<path d="M 76 178 L 100 214 L 124 178" stroke="' + trim + '" stroke-width="4" fill="none"/>';
      out += '<path d="M 100 214 L 100 244" stroke="' + trim + '" stroke-width="3" stroke-dasharray="4 4"/>';
      out += '<circle cx="140" cy="214" r="11" fill="#0c0d12" stroke="' + trim + '" stroke-width="2.4"/>';
      out += '<path d="M 135 214 L 140 208 L 145 214 L 140 220 Z" fill="' + trim + '"/>';
    } else {
      /* jacket */
      out += '<path d="M 80 177 L 100 210 L 120 177 L 112 175 L 100 198 L 88 175 Z" fill="#0d1420"/>';
      out += '<path d="M 64 184 L 92 202 L 84 214 L 56 194 Z" fill="' + trim + '" opacity=".9"/>';
      out += '<path d="M 136 184 L 108 202 L 116 214 L 144 194 Z" fill="' + trim + '" opacity=".9"/>';
      out += '<path d="M 100 210 L 100 244" stroke="' + shade(trim, -0.3) + '" stroke-width="2.6" stroke-dasharray="3 4"/>';
      out += '<path d="M 30 200 L 56 188 L 60 198 L 34 212 Z" fill="' + trim + '" opacity=".65"/>';
      out += '<path d="M 170 200 L 144 188 L 140 198 L 166 212 Z" fill="' + trim + '" opacity=".65"/>';
    }
    return out;
  }

  function head(c, id) {
    var skin = c.skin || '#c08a5e', sd = c.skinShade || '#8f5a37', hair = c.hair || '#15110f', out = '';
    var st = c.hairStyle || 'crop', hidden = st === 'helmet';
    /* neck */
    out += '<rect x="86" y="156" width="28" height="32" rx="11" fill="' + sd + '"/>';
    /* shoulders + neck shadow order: neck drawn first, then outfit, then head from render() */
    return out;
  }

  function face(c, id) {
    var skin = c.skin || '#c08a5e', sd = c.skinShade || '#8f5a37', hair = c.hair || '#15110f', out = '';
    /* ears */
    out += '<ellipse cx="51" cy="114" rx="8" ry="12" fill="' + skin + '" stroke="' + sd + '" stroke-width="2"/>';
    out += '<ellipse cx="149" cy="114" rx="8" ry="12" fill="' + skin + '" stroke="' + sd + '" stroke-width="2"/>';
    out += '<path d="M 49 110 Q 53 114 50 120" stroke="' + sd + '" stroke-width="2" fill="none"/>';
    out += '<path d="M 151 110 Q 147 114 150 120" stroke="' + sd + '" stroke-width="2" fill="none"/>';
    /* head shape */
    out += '<path d="' + FACE + '" fill="' + skin + '"/>';
    /* side shade + jaw shade */
    out += '<path d="M 100 52 C 128 52 148 72 148 102 C 148 124 140 148 122 162 C 114 168 108 172 100 172 Z" fill="#000" opacity=".1"/>';
    out += '<path d="M 62 140 C 72 160 86 170 100 172 C 114 170 128 160 138 140 C 120 158 80 158 62 140 Z" fill="#000" opacity=".12"/>';
    /* cheek light */
    out += '<ellipse cx="72" cy="128" rx="11" ry="7" fill="#fff" opacity=".13"/>';
    out += '<ellipse cx="128" cy="128" rx="11" ry="7" fill="#fff" opacity=".08"/>';
    return out;
  }

  function features(c, id) {
    var hair = c.hair || '#15110f', sd = c.skinShade || '#8f5a37', out = '';
    var f = c.facial || 'none', mouth = c.mouth || 'smile', brow = c.brow || 'flat', eyes = c.eyes || '#1a120e';
    /* facial hair behind mouth */
    if (f === 'stubble') {
      out += '<path d="M 60 128 C 64 152 82 170 100 173 C 118 170 136 152 140 128 C 132 148 118 160 100 160 C 82 160 68 148 60 128 Z" fill="' + hair + '" opacity=".3"/>';
      out += '<path d="M 84 138 Q 100 133 116 138 Q 100 142 84 138 Z" fill="' + hair + '" opacity=".22"/>';
    } else if (f === 'beard') {
      out += '<path d="M 55 112 C 56 150 76 178 100 180 C 124 178 144 150 145 112 C 140 136 128 148 116 150 L 84 150 C 72 148 60 136 55 112 Z" fill="' + hair + '"/>';
      out += '<path d="M 82 140 Q 100 131 118 140 Q 100 148 82 140 Z" fill="' + hair + '"/>';
    } else if (f === 'goatee') {
      out += '<path d="M 88 156 Q 100 150 112 156 Q 115 172 100 177 Q 85 172 88 156 Z" fill="' + hair + '"/>';
      out += '<path d="M 84 141 Q 100 134 116 141 Q 100 145 84 141 Z" fill="' + hair + '"/>';
    } else if (f === 'moustache') {
      out += '<path d="M 79 143 Q 90 132 100 137 Q 110 132 121 143 Q 110 147 100 142 Q 90 147 79 143 Z" fill="' + hair + '"/>';
    }
    /* mouth */
    var lip = '#4a221c';
    if (mouth === 'grin') {
      out += '<path d="M 82 143 Q 100 162 118 143 Q 100 148 82 143 Z" fill="#fff8f0" stroke="' + lip + '" stroke-width="2.4" stroke-linejoin="round"/>';
      out += '<path d="M 86 147 Q 100 152 114 147" stroke="' + lip + '" stroke-width="1.4" fill="none" opacity=".5"/>';
    } else if (mouth === 'smile') {
      out += '<path d="M 84 146 Q 100 158 116 146" stroke="' + lip + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    } else if (mouth === 'smirk') {
      out += '<path d="M 86 151 Q 102 156 117 144" stroke="' + lip + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    } else if (mouth === 'none') {
      /* hidden by the helmet */
    } else {
      out += '<path d="M 88 149 Q 100 154 112 149" stroke="' + lip + '" stroke-width="3.2" fill="none" stroke-linecap="round"/>';
    }
    /* nose */
    out += '<path d="M 100 112 C 98 120 94 126 95 130 C 98 134 103 134 106 130" stroke="' + sd + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
    /* eyes */
    if (eyes !== 'none') {
      out += eye(79, eyes) + eye(121, eyes);
    }
    /* brows */
    if (brow === 'thick') {
      out += '<path d="M 67 96 Q 79 88 92 94" stroke="' + hair + '" stroke-width="5.2" fill="none" stroke-linecap="round"/>';
      out += '<path d="M 133 96 Q 121 88 108 94" stroke="' + hair + '" stroke-width="5.2" fill="none" stroke-linecap="round"/>';
    } else if (brow === 'arched') {
      out += '<path d="M 68 97 Q 80 86 92 92" stroke="' + hair + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
      out += '<path d="M 132 97 Q 120 86 108 92" stroke="' + hair + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
    } else if (brow === 'flat') {
      out += '<path d="M 69 95 L 91 94" stroke="' + hair + '" stroke-width="4.2" fill="none" stroke-linecap="round"/>';
      out += '<path d="M 131 95 L 109 94" stroke="' + hair + '" stroke-width="4.2" fill="none" stroke-linecap="round"/>';
    }
    /* glasses */
    if (c.glasses === 'rect') {
      out += '<g fill="rgba(110,240,215,0.2)" stroke="#1c2a28" stroke-width="4">';
      out += '<rect x="65" y="99" width="30" height="21" rx="7"/><rect x="105" y="99" width="30" height="21" rx="7"/>';
      out += '</g><path d="M 95 108 L 105 108 M 65 106 L 52 110 M 135 106 L 148 110" stroke="#1c2a28" stroke-width="3.4" fill="none"/>';
      out += '<path d="M 70 104 L 80 104 L 74 115 L 68 115 Z" fill="#fff" opacity=".25"/>';
    } else if (c.glasses === 'shades') {
      out += '<path d="M 62 100 L 138 100 L 136 110 L 124 108 L 121 122 Q 108 126 98 118 L 102 100 L 98 100 L 102 118 Q 92 126 79 122 L 76 108 L 64 110 Z" fill="#0d0f14" stroke="#0d0f14" stroke-width="2"/>';
      out += '<rect x="67" y="102" width="26" height="17" rx="6" fill="#0d0f14"/><rect x="107" y="102" width="26" height="17" rx="6" fill="#0d0f14"/>';
      out += '<path d="M 71 105 L 84 105 L 76 116 L 70 115 Z" fill="' + (c.outfitTrim || '#b6ff1a') + '" opacity=".6"/>';
      out += '<path d="M 111 105 L 124 105 L 116 116 L 110 115 Z" fill="' + (c.outfitTrim || '#b6ff1a') + '" opacity=".35"/>';
      out += '<path d="M 95 105 L 105 105" stroke="#0d0f14" stroke-width="4"/>';
    }
    return out;
  }

  function eye(cx, color) {
    return '<ellipse cx="' + cx + '" cy="108.5" rx="9.6" ry="6" fill="#f7f1ea"/>' +
      '<circle cx="' + cx + '" cy="108.5" r="4.4" fill="' + color + '"/>' +
      '<circle cx="' + cx + '" cy="108.5" r="2.1" fill="#0b0b0d"/>' +
      '<circle cx="' + (cx - 1.6) + '" cy="107" r="1.25" fill="#fff" opacity=".92"/>' +
      '<path d="M ' + (cx - 10) + ' 106 Q ' + cx + ' 99 ' + (cx + 10) + ' 106" stroke="#1a1210" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  }

  function hairFront(c, id) {
    var hair = c.hair || '#15110f', hat = c.hat || '#222833', out = '';
    var st = c.hairStyle || 'crop';
    if (st === 'helmet') {
      var red = hat;
      /* full-face racing helmet with dark visor and accent reflection */
      out += '<path d="M 32 114 C 32 52 62 20 100 20 C 138 20 168 52 168 114 L 168 146 C 168 158 156 166 142 166 L 58 166 C 44 166 32 158 32 146 Z" fill="url(#hat_' + id + ')"/>';
      out += '<path d="M 58 44 C 76 28 124 28 142 44" stroke="#fff" stroke-width="6" fill="none" opacity=".35" stroke-linecap="round"/>';
      out += '<path d="M 40 92 L 160 92 L 162 130 C 142 140 120 143 100 143 C 80 143 58 140 38 130 Z" fill="#08090d"/>';
      out += '<path d="M 48 98 L 112 98 L 86 132 L 42 124 Z" fill="' + (c.outfitTrim || '#ff1f4b') + '" opacity=".65"/>';
      out += '<path d="M 122 98 L 146 98 L 124 136 L 108 136 Z" fill="#ff3355" opacity=".7"/>';
      out += '<path d="M 100 92 L 100 143" stroke="#1a1c24" stroke-width="6"/>';
      out += '<path d="M 40 132 C 60 142 80 145 100 145 C 120 145 140 142 160 132 L 154 160 C 150 164 142 166 134 166 L 66 166 C 58 166 50 164 46 160 Z" fill="#14161c"/>';
      out += '<rect x="60" y="150" width="26" height="7" rx="3.5" fill="' + (c.outfitTrim || '#ff1f4b') + '"/>';
      out += '<rect x="94" y="150" width="12" height="7" rx="3.5" fill="#2a2e38"/>';
      out += '<rect x="114" y="150" width="26" height="7" rx="3.5" fill="' + (c.outfitTrim || '#ff1f4b') + '"/>';
      out += '<circle cx="40" cy="112" r="6" fill="#1a1c24" stroke="' + (c.outfitTrim || '#ff1f4b') + '" stroke-width="2"/>';
      out += '<circle cx="160" cy="112" r="6" fill="#1a1c24" stroke="' + (c.outfitTrim || '#ff1f4b') + '" stroke-width="2"/>';
      return out;
    }
    if (st === 'beanie') {
      out += '<path d="M 46 100 C 46 52 70 28 100 28 C 130 28 154 52 154 100 L 154 106 L 46 106 Z" fill="' + hat + '"/>';
      out += '<path d="M 48 74 C 74 60 126 60 152 74" stroke="#fff" stroke-width="3" fill="none" opacity=".14"/>';
      out += '<rect x="42" y="94" width="116" height="20" rx="9" fill="' + shade(hat, -0.3) + '"/>';
      out += '<g stroke="#fff" stroke-width="2" opacity=".18">';
      for (var x = 52; x <= 148; x += 12) out += '<path d="M ' + x + ' 98 L ' + x + ' 110"/>';
      out += '</g>';
      /* hair peeking below the cuff */
      out += '<path d="M 50 108 Q 58 100 68 108 L 66 120 Q 56 118 52 112 Z" fill="' + hair + '"/>';
      out += '<path d="M 150 108 Q 142 100 132 108 L 134 120 Q 144 118 148 112 Z" fill="' + hair + '"/>';
      return out;
    }
    if (st === 'bob') {
      out += '<path d="' + FRINGE + '" fill="' + hair + '"/>';
      out += '<path d="M 62 84 Q 84 66 118 70" stroke="' + shade(hair, 0.3) + '" stroke-width="3" fill="none" opacity=".6"/>';
      return out;
    }
    if (st === 'locs') {
      out += '<path d="' + FRINGE + '" fill="' + hair + '"/>';
      out += '<path d="M 64 82 Q 86 64 120 68" stroke="' + shade(hair, 0.3) + '" stroke-width="3" fill="none" opacity=".55"/>';
      return out;
    }
    if (st === 'afro') {
      var xs = [66, 100, 134, 56, 144, 82, 118, 66, 134];
      var ys = [70, 48, 70, 92, 92, 56, 56, 56, 56];
      var rs = [24, 27, 24, 18, 18, 21, 21, 21, 21];
      for (var i = 0; i < xs.length; i++) out += '<circle cx="' + xs[i] + '" cy="' + ys[i] + '" r="' + rs[i] + '" fill="' + hair + '"/>';
      out += '<path d="M 64 88 Q 100 68 136 88" stroke="' + hair + '" stroke-width="9" fill="none" stroke-linecap="round"/>';
      out += '<path d="M 72 58 Q 100 44 128 58" stroke="' + shade(hair, 0.3) + '" stroke-width="3" fill="none" opacity=".5"/>';
      return out;
    }
    if (st === 'bun') {
      out += '<path d="' + CAP + '" fill="' + hair + '"/>';
      out += '<path d="M 60 84 Q 86 64 126 74" stroke="' + shade(hair, 0.3) + '" stroke-width="3" fill="none" opacity=".55"/>';
      out += '<path d="M 52 102 L 54 124" stroke="' + hair + '" stroke-width="7" stroke-linecap="round"/>';
      out += '<path d="M 148 102 L 146 124" stroke="' + hair + '" stroke-width="7" stroke-linecap="round"/>';
      return out;
    }
    if (st === 'ponytail') {
      out += '<path d="' + CAP + '" fill="' + hair + '"/>';
      out += '<path d="M 62 82 Q 88 64 124 72" stroke="' + shade(hair, 0.3) + '" stroke-width="3" fill="none" opacity=".55"/>';
      out += '<path d="M 52 104 L 54 122" stroke="' + hair + '" stroke-width="6" stroke-linecap="round"/>';
      return out;
    }
    /* crop */
    out += '<path d="' + CAP + '" fill="' + hair + '"/>';
    out += '<path d="M 64 78 Q 88 62 122 68" stroke="' + shade(hair, 0.28) + '" stroke-width="3" fill="none" opacity=".55"/>';
    out += '<path d="M 52 102 L 54 124" stroke="' + hair + '" stroke-width="6" stroke-linecap="round"/>';
    out += '<path d="M 148 102 L 146 124" stroke="' + hair + '" stroke-width="6" stroke-linecap="round"/>';
    return out;
  }

  function extras(c, id) {
    var trim = c.outfitTrim || c.color || '#19e3ff', out = '';
    if (c.earrings === 'hoop') {
      out += '<circle cx="51" cy="130" r="8" stroke="#ffd24a" stroke-width="3" fill="none"/>';
      out += '<circle cx="149" cy="130" r="8" stroke="#ffd24a" stroke-width="3" fill="none"/>';
    } else if (c.earrings === 'stud') {
      out += '<circle cx="51" cy="127" r="3.4" fill="' + trim + '" stroke="#fff" stroke-width="1"/>';
      out += '<circle cx="149" cy="127" r="3.4" fill="' + trim + '" stroke="#fff" stroke-width="1"/>';
    }
    if (c.acc === 'chain') {
      out += '<path d="M 82 182 Q 100 206 118 182" stroke="#ffd24a" stroke-width="3.2" fill="none"/>';
      out += '<circle cx="100" cy="203" r="5" fill="' + trim + '" stroke="#ffd24a" stroke-width="2"/>';
    } else if (c.acc === 'headphones') {
      out += '<path d="M 58 168 Q 100 138 142 168" stroke="#e8ecf2" stroke-width="7" fill="none" stroke-linecap="round"/>';
      out += '<rect x="44" y="158" width="18" height="28" rx="8" fill="#1d222c" stroke="' + trim + '" stroke-width="2.4"/>';
      out += '<rect x="138" y="158" width="18" height="28" rx="8" fill="#1d222c" stroke="' + trim + '" stroke-width="2.4"/>';
    }
    return out;
  }

  function render(c) {
    if (!c) return '';
    var id = String(c.id || 'x').replace(/[^a-z0-9_]/gi, '');
    var acc = c.color || '#19e3ff', bg = c.bg || '#10141f';
    var col = c.outfitColor || '#182338', trim = c.outfitTrim || acc;
    var helmet = c.hairStyle === 'helmet';
    var crew = String(c.crew || 'SFU').replace(/^Your corner$/, 'UN'); /* monogram */
    var mono = crewNameMonogram(c);
    var s = '<svg class="st-portrait-svg" viewBox="0 0 200 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Portrait of ' + esc(c.short || c.name || '') + '" xmlns="http://www.w3.org/2000/svg">';
    s += '<defs>';
    s += '<linearGradient id="bg_' + id + '" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="' + shade(bg, 0.22) + '"/><stop offset="1" stop-color="#05070d"/></linearGradient>';
    s += '<radialGradient id="gl_' + id + '" cx="0.5" cy="0.44" r="0.58"><stop offset="0" stop-color="' + acc + '" stop-opacity="0.55"/><stop offset="1" stop-color="' + acc + '" stop-opacity="0"/></radialGradient>';
    s += '<linearGradient id="fit_' + id + '" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="' + shade(col, 0.14) + '"/><stop offset="1" stop-color="' + shade(col, -0.28) + '"/></linearGradient>';
    if (helmet) s += '<linearGradient id="hat_' + id + '" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="' + shade(c.hat || '#d3121f', 0.25) + '"/><stop offset="0.55" stop-color="' + (c.hat || '#d3121f') + '"/><stop offset="1" stop-color="' + shade(c.hat || '#d3121f', -0.55) + '"/></linearGradient>';
    s += '<pattern id="dots_' + id + '" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff" opacity="0.09"/></pattern>';
    s += '</defs>';

    /* background */
    s += '<rect x="0" y="0" width="200" height="240" fill="url(#bg_' + id + ')"/>';
    s += '<path d="M -30 204 L 56 28 L 82 28 L -4 204 Z" fill="' + acc + '" opacity="0.12"/>';
    s += '<path d="M 8 232 L 96 44 L 108 44 L 20 232 Z" fill="' + acc + '" opacity="0.08"/>';
    s += '<path d="M 132 240 L 212 80 L 228 80 L 148 240 Z" fill="' + acc + '" opacity="0.1"/>';
    s += '<rect x="0" y="0" width="200" height="240" fill="url(#dots_' + id + ')"/>';
    s += '<circle cx="100" cy="108" r="90" fill="url(#gl_' + id + ')"/>';
    s += '<circle cx="100" cy="112" r="70" fill="none" stroke="' + acc + '" stroke-width="1.6" opacity="0.35"/>';
    s += '<circle cx="100" cy="112" r="62" fill="none" stroke="' + acc + '" stroke-width="1" opacity="0.22" stroke-dasharray="3 7"/>';

    /* figure */
    s += hairBack(c, id);
    s += head(c, id);
    s += outfit(c, id);
    s += face(c, id);
    s += hairFront(c, id);
    if (!helmet) s += features(c, id);
    s += extras(c, id);

    /* frame + crew monogram */
    s += '<rect x="2.5" y="2.5" width="195" height="235" rx="14" fill="none" stroke="' + acc + '" stroke-width="4" opacity="0.9"/>';
    s += '<rect x="7" y="7" width="186" height="226" rx="10" fill="none" stroke="#05070d" stroke-width="2" opacity="0.7"/>';
    s += '<g transform="translate(166 34)"><circle r="17" fill="#05070d" stroke="' + acc + '" stroke-width="2.6"/><text x="0" y="6" text-anchor="middle" font-family="Arial Black, Impact, Arial, sans-serif" font-weight="900" font-size="16" fill="' + acc + '">' + esc(mono) + '</text></g>';
    s += '</svg>';
    return s;
  }

  function crewNameMonogram(c) {
    var crew = c.crew || 'SFU';
    if (crew === 'Your corner') return 'SF';
    var parts = crew.replace(/^The\s+/i, '').split(/\s+/);
    var m = (parts[0] ? parts[0][0] : 'S') + (parts[1] ? parts[1][1] : (parts[0] ? parts[0][1] || '' : 'U'));
    if (!m || m.length < 2) m = (parts[0] ? parts[0].slice(0, 2) : 'SU');
    return m.toUpperCase();
  }

  window.SFStoryPortraits = { render: render };
})();
