import { ZODIAC_SIGNS, norm360, type AspectTypeId, type WesternChartResult } from '../engines/western';
import { BRANCH_GRID_POSITION, formatPalaceTitle, type ZiWeiChartResult } from '../engines/ziwei';
import type { BirthProfile } from '../types/archive';
import { formatZhDateTime } from './formatters';

const ASPECT_HEX: Record<AspectTypeId, string> = {
  conjunction: '#dfc48d',
  sextile: '#89a5bf',
  square: '#c5786c',
  trine: '#88b392',
  opposition: '#d08275',
};

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/**
 * Generates a high-resolution (1400×1840) Royal Observatory archival PNG card
 * combining the user's real Western Natal Wheel & 4×4 Zi Wei Core Chart.
 */
export function exportObservatoryChartCardPng(
  profile: BirthProfile,
  ziwei: ZiWeiChartResult,
  western: WesternChartResult
): void {
  const W = 1400;
  const H = 1840;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep midnight-indigo obsidian observatory backdrop
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.34, 40, W * 0.5, H * 0.45, H * 0.72);
  bg.addColorStop(0, '#131f3b');
  bg.addColorStop(0.5, '#091021');
  bg.addColorStop(1, '#050811');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle deterministic starfield dots
  for (let i = 0; i < 140; i++) {
    const s1 = Math.sin((i + 1) * 91.7) * 43758.5453;
    const s2 = Math.sin((i + 1) * 193.3) * 43758.5453;
    const x = (s1 - Math.floor(s1)) * W;
    const y = (s2 - Math.floor(s2)) * H;
    const r = 0.7 + ((i * 7) % 10) * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(223,196,141,0.45)' : 'rgba(245,239,227,0.28)';
    ctx.fill();
  }

  // 2. Royal Observatory Double Brass Border & Corner Fiducials
  const pad = 42;
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  ctx.strokeStyle = 'rgba(223, 196, 141, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2);

  // Corner L-fiducials
  const fid = 24;
  ctx.strokeStyle = '#DFC48D';
  ctx.lineWidth = 2.5;
  [
    [pad, pad, 1, 1],
    [W - pad, pad, -1, 1],
    [pad, H - pad, 1, -1],
    [W - pad, H - pad, -1, -1],
  ].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * fid);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * fid, cy);
    ctx.stroke();
  });

  // 3. Header Ledger
  ctx.textAlign = 'center';
  ctx.fillStyle = '#B89B63';
  ctx.font = '500 18px "Noto Sans TC", sans-serif';
  ctx.fillText('星 籍  ·  A S T R A L   A R C H I V E', W / 2, 110);

  ctx.fillStyle = '#F5EFE3';
  ctx.font = '600 46px "Noto Serif TC", Georgia, serif';
  ctx.fillText(`${profile.name} 的本命星籍圖卡`, W / 2, 174);

  const birthStr = `${formatZhDateTime(profile.birthDate, profile.birthTime, profile.timeUnknown)}  ·  ${profile.birthPlace.name}`;
  ctx.fillStyle = '#C8C0B0';
  ctx.font = '400 21px "Noto Sans TC", sans-serif';
  ctx.fillText(birthStr, W / 2, 218);

  // Key Signature Row
  const sun = western.planets.find((p) => p.id === 'sun');
  const moon = western.planets.find((p) => p.id === 'moon');
  const soulPalace = ziwei.palaces[ziwei.soulPalaceIndex];
  const bodyPalace = ziwei.palaces[ziwei.bodyPalaceIndex];
  const ziweiMajor =
    soulPalace?.majorStars.length
      ? soulPalace.majorStars.map((s) => s.name).join('・')
      : '空宮（借對宮）';

  const sigLine = `太陽 ${sun?.sign.name ?? '—'}  ·  月亮 ${moon?.sign.name ?? '—'}  ·  上升 ${
    western.ascendant ? western.ascendant.sign.name : '時辰不明'
  }  ｜  紫微命宮：${ziweiMajor}（${ziwei.fiveElementsClass}）`;
  ctx.fillStyle = '#EFE0BC';
  ctx.font = '500 22px "Noto Serif TC", serif';
  ctx.fillText(sigLine, W / 2, 266);

  // Divider line
  const divGrad = ctx.createLinearGradient(120, 0, W - 120, 0);
  divGrad.addColorStop(0, 'rgba(223,196,141,0)');
  divGrad.addColorStop(0.5, 'rgba(223,196,141,0.45)');
  divGrad.addColorStop(1, 'rgba(223,196,141,0)');
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(120, 294);
  ctx.lineTo(W - 120, 294);
  ctx.stroke();

  // 4. Upper-Center Vector Western Natal Wheel
  const wCx = W / 2;
  const wCy = 638;
  const rOuter = 296;
  const rZodiacInner = 246;
  const rPlanets = 204;
  const rHub = 148;
  const anchorLon = western.ascendant?.longitude ?? 0;
  const lonToAng = (lon: number) => norm360(180 - (lon - anchorLon));

  ctx.beginPath();
  ctx.arc(wCx, wCy, rOuter, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 11, 22, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.58)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(wCx, wCy, rZodiacInner, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(wCx, wCy, rHub, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6, 10, 20, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 12 Zodiac Sign Dividers & Glyphs
  for (const sign of ZODIAC_SIGNS) {
    const startA = lonToAng(sign.index * 30);
    const midA = lonToAng(sign.index * 30 + 15);
    const p1 = polar(wCx, wCy, rZodiacInner, startA);
    const p2 = polar(wCx, wCy, rOuter, startA);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = 'rgba(223, 196, 141, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const lbl = polar(wCx, wCy, (rZodiacInner + rOuter) / 2, midA);
    ctx.fillStyle = '#DFC48D';
    ctx.font = '24px "Noto Sans Symbols 2", "Segoe UI Symbol", serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(sign.glyph.replace('\uFE0E', ''), lbl.x, lbl.y);
  }

  // Aspect Chords
  for (const asp of western.aspects.slice(0, 22)) {
    const pA = western.planets.find((p) => p.id === asp.planetA);
    const pB = western.planets.find((p) => p.id === asp.planetB);
    if (!pA || !pB) continue;
    const ptA = polar(wCx, wCy, rHub, lonToAng(pA.longitude));
    const ptB = polar(wCx, wCy, rHub, lonToAng(pB.longitude));
    ctx.beginPath();
    ctx.moveTo(ptA.x, ptA.y);
    ctx.lineTo(ptB.x, ptB.y);
    ctx.strokeStyle = ASPECT_HEX[asp.type.id];
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Spread planets cleanly so close conjunctions never overlap on PNG export
  const placed = western.planets
    .filter((p) => p.id !== 'northNode')
    .map((p) => ({ planet: p, trueAng: lonToAng(p.longitude), dispAng: lonToAng(p.longitude) }))
    .sort((a, b) => a.trueAng - b.trueAng);
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < placed.length; i++) {
      const c = placed[i];
      const n = placed[(i + 1) % placed.length];
      const diff = i === placed.length - 1 ? n.dispAng + 360 - c.dispAng : n.dispAng - c.dispAng;
      if (diff < 12) {
        const push = (12 - diff) / 2 + 0.2;
        c.dispAng = norm360(c.dispAng - push);
        n.dispAng = norm360(n.dispAng + push);
      }
    }
  }

  for (const { planet, trueAng, dispAng } of placed) {
    const tOut = polar(wCx, wCy, rZodiacInner, trueAng);
    const pos = polar(wCx, wCy, rPlanets, dispAng);
    ctx.beginPath();
    ctx.moveTo(tOut.x, tOut.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = 'rgba(223, 196, 141, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#0B1224';
    ctx.fill();
    ctx.strokeStyle = '#DFC48D';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#F5EFE3';
    ctx.font = '20px "Noto Sans Symbols 2", "Segoe UI Symbol", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(planet.glyph.replace('\uFE0E', ''), pos.x, pos.y + 1);
  }

  // 5. Lower Section: Compact 4×4 Zi Wei Archival Mini-Board
  const boardX = 110;
  const boardY = 985;
  const boardW = W - 220;
  const boardH = 680;
  const cellW = boardW / 4;
  const cellH = boardH / 4;

  ctx.fillStyle = 'rgba(8, 13, 24, 0.92)';
  ctx.fillRect(boardX, boardY, boardW, boardH);
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(boardX, boardY, boardW, boardH);

  // Draw 12 palaces
  ctx.textBaseline = 'top';
  for (const palace of ziwei.palaces) {
    const pos = BRANCH_GRID_POSITION[palace.earthlyBranch];
    if (!pos) continue;
    const x = boardX + pos.col * cellW;
    const y = boardY + pos.row * cellH;

    ctx.strokeStyle = 'rgba(223, 196, 141, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, cellW, cellH);

    // Highlight Soul Palace subtly
    if (palace.index === ziwei.soulPalaceIndex) {
      ctx.fillStyle = 'rgba(223, 196, 141, 0.085)';
      ctx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
    }

    // Major stars
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5E7C4';
    ctx.font = '600 20px "Noto Serif TC", serif';
    const majors =
      palace.majorStars.length > 0
        ? palace.majorStars.map((s) => `${s.name}${s.mutagen ? `[${s.mutagen}]` : ''}`).join(' ')
        : '空宮';
    ctx.fillText(majors, x + 14, y + 14, cellW - 28);

    // Minor stars (first 3)
    if (palace.minorStars.length > 0) {
      ctx.fillStyle = '#A8BDD4';
      ctx.font = '400 15px "Noto Sans TC", sans-serif';
      const minors = palace.minorStars
        .slice(0, 4)
        .map((s) => s.name)
        .join(' ');
      ctx.fillText(minors, x + 14, y + 48, cellW - 28);
    }

    // Bottom palace title & stem-branch
    ctx.fillStyle = '#DFC48D';
    ctx.font = '600 18px "Noto Serif TC", serif';
    ctx.fillText(
      `${palace.name}${palace.isBodyPalace ? '·身' : ''}`,
      x + 14,
      y + cellH - 34
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#9D9587';
    ctx.font = '400 16px "Noto Serif TC", serif';
    ctx.fillText(
      `${palace.heavenlyStem}${palace.earthlyBranch} ${palace.decadalRange[0]}-${palace.decadalRange[1]}`,
      x + cellW - 14,
      y + cellH - 32
    );
  }

  // Center 2×2 Zi Wei Ledger
  const cX = boardX + cellW;
  const cY = boardY + cellH;
  const cW = cellW * 2;
  const cH = cellH * 2;
  ctx.fillStyle = 'rgba(11, 17, 32, 0.96)';
  ctx.fillRect(cX + 1, cY + 1, cW - 2, cH - 2);
  ctx.strokeStyle = 'rgba(223, 196, 141, 0.32)';
  ctx.strokeRect(cX, cY, cW, cH);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#EFE0BC';
  ctx.font = '600 28px "Noto Serif TC", serif';
  ctx.fillText(`紫微斗數 · ${ziwei.fiveElementsClass}`, cX + cW / 2, cY + 34);

  ctx.fillStyle = '#D5CDBC';
  ctx.font = '400 18px "Noto Sans TC", sans-serif';
  ctx.fillText(`農曆 ${ziwei.lunarDate}  ·  ${ziwei.chineseDate}`, cX + cW / 2, cY + 86);
  ctx.fillText(
    `命主 ${ziwei.soulStar}  ·  身主 ${ziwei.bodyStar}  ·  身宮 ${bodyPalace ? formatPalaceTitle(bodyPalace.name) : ziwei.bodyBranch}`,
    cX + cW / 2,
    cY + 124
  );

  const sihuaText = ziwei.natalMutagens
    .map((m) => `化${m.mutagen} ${m.starName}(${m.palaceName})`)
    .join('  ·  ');
  ctx.fillStyle = '#DFC48D';
  ctx.font = '500 17px "Noto Sans TC", sans-serif';
  ctx.fillText(sihuaText, cX + cW / 2, cY + 174, cW - 36);

  ctx.fillStyle = '#9D9587';
  ctx.font = '400 15px "Noto Sans TC", sans-serif';
  ctx.fillText(`採行規則：${ziwei.schoolName}`, cX + cW / 2, cY + 230);
  ctx.fillText(`西占宮位：${western.houseSystemLabel}`, cX + cW / 2, cY + 260);

  // 6. Footer Colophon
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8B8579';
  ctx.font = '400 16px "Noto Sans TC", sans-serif';
  ctx.fillText(
    '星籍 Astral Archive · 東西方天文星曆與傳統曆法純本機運算典藏版',
    W / 2,
    H - 76
  );

  // Trigger crisp PNG download via Blob URL (avoids multi-megabyte base64 data URI overhead)
  const filename = `星籍命盤圖卡-${profile.name}.png`;
  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  } else {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }
}
