import * as THREE from 'three';
import { createContactShadowTexture } from './threeUtils';
import type { HeroRig } from './characterModel';
import type { CriminalRigRefs } from './criminalModel';
import type { WeaponCategory } from './types';

export type ElitePackSkinId =
  | 'skin_s10_flame'
  | 'skin_cyber_angel'
  | 'skin_f_captain'
  | 'skin_sv_flame'
  | 'skin_brazil_samurai'
  | 'skin_abu_refai'
  | 'skin_void_eclipse'
  | 'skin_m10_imperial';

export const ELITE_PACK_SKIN_IDS: readonly ElitePackSkinId[] = [
  'skin_s10_flame',
  'skin_cyber_angel',
  'skin_f_captain',
  'skin_sv_flame',
  'skin_brazil_samurai',
  'skin_abu_refai',
  'skin_void_eclipse',
  'skin_m10_imperial',
] as const;

export function isElitePackSkin(id: string): id is ElitePackSkinId {
  return (ELITE_PACK_SKIN_IDS as readonly string[]).includes(id);
}

const texCache = new Map<string, THREE.CanvasTexture>();

function makeTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

function drawFlames(ctx: CanvasRenderingContext2D, w: number, baseY: number, maxH: number, count: number, inner = '#fde047', mid = '#f97316', outer = '#dc2626') {
  for (let i = 0; i < count; i++) {
    const cx = ((i + 0.5) / count) * w;
    const fw = (w / count) * (0.95 + (i % 3) * 0.18);
    const fh = maxH * (0.55 + ((i * 37) % 10) * 0.055);
    const g = ctx.createLinearGradient(cx, baseY - fh, cx, baseY);
    g.addColorStop(0, outer);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, inner);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.55, baseY);
    ctx.quadraticCurveTo(cx - fw * 0.3, baseY - fh * 0.58, cx + (i % 2 === 0 ? -4 : 6), baseY - fh);
    ctx.quadraticCurveTo(cx + fw * 0.32, baseY - fh * 0.55, cx + fw * 0.55, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function getS10TorsoTex() {
  return makeTex('s10_torso', 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#dc2626');
    bg.addColorStop(0.45, '#ef4444');
    bg.addColorStop(0.85, '#f97316');
    bg.addColorStop(1, '#b91c1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Radiating halftone black starburst rays
    ctx.fillStyle = 'rgba(15, 10, 10, 0.72)';
    const cx = w * 0.5;
    const cy = h * 0.52;
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const a1 = a0 + 0.095;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * 320, cy + Math.sin(a0) * 320);
      ctx.lineTo(cx + Math.cos(a1) * 320, cy + Math.sin(a1) * 320);
      ctx.closePath();
      ctx.fill();
    }

    // Bright red-orange center core behind text
    const core = ctx.createRadialGradient(cx, cy * 0.88, 22, cx, cy * 0.88, 175);
    core.addColorStop(0, '#fb923c');
    core.addColorStop(0.55, '#ef4444');
    core.addColorStop(1, 'rgba(220,38,38,0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    // Halftone dot shading
    ctx.fillStyle = 'rgba(20, 10, 10, 0.25)';
    for (let y = 260; y < h; y += 16) {
      for (let x = 20; x < w; x += 16) {
        ctx.beginPath();
        ctx.arc(x, y, Math.min(5.5, ((y - 240) / 260) * 5.2), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bold black "S10" print on front & back
    ctx.fillStyle = '#09090b';
    ctx.font = '900 108px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S10', w * 0.5, h * 0.36);

    // Subtle dark trim bottom edge
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, h - 18, w, 18);
  });
}

function getS10PantsTex() {
  return makeTex('s10_pants', 256, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1f2937');
    bg.addColorStop(0.55, '#111827');
    bg.addColorStop(1, '#09090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // Fiery flame hem at ankles
    drawFlames(ctx, w, h, 145, 7, '#fef08a', '#f97316', '#dc2626');
    // Golden bottom cuff line
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, h - 14, w, 14);
  });
}

function getCyberAngelTorsoTex() {
  return makeTex('cyber_angel_torso', 512, 512, (ctx, w, h) => {
    // Matte black tactical tech jacket over grey inner shirt
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, w, h);

    // Grey inner center shirt strip
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(w * 0.3, h * 0.16, w * 0.4, h * 0.84);

    // Side dark vest panels
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w * 0.33, h);
    ctx.fillRect(w * 0.67, 0, w * 0.33, h);

    // Crisp silver-white horizontal tactical bands
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, h * 0.56, w, 24);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, h * 0.68, w, 12);

    // Glowing diagonal strap + cyan triangle emblem
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(w * 0.15, 0);
    ctx.lineTo(w * 0.78, h * 0.78);
    ctx.stroke();

    // Hot pink accent bar on left side
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(w * 0.74, 0, w * 0.26, h * 0.22);

    // Glowing white-cyan triangle chest crest
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(w * 0.54, h * 0.28);
    ctx.lineTo(w * 0.72, h * 0.52);
    ctx.lineTo(w * 0.36, h * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(w * 0.54, h * 0.35);
    ctx.lineTo(w * 0.64, h * 0.48);
    ctx.lineTo(w * 0.44, h * 0.48);
    ctx.closePath();
    ctx.fill();

    // Red buckle strap detail
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(w * 0.46, h * 0.58, 36, 110);
  });
}

function getCyberAngelPantsTex(isLeftLeg: boolean) {
  return makeTex(isLeftLeg ? 'cyber_angel_pants_l' : 'cyber_angel_pants_r', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f1115';
    ctx.fillRect(0, 0, w, h);

    if (isLeftLeg) {
      // Bold crimson-red side stripe on left leg
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.22);
      ctx.lineTo(w * 0.42, h * 0.48);
      ctx.lineTo(w * 0.24, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    }

    // Iconic white stylized Angel Wing graphic on knee/thigh
    ctx.save();
    ctx.translate(w * (isLeftLeg ? 0.62 : 0.48), h * 0.46);
    ctx.scale(isLeftLeg ? -0.9 : 1.0, 1);
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(-18 + i * 7, -60 + i * 24, 52 - i * 5, 11, -0.35 + i * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Upper belt loop line
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, w, 24);
  });
}

function getFCaptainJacketTex() {
  return makeTex('f_captain_jacket', 512, 512, (ctx, w, h) => {
    // Classic rich denim royal blue jacket
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1d4ed8');
    bg.addColorStop(0.5, '#0369a1');
    bg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical denim seam shading
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 0; x < w; x += 48) {
      ctx.fillRect(x, 0, 12, h);
    }

    // Crisp white inner shirt opening down center front
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(w * 0.36, 0, w * 0.28, h);

    // Tanned chest V at top collar
    ctx.fillStyle = '#d49a74';
    ctx.beginPath();
    ctx.moveTo(w * 0.38, 0);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(w * 0.5, h * 0.22);
    ctx.closePath();
    ctx.fill();

    // Jacket chest pockets & silver buttons
    ctx.fillStyle = '#1e40af';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.fillRect(w * 0.1, h * 0.26, w * 0.2, h * 0.2);
    ctx.strokeRect(w * 0.1, h * 0.26, w * 0.2, h * 0.2);
    ctx.fillRect(w * 0.7, h * 0.26, w * 0.2, h * 0.2);
    ctx.strokeRect(w * 0.7, h * 0.26, w * 0.2, h * 0.2);

    ctx.fillStyle = '#e2e8f0';
    for (const by of [h * 0.34, h * 0.56, h * 0.78]) {
      ctx.beginPath();
      ctx.arc(w * 0.33, by, 7, 0, Math.PI * 2);
      ctx.arc(w * 0.67, by, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getFCapTex() {
  return makeTex('f_cap_emblem', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 132px Georgia, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', w * 0.5, h * 0.54);
  });
}

function getSVHoodieTex() {
  return makeTex('sv_hoodie', 512, 512, (ctx, w, h) => {
    // Pitch matte black hoodie base
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 0, w, h);

    // Rich roaring orange-amber fire across the lower half
    drawFlames(ctx, w, h, 235, 11, '#fef08a', '#f97316', '#9a3412');
    drawFlames(ctx, w, h, 145, 9, '#fffbeb', '#fb923c', '#ea580c');

    // Warm glow halo behind SV shield badge
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 18, w * 0.5, h * 0.42, 145);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.9)');
    glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.35)');
    glow.addColorStop(1, 'rgba(20, 20, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Metallic pentagon shield emblem
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.24);
    ctx.lineTo(w * 0.68, h * 0.36);
    ctx.lineTo(w * 0.62, h * 0.56);
    ctx.lineTo(w * 0.5, h * 0.63);
    ctx.lineTo(w * 0.38, h * 0.56);
    ctx.lineTo(w * 0.32, h * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner gold badge + crisp "SV"
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.29);
    ctx.lineTo(w * 0.63, h * 0.38);
    ctx.lineTo(w * 0.58, h * 0.53);
    ctx.lineTo(w * 0.5, h * 0.58);
    ctx.lineTo(w * 0.42, h * 0.53);
    ctx.lineTo(w * 0.37, h * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#18181b';
    ctx.font = '900 72px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SV', w * 0.5, h * 0.44);
  });
}

function getBrazilTorsoTex() {
  return makeTex('brazil_10_torso', 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.35, '#facc15');
    bg.addColorStop(1, '#eab308');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Green athletic collar trim
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, w, 20);

    // Small crisp "10" on right chest (viewer left)
    ctx.fillStyle = '#14532d';
    ctx.font = '900 72px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('10', w * 0.3, h * 0.32);

    // Subtle fabric fold shadows
    ctx.fillStyle = 'rgba(113, 63, 18, 0.14)';
    ctx.fillRect(w * 0.12, h * 0.55, 16, h * 0.45);
    ctx.fillRect(w * 0.72, h * 0.5, 18, h * 0.5);
  });
}

function getBrazilJeansTex() {
  return makeTex('brazil_jeans', 256, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3f3028');
    bg.addColorStop(0.55, '#29201c');
    bg.addColorStop(1, '#1c1917');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Iconic stitched faded blue denim patches on thighs/knees
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.fillRect(42, 235, 92, 118);
    ctx.strokeRect(42, 235, 92, 118);
    ctx.fillStyle = '#334155';
    ctx.fillRect(138, 125, 72, 68);
  });
}

function getShadowCyanEyesMaskTex() {
  return makeTex('shadow_cyan_eyes', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, w, h);

    // Dramatic glowing electric cyan-blue sharp V visor eyes
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 6, w * 0.5, h * 0.42, 85);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(48, 92);
    ctx.lineTo(128, 122);
    ctx.lineTo(208, 92);
    ctx.lineTo(182, 118);
    ctx.lineTo(128, 138);
    ctx.lineTo(74, 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

function getSamuraiOniMaskTex() {
  return makeTex('brazil_oni_mask', 256, 256, (ctx, w, h) => {
    // Dark teal-black samurai oni mask
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#0f3d3e');
    bg.addColorStop(1, '#111827');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fierce angled pale eyes
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(44, 88);
    ctx.lineTo(106, 114);
    ctx.lineTo(60, 126);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(212, 88);
    ctx.lineTo(150, 114);
    ctx.lineTo(196, 126);
    ctx.closePath();
    ctx.fill();

    // Oni menacing mouth & curved white fangs
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(62, 162, 132, 56, 18);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    // Fangs
    for (const fx of [78, 178]) {
      ctx.beginPath();
      ctx.moveTo(fx - 12, 206);
      ctx.lineTo(fx, 152);
      ctx.lineTo(fx + 12, 206);
      ctx.closePath();
      ctx.fill();
    }
    // Lower teeth
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(96 + i * 17, 174, 12, 22);
    }
  });
}

function getS10GoggleMaskTex() {
  return makeTex('s10_mask', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 0, w, h);
    // Dark tactical round goggle lenses with glossy rims
    for (const ex of [88, 168]) {
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(ex, 108, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.beginPath();
      ctx.ellipse(ex - 9, 98, 9, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getAbuRefaiJacketTex() {
  return makeTex('abu_refai_jacket', 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#18202e');
    bg.addColorStop(0.55, '#111722');
    bg.addColorStop(1, '#090d14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Tailored dark navy Jujutsu-style asymmetrical placket seam down front (u=0.5)
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.44, 0);
    ctx.lineTo(w * 0.44, h);
    ctx.stroke();

    // Crisp subtle fabric highlight along lapel fold
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.455, 0);
    ctx.lineTo(w * 0.455, h);
    ctx.stroke();

    // Metallic gold crest button on upper collar-side chest
    const btnGrad = ctx.createRadialGradient(w * 0.4, h * 0.22, 2, w * 0.4, h * 0.22, 12);
    btnGrad.addColorStop(0, '#fef08a');
    btnGrad.addColorStop(0.55, '#eab308');
    btnGrad.addColorStop(1, '#854d0e');
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.arc(w * 0.4, h * 0.22, 11, 0, Math.PI * 2);
    ctx.fill();

    // Subtle pocket & hem stitch lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.56, h * 0.54, w * 0.12, h * 0.04);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.22)';
    ctx.fillRect(0, h - 6, w, 6);
  });
}

function getAbuRefaiMaskTex() {
  return makeTex('abu_refai_mask', 256, 256, (ctx, w, h) => {
    // Warm anime skin upper face
    ctx.fillStyle = '#d49a74';
    ctx.fillRect(0, 0, w, h);

    // Subtle shadow under hair bangs
    const browGrad = ctx.createLinearGradient(0, 48, 0, 96);
    browGrad.addColorStop(0, 'rgba(120, 68, 42, 0.42)');
    browGrad.addColorStop(1, 'rgba(120, 68, 42, 0)');
    ctx.fillStyle = browGrad;
    ctx.fillRect(0, 48, w, 48);

    // Sharp determined anime eyes (centered around u=0.5 -> x=128)
    for (const dir of [-1, 1]) {
      const ex = w * 0.5 + dir * 24;
      // Eye sclera
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, 108, 12, 6.5, dir * -0.08, 0, Math.PI * 2);
      ctx.fill();
      // Intense dark-crimson / gold iris
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(ex, 108, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(ex, 108, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Upper lash & fierce brow
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ex - dir * 13, 102);
      ctx.lineTo(ex + dir * 13, 105);
      ctx.stroke();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - dir * 13, 93);
      ctx.lineTo(ex + dir * 12, 97);
      ctx.stroke();
    }

    // Matte black tactical lower-face ninja mask covering nose & jaw
    ctx.fillStyle = '#090c12';
    ctx.beginPath();
    ctx.moveTo(0, 124);
    ctx.quadraticCurveTo(w * 0.5, 114, w, 124);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Mask nose-bridge & fabric contour seams
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, 134);
    ctx.quadraticCurveTo(w * 0.5, 152, w * 0.64, 134);
    ctx.stroke();
  });
}

function getVoidEclipseTorsoTex() {
  return makeTex('void_eclipse_torso', 512, 512, (ctx, w, h) => {
    // Open sleek black hoodie jacket base
    const jacketGrad = ctx.createLinearGradient(0, 0, 0, h);
    jacketGrad.addColorStop(0, '#14141b');
    jacketGrad.addColorStop(0.55, '#0b0b10');
    jacketGrad.addColorStop(1, '#060609');
    ctx.fillStyle = jacketGrad;
    ctx.fillRect(0, 0, w, h);

    // White shoulder accent stripes (upper left/right jacket shoulders)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(w * 0.24, 18);
    ctx.lineTo(w * 0.36, 8);
    ctx.lineTo(w * 0.37, 26);
    ctx.lineTo(w * 0.25, 36);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.76, 18);
    ctx.lineTo(w * 0.64, 8);
    ctx.lineTo(w * 0.63, 26);
    ctx.lineTo(w * 0.75, 36);
    ctx.closePath();
    ctx.fill();

    // Small glowing white eclipse crest on wearer's left chest (u ~ 0.63)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.65, h * 0.24, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.58, h * 0.24);
    ctx.lineTo(w * 0.72, h * 0.24);
    ctx.stroke();

    // Open bare muscular tan chest & abs panel down the front (u around 0.5 -> x=256)
    const cx = w * 0.5;
    const openHalf = w * 0.125;
    const skinGrad = ctx.createLinearGradient(cx - openHalf, 0, cx + openHalf, h);
    skinGrad.addColorStop(0, '#e3ad86');
    skinGrad.addColorStop(0.55, '#d1936a');
    skinGrad.addColorStop(1, '#b97850');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.moveTo(cx - openHalf * 1.15, 0);
    ctx.lineTo(cx + openHalf * 1.15, 0);
    ctx.lineTo(cx + openHalf * 0.85, h);
    ctx.lineTo(cx - openHalf * 0.85, h);
    ctx.closePath();
    ctx.fill();

    // Subtle sculpted six-pack abs & pectoral shading
    ctx.strokeStyle = 'rgba(110, 58, 32, 0.42)';
    ctx.lineWidth = 3;
    for (const ay of [0.66, 0.76, 0.86]) {
      ctx.beginPath();
      ctx.moveTo(cx - 28, h * ay);
      ctx.quadraticCurveTo(cx, h * ay + 5, cx + 28, h * ay);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.6);
    ctx.lineTo(cx, h * 0.94);
    ctx.stroke();

    // Bright white-lavender Black Hole Vortex painted into center chest
    const bhY = h * 0.44;
    const auraGlow = ctx.createRadialGradient(cx, bhY, 18, cx, bhY, 76);
    auraGlow.addColorStop(0, '#ffffff');
    auraGlow.addColorStop(0.32, '#e9d5ff');
    auraGlow.addColorStop(0.62, 'rgba(168, 85, 247, 0.65)');
    auraGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = auraGlow;
    ctx.beginPath();
    ctx.arc(cx, bhY, 76, 0, Math.PI * 2);
    ctx.fill();

    // Swirling white energy arcs + chest lightning tendrils
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, bhY, 36 + (i % 2) * 10, a0, a0 + 0.85);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 2.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 24, bhY + 26);
      ctx.lineTo(cx + dir * 14, bhY + 72);
      ctx.lineTo(cx + dir * 34, bhY + 118);
      ctx.stroke();
    }

    // Pure obsidian Black Hole core
    ctx.fillStyle = '#010103';
    ctx.beginPath();
    ctx.arc(cx, bhY, 27, 0, Math.PI * 2);
    ctx.fill();

    // Metallic silver zipper rails lining both sides of the open hoodie
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - openHalf * 1.15, 0);
    ctx.lineTo(cx - openHalf * 0.85, h);
    ctx.moveTo(cx + openHalf * 1.15, 0);
    ctx.lineTo(cx + openHalf * 0.85, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Jacket bottom ribbed hem + silver star studs
    ctx.fillStyle = '#18181f';
    ctx.fillRect(0, h - 22, cx - openHalf * 0.85, 22);
    ctx.fillRect(cx + openHalf * 0.85, h - 22, w - (cx + openHalf * 0.85), 22);
  });
}

function getVoidEclipseSleeveTex() {
  return makeTex('void_eclipse_sleeve', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0b0b10';
    ctx.fillRect(0, 0, w, h);
    // White & violet lightning sleeve graphics
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(20, 48);
    ctx.quadraticCurveTo(96, 95, 160, 72);
    ctx.lineTo(232, 134);
    ctx.stroke();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, 128);
    ctx.quadraticCurveTo(118, 170, 220, 145);
    ctx.stroke();
    // Double white cuff stripes near rolled elbow
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, h - 20, w, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, h - 10, w, 4);
  });
}

function getVoidEclipseForearmTex() {
  return makeTex('void_eclipse_forearm', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d49a74';
    ctx.fillRect(0, 0, w, h);
    // Creeping black void tribal veins rising from the wrist/hand
    ctx.strokeStyle = '#09090d';
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = 26 + i * 40;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bx, h);
      ctx.quadraticCurveTo(bx + (i % 2 === 0 ? -16 : 16), h * 0.62, bx + (i % 2 === 0 ? 10 : -12), h * 0.22);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.65);
      ctx.lineTo(bx + (i % 2 === 0 ? 22 : -22), h * 0.42);
      ctx.stroke();
    }
  });
}

function getVoidEclipsePantsTex(isLeft: boolean) {
  return makeTex(isLeft ? 'void_eclipse_pants_l' : 'void_eclipse_pants_r', 256, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c0c12');
    bg.addColorStop(0.65, '#09090e');
    bg.addColorStop(1, '#060609');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Double diagonal silver cargo pocket zippers on thigh
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.setLineDash([5, 3]);
    for (const zy of [118, 152]) {
      ctx.beginPath();
      ctx.moveTo(isLeft ? 34 : 92, zy);
      ctx.lineTo(isLeft ? 160 : 222, zy + 46);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Sharp white thigh graphic stripe
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(isLeft ? 48 : 208, 72);
    ctx.lineTo(isLeft ? 112 : 144, 108);
    ctx.lineTo(isLeft ? 64 : 192, 195);
    ctx.stroke();

    // Lower shin white flame-wave emblem (matches left/right silhouette)
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(isLeft ? 44 : 122, h - 18);
    ctx.quadraticCurveTo(isLeft ? 105 : 185, h - 110, isLeft ? 165 : 226, h - 148);
    ctx.quadraticCurveTo(isLeft ? 120 : 192, h - 65, isLeft ? 95 : 168, h - 18);
    ctx.closePath();
    ctx.fill();
  });
}

function getVoidEclipseMaskTex() {
  return makeTex('void_eclipse_mask', 256, 256, (ctx, w, h) => {
    // Obsidian-black mask covering entire face with fierce glowing violet-white eyes (center u=0.5 -> x=128)
    ctx.fillStyle = '#07070b';
    ctx.fillRect(0, 0, w, h);

    // Subtle dark armor contour around lower jaw mask
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, 134);
    ctx.quadraticCurveTo(w * 0.5, 152, w * 0.66, 134);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      const ex = w * 0.5 + dir * 24;
      const glow = ctx.createRadialGradient(ex, 106, 2, ex, 106, 24);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.4, '#e9d5ff');
      glow.addColorStop(0.75, 'rgba(168, 85, 247, 0.72)');
      glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, 106, 24, 0, Math.PI * 2);
      ctx.fill();

      // Sharp fierce glowing slit eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ex - dir * 13, 102);
      ctx.quadraticCurveTo(ex, 105, ex + dir * 13, 110);
      ctx.quadraticCurveTo(ex, 114, ex - dir * 13, 102);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function getM10CoatTex() {
  return makeTex('m10_imperial_coat', 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a0b12');
    bg.addColorStop(0.55, '#11131f');
    bg.addColorStop(1, '#07080d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Royal crimson-obsidian inner chest V-vest
    ctx.fillStyle = '#240b14';
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 58, 0);
    ctx.lineTo(w * 0.5 + 58, 0);
    ctx.lineTo(w * 0.5 + 24, h * 0.58);
    ctx.lineTo(w * 0.5 - 24, h * 0.58);
    ctx.closePath();
    ctx.fill();

    // 24K Gold embroidered jacket lapels & borders
    const goldGrad = ctx.createLinearGradient(0, 0, w, h);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.45, '#f59e0b');
    goldGrad.addColorStop(1, '#b45309');
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 64, 0);
    ctx.lineTo(w * 0.5 - 28, h * 0.62);
    ctx.lineTo(w * 0.5 - 32, h);
    ctx.moveTo(w * 0.5 + 64, 0);
    ctx.lineTo(w * 0.5 + 28, h * 0.62);
    ctx.lineTo(w * 0.5 + 32, h);
    ctx.stroke();

    // Ornate royal gold filigree chest & back ribs
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 4;
    for (const ry of [125, 195, 265]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 125, ry - 18);
      ctx.quadraticCurveTo(w * 0.5 - 78, ry, w * 0.5 - 46, ry + 12);
      ctx.moveTo(w * 0.5 + 125, ry - 18);
      ctx.quadraticCurveTo(w * 0.5 + 78, ry, w * 0.5 + 46, ry + 12);
      ctx.stroke();
    }

    // Glowing "M10" royal crest on front (x=256) and back (x=0 / x=512)
    ctx.fillStyle = '#fde047';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M10', w * 0.5, 165);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 72px sans-serif';
    ctx.fillText('M10', 0, 210);
    ctx.fillText('M10', w, 210);

    // Royal 24K gold belt at waist
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, h - 78, w, 24);
    ctx.fillStyle = '#090a10';
    ctx.fillRect(w * 0.5 - 32, h - 84, 64, 36);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.5 - 30, h - 82, 60, 32);
  });
}

function getM10SleeveTex() {
  return makeTex('m10_imperial_sleeve', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0a0b12';
    ctx.fillRect(0, 0, w, h);
    // Gold & diamond stripes down sleeve
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(w * 0.5 - 12, 0, 24, h);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(w * 0.5 - 4, 0, 8, h);
    // Heavy royal gold cuff trim
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, h - 38, w, 26);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 29, w, 8);
  });
}

function getM10PantsTex(isLeft: boolean) {
  return makeTex(isLeft ? 'm10_imperial_pants_l' : 'm10_imperial_pants_r', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#08090f';
    ctx.fillRect(0, 0, w, h);
    // Outer royal gold side stripe
    const gx = isLeft ? 28 : w - 52;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(gx, 0, 22, h);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(gx + 7, 0, 8, h);
    // Royal knee plate accent
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.strokeRect(w * 0.25, h * 0.44, w * 0.5, 48);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44 + 24, 9, 0, Math.PI * 2);
    ctx.fill();
  });
}

function getM10MaskTex() {
  return makeTex('m10_imperial_mask', 256, 256, (ctx, w, h) => {
    // Tan upper skin + obsidian-gold imperial half mask + radiant golden eyes
    ctx.fillStyle = '#d49a74';
    ctx.fillRect(0, 0, w, h);

    // Sleek obsidian-black half-mask over nose & jaw
    ctx.fillStyle = '#090a10';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(w, 118);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 24K gold trim edge along upper mask contour
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, 120);
    ctx.quadraticCurveTo(w * 0.5, 108, w * 0.78, 120);
    ctx.stroke();

    // Fierce glowing 24K golden eyes
    for (const dir of [-1, 1]) {
      const ex = w * 0.5 + dir * 24;
      const glow = ctx.createRadialGradient(ex, 100, 2, ex, 100, 22);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.45, '#fde047');
      glow.addColorStop(0.8, 'rgba(245, 158, 11, 0.75)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, 100, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(ex - dir * 13, 96);
      ctx.quadraticCurveTo(ex, 99, ex + dir * 13, 104);
      ctx.quadraticCurveTo(ex, 108, ex - dir * 13, 96);
      ctx.closePath();
      ctx.fill();
    }
  });
}

function addSpikes(
  parent: THREE.Object3D,
  count: number,
  color: string,
  radius: number,
  height: number,
  spreadX: number,
  yBase: number,
  zBase: number,
  tiltSpread = 0.55,
) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12 });
  const geo = new THREE.ConeGeometry(radius, height, 6);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const spike = new THREE.Mesh(geo, mat);
    spike.position.set(t * spreadX, yBase + (1 - Math.abs(t)) * 0.04, zBase + (i % 2 === 0 ? 0.02 : -0.04));
    spike.rotation.z = -t * tiltSpread;
    spike.rotation.x = -0.18 + (i % 2) * 0.25;
    parent.add(spike);
  }
}

export function buildElitePackHeroRig(skinId: ElitePackSkinId): HeroRig {
  const hitMaterials: THREE.MeshStandardMaterial[] = [];
  const group = new THREE.Group();

  const auraColors: Record<ElitePackSkinId, string> = {
    skin_s10_flame: '#f97316',
    skin_cyber_angel: '#ec4899',
    skin_f_captain: '#38bdf8',
    skin_sv_flame: '#f59e0b',
    skin_brazil_samurai: '#facc15',
    skin_abu_refai: '#facc15',
    skin_void_eclipse: '#a855f7',
    skin_m10_imperial: '#fbbf24',
  };

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  const isRoyalAura =
    skinId === 'skin_abu_refai' || skinId === 'skin_void_eclipse' || skinId === 'skin_m10_imperial';
  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColors[skinId],
    transparent: true,
    opacity: isRoyalAura ? 0.56 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, isRoyalAura ? 0.7 : 0.58, 36),
    auraMat,
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.02;
  group.add(auraRing);
  if (isRoyalAura) {
    const innerFlameRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.43, 32),
      new THREE.MeshBasicMaterial({
        color:
          skinId === 'skin_void_eclipse'
            ? '#f8fafc'
            : skinId === 'skin_m10_imperial'
              ? '#38bdf8'
              : '#ef4444',
        transparent: true,
        opacity: 0.54,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    innerFlameRing.rotation.x = -Math.PI / 2;
    innerFlameRing.position.y = 0.024;
    group.add(innerFlameRing);
  }

  const body = new THREE.Group();
  body.position.y = 1.02;
  group.add(body);

  const head = new THREE.Group();
  head.position.y = 0.88;
  body.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.32, 0.68, 0);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.32, 0.68, 0);
  body.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.125, -0.02, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.125, -0.02, 0);
  body.add(rightLeg);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.04, -0.58, 0.24);
  rightArm.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.06, 0.06, 0.88);
  weaponMount.add(muzzlePoint);

  const backblingMount = new THREE.Group();
  backblingMount.position.set(0, 0.48, -0.22);
  body.add(backblingMount);

  const holsterStrap = new THREE.Group();
  body.add(holsterStrap);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#d49a74', roughness: 0.62, metalness: 0.02 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.58, metalness: 0.14 });
  const blueSoleMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.48, metalness: 0.18 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4, metalness: 0.1 });
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 12), skinMat);
  neckMesh.position.set(0, 0.78, 0);
  body.add(neckMesh);

  // Per-skin Torso, Arms, Legs, Shoes & Head
  let torsoMat: THREE.MeshStandardMaterial;
  let leftSleeveMat: THREE.MeshStandardMaterial;
  let rightSleeveMat: THREE.MeshStandardMaterial;
  let leftPantsMat: THREE.MeshStandardMaterial;
  let rightPantsMat: THREE.MeshStandardMaterial;
  let shoeUpperMat: THREE.MeshStandardMaterial = darkMat;
  let shoeSoleMat: THREE.MeshStandardMaterial = blueSoleMat;
  let isShorts = false;
  let isTank = false;

  if (skinId === 'skin_s10_flame') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getS10TorsoTex(), roughness: 0.62, metalness: 0.08 });
    leftSleeveMat = skinMat;
    rightSleeveMat = skinMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ map: getS10PantsTex(), roughness: 0.72, metalness: 0.06 });
    rightPantsMat = leftPantsMat;
    isTank = true;
  } else if (skinId === 'skin_cyber_angel') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getCyberAngelTorsoTex(), roughness: 0.45, metalness: 0.22 });
    rightSleeveMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.58, metalness: 0.16 });
    leftSleeveMat = new THREE.MeshStandardMaterial({
      color: '#ec4899',
      emissive: '#be185d',
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.32,
    });
    leftPantsMat = new THREE.MeshStandardMaterial({ map: getCyberAngelPantsTex(true), roughness: 0.64, metalness: 0.12 });
    rightPantsMat = new THREE.MeshStandardMaterial({ map: getCyberAngelPantsTex(false), roughness: 0.64, metalness: 0.12 });
    shoeUpperMat = whiteMat;
    shoeSoleMat = darkMat;
  } else if (skinId === 'skin_f_captain') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getFCaptainJacketTex(), roughness: 0.68, metalness: 0.08 });
    leftSleeveMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.66, metalness: 0.08 });
    rightSleeveMat = leftSleeveMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.78, metalness: 0.04 });
    rightPantsMat = leftPantsMat;
    isShorts = true;
  } else if (skinId === 'skin_sv_flame') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getSVHoodieTex(), roughness: 0.68, metalness: 0.08 });
    leftSleeveMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.7, metalness: 0.06 });
    rightSleeveMat = leftSleeveMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.72, metalness: 0.06 });
    rightPantsMat = leftPantsMat;
  } else if (skinId === 'skin_abu_refai') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getAbuRefaiJacketTex(), roughness: 0.56, metalness: 0.12 });
    leftSleeveMat = new THREE.MeshStandardMaterial({ color: '#131a26', roughness: 0.58, metalness: 0.12 });
    rightSleeveMat = leftSleeveMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ color: '#0c1018', roughness: 0.72, metalness: 0.06 });
    rightPantsMat = leftPantsMat;
    shoeUpperMat = whiteMat;
    shoeSoleMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.08 });
    isShorts = true;
  } else if (skinId === 'skin_void_eclipse') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getVoidEclipseTorsoTex(), roughness: 0.46, metalness: 0.16 });
    leftSleeveMat = new THREE.MeshStandardMaterial({ map: getVoidEclipseSleeveTex(), roughness: 0.5, metalness: 0.14 });
    rightSleeveMat = leftSleeveMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ map: getVoidEclipsePantsTex(true), roughness: 0.62, metalness: 0.1 });
    rightPantsMat = new THREE.MeshStandardMaterial({ map: getVoidEclipsePantsTex(false), roughness: 0.62, metalness: 0.1 });
  } else if (skinId === 'skin_m10_imperial') {
    torsoMat = new THREE.MeshStandardMaterial({ map: getM10CoatTex(), roughness: 0.34, metalness: 0.36 });
    leftSleeveMat = new THREE.MeshStandardMaterial({ map: getM10SleeveTex(), roughness: 0.36, metalness: 0.34 });
    rightSleeveMat = leftSleeveMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ map: getM10PantsTex(true), roughness: 0.48, metalness: 0.22 });
    rightPantsMat = new THREE.MeshStandardMaterial({ map: getM10PantsTex(false), roughness: 0.48, metalness: 0.22 });
    shoeUpperMat = new THREE.MeshStandardMaterial({ color: '#090a10', roughness: 0.28, metalness: 0.55 });
    shoeSoleMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#d97706', emissiveIntensity: 0.32, roughness: 0.22, metalness: 0.88 });
  } else {
    // skin_brazil_samurai
    torsoMat = new THREE.MeshStandardMaterial({ map: getBrazilTorsoTex(), roughness: 0.62, metalness: 0.05 });
    leftSleeveMat = skinMat;
    rightSleeveMat = skinMat;
    leftPantsMat = new THREE.MeshStandardMaterial({ map: getBrazilJeansTex(), roughness: 0.74, metalness: 0.06 });
    rightPantsMat = leftPantsMat;
    isTank = true;
  }

  hitMaterials.push(torsoMat, leftPantsMat);

  // Sculpted athletic Torso (CylinderGeometry u=0.5 sits at -Z, rotate PI to face +Z)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.205, 0.56, 16), torsoMat);
  chest.position.set(0, 0.44, 0);
  chest.scale.set(1.08, 1, 0.68);
  chest.rotation.y = Math.PI;
  chest.castShadow = true;
  body.add(chest);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.195, 0.22, 16), skinId === 'skin_s10_flame' || skinId === 'skin_brazil_samurai' ? leftPantsMat : darkMat);
  pelvis.position.set(0, 0.08, 0);
  pelvis.scale.set(1.06, 1, 0.68);
  body.add(pelvis);

  // Jacket collar / hoodie collar / straps
  if (skinId === 'skin_cyber_angel') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 14), darkMat);
    collar.position.set(0, 0.73, -0.02);
    collar.scale.set(1.05, 1, 0.8);
    body.add(collar);
    const cyanTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, 0.06),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.9 }),
    );
    cyanTrim.position.set(-0.08, 0.74, 0.14);
    cyanTrim.rotation.z = -0.35;
    body.add(cyanTrim);
    // Dangling waist straps
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.02), darkMat);
      strap.position.set(s * 0.16, -0.02, 0.14);
      strap.rotation.z = s * 0.08;
      holsterStrap.add(strap);
    }
  } else if (skinId === 'skin_sv_flame') {
    const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.048, 10, 18), darkMat);
    hoodCollar.rotation.x = Math.PI / 2 - 0.15;
    hoodCollar.position.set(0, 0.71, -0.02);
    body.add(hoodCollar);
    for (const s of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.26, 0.02), new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.6 }));
      cord.position.set(s * 0.15, -0.02, 0.14);
      holsterStrap.add(cord);
    }
  } else if (skinId === 'skin_abu_refai') {
    // High Jujutsu-style standing collar + 3D gold collar button
    const highCollarMat = new THREE.MeshStandardMaterial({ color: '#131a26', roughness: 0.56, metalness: 0.14 });
    const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.215, 0.18, 16), highCollarMat);
    highCollar.position.set(0, 0.75, 0);
    highCollar.scale.set(1.04, 1, 0.82);
    body.add(highCollar);
    const goldBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.85 }),
    );
    goldBtn.rotation.x = Math.PI / 2;
    goldBtn.position.set(0.078, 0.65, 0.162);
    body.add(goldBtn);
  } else if (skinId === 'skin_void_eclipse') {
    // Open hoodie collar + silver chain necklace with 4-point star pendant + 3D chest Black Hole vortex
    const hoodFold = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.044, 10, 18, Math.PI * 1.45), darkMat);
    hoodFold.rotation.x = Math.PI / 2 - 0.12;
    hoodFold.rotation.z = Math.PI * 0.78;
    hoodFold.position.set(0, 0.72, -0.02);
    body.add(hoodFold);

    const silverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 });
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0085, 8, 20, Math.PI * 1.15), silverMat);
    chain.rotation.x = Math.PI / 2 - 0.28;
    chain.rotation.z = -Math.PI * 0.08;
    chain.position.set(0, 0.71, 0.05);
    body.add(chain);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), silverMat);
    pendant.scale.set(0.85, 1.35, 0.4);
    pendant.position.set(0, 0.65, 0.156);
    body.add(pendant);

    // 3D Void Black Hole orb + glowing accretion halo protruding slightly on chest
    const blackHoleCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.066, 16, 14),
      new THREE.MeshBasicMaterial({ color: '#010103' }),
    );
    blackHoleCore.scale.set(1, 1, 0.35);
    blackHoleCore.position.set(0, 0.48, 0.168);
    body.add(blackHoleCore);

    const accretionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.068, 0.108, 28),
      new THREE.MeshBasicMaterial({
        color: '#e9d5ff',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    accretionRing.position.set(0, 0.48, 0.172);
    body.add(accretionRing);

    // Twin silver star belt studs at waist
    for (const bx of [-0.028, 0.028]) {
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), silverMat);
      stud.position.set(bx, 0.145, 0.152);
      body.add(stud);
    }
  } else if (skinId === 'skin_m10_imperial') {
    // High imperial standing collar + 24K gold Cuban chain + cyan-diamond medallion + armored shoulder epaulettes & twin royal cape tails
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#b45309',
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.92,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.4,
    });
    const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.17, 16), darkMat);
    highCollar.position.set(0, 0.74, -0.01);
    highCollar.scale.set(1.06, 1, 0.84);
    body.add(highCollar);
    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 8, 22), goldMat);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.set(0, 0.82, -0.01);
    body.add(collarRim);

    const goldChain = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 8, 22, Math.PI * 1.15), goldMat);
    goldChain.rotation.x = Math.PI / 2 - 0.28;
    goldChain.rotation.z = -Math.PI * 0.08;
    goldChain.position.set(0, 0.7, 0.055);
    body.add(goldChain);
    const medal = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), gemMat);
    medal.scale.set(0.95, 1.35, 0.48);
    medal.position.set(0, 0.63, 0.165);
    body.add(medal);

    // Royal 24K shoulder epaulettes
    for (const sx of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.048, 0.22), goldMat);
      ep.position.set(sx * 0.285, 0.735, 0);
      ep.rotation.z = sx * -0.18;
      body.add(ep);
      const epGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), gemMat);
      epGem.position.set(sx * 0.3, 0.765, 0.03);
      body.add(epGem);
    }

    // Twin royal obsidian-gold long coat tails
    for (const sx of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.032), darkMat);
      tail.position.set(sx * 0.11, -0.16, -0.155);
      tail.rotation.x = 0.18;
      tail.rotation.z = sx * 0.08;
      holsterStrap.add(tail);
      const tailTrim = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.04, 0.036), goldMat);
      tailTrim.position.set(sx * 0.11, -0.43, -0.2);
      tailTrim.rotation.x = 0.18;
      tailTrim.rotation.z = sx * 0.08;
      holsterStrap.add(tailTrim);
    }
  } else if (skinId === 'skin_brazil_samurai') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.055, 0.29), new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.55 }));
    belt.position.set(0, 0.14, 0);
    body.add(belt);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.065), new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.5 }));
    pouch.position.set(-0.08, 0.12, 0.16);
    pouch.rotation.z = -0.25;
    holsterStrap.add(pouch);
  }

  // Arms
  for (const [arm, side, sleeveMat] of [
    [leftArm, -1, leftSleeveMat],
    [rightArm, 1, rightSleeveMat],
  ] as const) {
    // Short jersey sleeve for Brazil 10
    if (skinId === 'skin_brazil_samurai') {
      const teeSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.22, 12), torsoMat);
      teeSleeve.position.set(0, -0.05, 0);
      arm.add(teeSleeve);
    }
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.31, 12), sleeveMat);
    upper.position.set(0, -0.14, 0);
    upper.castShadow = true;
    arm.add(upper);

    // Double white arm stripes for Blue Captain jacket
    if (skinId === 'skin_f_captain') {
      for (const sy of [-0.08, -0.15]) {
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.036, 12), whiteMat);
        stripe.position.set(0, sy, 0);
        arm.add(stripe);
      }
    }

    // Black cyber armored bands on Cyber Angel left pink sleeve
    if (skinId === 'skin_cyber_angel' && side === -1) {
      for (const sy of [-0.08, -0.18, -0.27]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.084, 0.032, 12), darkMat);
        band.position.set(0, sy, 0);
        arm.add(band);
      }
    }

    const isVoidVeins = skinId === 'skin_void_eclipse';
    const forearmMat = isVoidVeins
      ? new THREE.MeshStandardMaterial({ map: getVoidEclipseForearmTex(), roughness: 0.58, metalness: 0.04 })
      : isTank
        ? skinMat
        : sleeveMat;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.28, 12), forearmMat);
    forearm.position.set(0, -0.41, 0.02);
    arm.add(forearm);

    if (isVoidVeins) {
      // Rolled black hoodie cuff just below elbow
      const rolledCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.076, 0.085, 12), darkMat);
      rolledCuff.position.set(0, -0.29, 0.008);
      arm.add(rolledCuff);
    }

    const gloveMat =
      skinId === 'skin_cyber_angel' || skinId === 'skin_m10_imperial' ? darkMat : skinMat;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), gloveMat);
    hand.position.set(0, -0.57, 0.035);
    arm.add(hand);
  }

  // Legs + Shoes / Sandals
  for (const [leg, side, pMat] of [
    [leftLeg, -1, leftPantsMat],
    [rightLeg, 1, rightPantsMat],
  ] as const) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.44, 14), pMat);
    thigh.position.set(0, -0.22, 0);
    thigh.rotation.y = Math.PI;
    thigh.castShadow = true;
    leg.add(thigh);

    if (isShorts) {
      // Cargo pocket on shorts
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.17, 0.13), pMat);
      pocket.position.set(side * 0.11, -0.24, 0);
      leg.add(pocket);
    }

    if (skinId === 'skin_abu_refai') {
      // Bare knee + tall white crew socks with twin black stripes + crisp white sneakers
      const bareKnee = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.17, 14), skinMat);
      bareKnee.position.set(0, -0.51, -0.005);
      leg.add(bareKnee);

      const whiteSock = new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.069, 0.24, 14), whiteMat);
      whiteSock.position.set(0, -0.71, -0.003);
      leg.add(whiteSock);

      for (const sy of [-0.625, -0.665]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.082, 0.018, 14), darkMat);
        ring.position.set(0, sy, -0.003);
        leg.add(ring);
      }

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.092, 0.275), shoeUpperMat);
      shoe.position.set(0, -0.9, 0.055);
      leg.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.036, 0.292), shoeSoleMat);
      sole.position.set(0, -0.954, 0.058);
      leg.add(sole);
    } else {
      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.094, 0.068, 0.38, 14),
        isShorts ? skinMat : pMat,
      );
      calf.position.set(0, -0.61, -0.005);
      calf.rotation.y = Math.PI;
      leg.add(calf);

      if (skinId === 'skin_void_eclipse') {
        // Open-toe black shinobi tactical ankle sandals with exposed tan toes
        const ankleWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.17, 14), darkMat);
        ankleWrap.position.set(0, -0.80, 0);
        leg.add(ankleWrap);

        const openFoot = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.075, 0.26), skinMat);
        openFoot.position.set(0, -0.902, 0.055);
        leg.add(openFoot);

        const sandalUpper = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.078, 0.17), darkMat);
        sandalUpper.position.set(0, -0.896, 0.022);
        leg.add(sandalUpper);

        const sandalSole = new THREE.Mesh(
          new THREE.BoxGeometry(0.136, 0.032, 0.285),
          new THREE.MeshStandardMaterial({ color: '#09090d', roughness: 0.72 }),
        );
        sandalSole.position.set(0, -0.954, 0.058);
        leg.add(sandalSole);
      } else if (skinId === 'skin_f_captain') {
        // Casual bare foot + blue/black flip-flop sandal
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.068, 0.245), skinMat);
        foot.position.set(0, -0.895, 0.048);
        leg.add(foot);
        const sandalSole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.028, 0.265), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 }));
        sandalSole.position.set(0, -0.945, 0.052);
        leg.add(sandalSole);
        const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.11), darkMat);
        strapL.position.set(-0.026, -0.87, 0.075);
        strapL.rotation.y = 0.38;
        leg.add(strapL);
        const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.11), darkMat);
        strapR.position.set(0.026, -0.87, 0.075);
        strapR.rotation.y = -0.38;
        leg.add(strapR);
      } else {
        const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.07, 0.16, 14), shoeUpperMat);
        bootShaft.position.set(0, -0.81, 0);
        leg.add(bootShaft);

        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.095, 0.275), shoeUpperMat);
        shoe.position.set(0, -0.9, 0.055);
        leg.add(shoe);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.036, 0.292), shoeSoleMat);
        sole.position.set(0, -0.954, 0.058);
        leg.add(sole);

        if (skinId === 'skin_cyber_angel' && side === -1) {
          const neonAccent = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, 0.06, 0.04),
            new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 0.7 }),
          );
          neonAccent.position.set(0, -0.84, 0.1);
          leg.add(neonAccent);
        }
      }
    }
  }

  // HEAD: Face / Mask / Hair / Cap / Beard
  const baseHeadGeo = new THREE.SphereGeometry(0.195, 22, 20);
  if (skinId === 'skin_s10_flame') {
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({ map: getS10GoggleMaskTex(), roughness: 0.35, metalness: 0.2 }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.98);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      darkMat,
    );
    beanie.position.set(0, 0.02, -0.01);
    head.add(beanie);
  } else if (skinId === 'skin_cyber_angel') {
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({
        map: getShadowCyanEyesMaskTex(),
        emissive: '#0ea5e9',
        emissiveMap: getShadowCyanEyesMaskTex(),
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.96);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    // Silver-white layered bangs + tall reddish-orange spiky plume crest
    addSpikes(head, 5, '#e2e8f0', 0.055, 0.18, 0.26, 0.17, 0.06, 0.65);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.068, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: '#c2410c', emissive: '#ea580c', emissiveIntensity: 0.3, roughness: 0.4 }),
    );
    plume.position.set(0, 0.34, -0.02);
    plume.rotation.x = -0.18;
    head.add(plume);
  } else if (skinId === 'skin_f_captain') {
    const faceSphere = new THREE.Mesh(baseHeadGeo, skinMat);
    faceSphere.scale.set(0.95, 1.04, 0.96);
    head.add(faceSphere);

    // Baseball cap + front gold "F" patch + brim
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.206, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
      darkMat,
    );
    capCrown.position.set(0, 0.04, 0);
    head.add(capCrown);

    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.18), darkMat);
    brim.position.set(0, 0.08, 0.2);
    brim.rotation.x = 0.1;
    head.add(brim);

    const capFront = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.11),
      new THREE.MeshStandardMaterial({ map: getFCapTex(), roughness: 0.4 }),
    );
    capFront.position.set(0, 0.16, 0.188);
    head.add(capFront);

    // Round dark sunglasses
    const glassMat = new THREE.MeshStandardMaterial({ color: '#05060a', roughness: 0.08, metalness: 0.85 });
    for (const gx of [-0.068, 0.068]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 16), glassMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0.02, 0.182);
      head.add(lens);
    }

    // Thick spiky silver-white veteran beard pointing downward
    const beardMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 });
    const beardCore = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), beardMat);
    beardCore.scale.set(1.06, 0.92, 0.85);
    beardCore.position.set(0, -0.1, 0.095);
    head.add(beardCore);
    const beardGroup = new THREE.Group();
    beardGroup.position.set(0, -0.18, 0.12);
    const bGeo = new THREE.ConeGeometry(0.044, 0.15, 6);
    for (let i = 0; i < 5; i++) {
      const t = i / 4 - 0.5;
      const tip = new THREE.Mesh(bGeo, beardMat);
      tip.position.set(t * 0.19, (Math.abs(t) - 0.5) * 0.03, (i === 2 ? 0.03 : 0));
      tip.rotation.x = Math.PI - 0.15;
      tip.rotation.z = t * 0.38;
      beardGroup.add(tip);
    }
    head.add(beardGroup);
  } else if (skinId === 'skin_sv_flame') {
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({
        map: getShadowCyanEyesMaskTex(),
        emissive: '#0ea5e9',
        emissiveMap: getShadowCyanEyesMaskTex(),
        emissiveIntensity: 0.9,
        roughness: 0.22,
        metalness: 0.3,
      }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.96);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    // Vibrant golden-blonde spiky hair
    const blondeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.46 }),
    );
    blondeCap.position.set(0, 0.03, -0.01);
    head.add(blondeCap);
    addSpikes(head, 7, '#facc15', 0.056, 0.22, 0.34, 0.19, 0.02, 0.72);
  } else if (skinId === 'skin_abu_refai') {
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({ map: getAbuRefaiMaskTex(), roughness: 0.45, metalness: 0.08 }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.96);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    // Silver-white anime hair crown + swept layered bangs + top/side spiky tufts
    const silverHairMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.42, metalness: 0.08 });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.207, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      silverHairMat,
    );
    hairCap.position.set(0, 0.03, -0.02);
    head.add(hairCap);

    // Top spiky anime tufts
    addSpikes(head, 7, '#f8fafc', 0.056, 0.21, 0.3, 0.2, -0.01, 0.65);
    // Swept white forehead bangs hanging slightly over upper brow
    const bangGeo = new THREE.ConeGeometry(0.042, 0.17, 6);
    for (let i = 0; i < 5; i++) {
      const t = i / 4 - 0.5;
      const bang = new THREE.Mesh(bangGeo, silverHairMat);
      bang.position.set(t * 0.22, 0.085 - Math.abs(t) * 0.02, 0.185);
      bang.rotation.x = Math.PI - 0.28;
      bang.rotation.z = t * 0.48;
      head.add(bang);
    }
    // Side/back hair tufts framing ears & neck
    addSpikes(head, 5, '#e2e8f0', 0.052, 0.17, 0.28, 0.06, -0.14, 0.55);
  } else if (skinId === 'skin_void_eclipse') {
    const maskTex = getVoidEclipseMaskTex();
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({
        map: maskTex,
        emissive: '#c084fc',
        emissiveMap: maskTex,
        emissiveIntensity: 1.05,
        roughness: 0.26,
        metalness: 0.22,
      }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.96);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    // Spiky silver-white anime hair + swept forehead bangs
    const silverHairMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.42, metalness: 0.08 });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.207, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      silverHairMat,
    );
    hairCap.position.set(0, 0.03, -0.02);
    head.add(hairCap);
    addSpikes(head, 7, '#f8fafc', 0.052, 0.2, 0.28, 0.18, -0.01, 0.62);

    const bangGeo = new THREE.ConeGeometry(0.04, 0.16, 6);
    for (let i = 0; i < 5; i++) {
      const t = i / 4 - 0.5;
      const bang = new THREE.Mesh(bangGeo, silverHairMat);
      bang.position.set(t * 0.21, 0.08 - Math.abs(t) * 0.02, 0.185);
      bang.rotation.x = Math.PI - 0.26;
      bang.rotation.z = t * 0.45;
      head.add(bang);
    }

    // Obsidian charcoal spiked crown seated on top of white hair
    const crownMat = new THREE.MeshStandardMaterial({ color: '#1e2028', roughness: 0.34, metalness: 0.68 });
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.155, 0.052, 16, 1, true), crownMat);
    crownBand.material.side = THREE.DoubleSide;
    crownBand.position.set(0, 0.215, 0.01);
    crownBand.rotation.x = -0.1;
    head.add(crownBand);

    const crownSpikeGeo = new THREE.ConeGeometry(0.028, 0.105, 5);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const isCenter = i === 0 || i === 1 || i === 6;
      const sp = new THREE.Mesh(crownSpikeGeo, crownMat);
      sp.position.set(Math.sin(ang) * 0.142, 0.265 + (isCenter ? 0.015 : 0), Math.cos(ang) * 0.142 + 0.01);
      sp.scale.set(1, isCenter ? 1.25 : 0.95, 1);
      head.add(sp);
    }
  } else if (skinId === 'skin_m10_imperial') {
    const m10MaskTex = getM10MaskTex();
    const faceSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({
        map: m10MaskTex,
        emissive: '#fbbf24',
        emissiveMap: m10MaskTex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.24,
      }),
    );
    faceSphere.scale.set(0.95, 1.04, 0.96);
    faceSphere.rotation.y = -Math.PI / 2;
    head.add(faceSphere);

    // Royal platinum-white hair with golden-lit swept bangs + 24K Imperial Gold 7-Spike Crown & cyan-diamond jewel
    const platinumHairMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.36, metalness: 0.14 });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.207, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      platinumHairMat,
    );
    hairCap.position.set(0, 0.03, -0.02);
    head.add(hairCap);
    addSpikes(head, 7, '#f8fafc', 0.054, 0.21, 0.29, 0.18, -0.01, 0.64);

    const bangGeo = new THREE.ConeGeometry(0.04, 0.16, 6);
    for (let i = 0; i < 5; i++) {
      const t = i / 4 - 0.5;
      const bang = new THREE.Mesh(bangGeo, platinumHairMat);
      bang.position.set(t * 0.21, 0.08 - Math.abs(t) * 0.02, 0.185);
      bang.rotation.x = Math.PI - 0.26;
      bang.rotation.z = t * 0.45;
      head.add(bang);
    }

    const goldCrownMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.94,
    });
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.158, 0.055, 18, 1, true), goldCrownMat);
    crownBand.material.side = THREE.DoubleSide;
    crownBand.position.set(0, 0.22, 0.01);
    crownBand.rotation.x = -0.08;
    head.add(crownBand);

    const crownSpikeGeo = new THREE.ConeGeometry(0.028, 0.115, 5);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const isCenter = i === 0 || i === 1 || i === 6;
      const sp = new THREE.Mesh(crownSpikeGeo, goldCrownMat);
      sp.position.set(Math.sin(ang) * 0.145, 0.275 + (isCenter ? 0.022 : 0), Math.cos(ang) * 0.145 + 0.01);
      sp.scale.set(1, isCenter ? 1.32 : 0.95, 1);
      head.add(sp);
    }

    const crownJewel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.028, 0),
      new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        emissive: '#38bdf8',
        emissiveIntensity: 1.15,
        roughness: 0.1,
        metalness: 0.4,
      }),
    );
    crownJewel.position.set(0, 0.24, 0.165);
    head.add(crownJewel);
  } else {
    // skin_brazil_samurai: Oni mask + long flowing silver-white hair + topknot
    const oniSphere = new THREE.Mesh(
      baseHeadGeo,
      new THREE.MeshStandardMaterial({ map: getSamuraiOniMaskTex(), roughness: 0.35, metalness: 0.24 }),
    );
    oniSphere.scale.set(0.96, 1.05, 0.98);
    oniSphere.rotation.y = -Math.PI / 2;
    head.add(oniSphere);

    const silverHairMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.52 });
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.206, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      silverHairMat,
    );
    hairTop.position.set(0, 0.03, -0.02);
    head.add(hairTop);

    // High samurai ponytail crest
    addSpikes(head, 3, '#f8fafc', 0.052, 0.22, 0.14, 0.24, -0.04, 0.45);
    // Long flowing hair strands down back & shoulders
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.1), silverHairMat);
    backHair.position.set(0, -0.14, -0.16);
    backHair.rotation.x = 0.16;
    head.add(backHair);
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), silverHairMat);
      sideLock.position.set(s * 0.175, -0.1, 0.02);
      sideLock.rotation.z = s * 0.14;
      head.add(sideLock);
    }
  }

  // Glider
  const gliderMesh = new THREE.Group();
  gliderMesh.position.set(0, 1.38, -0.08);
  gliderMesh.visible = false;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.25, 8), darkMat);
  bar.rotation.z = Math.PI / 2;
  gliderMesh.add(bar);
  const gliderWings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const wg = new THREE.Group();
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.045, 0.56),
      new THREE.MeshStandardMaterial({
        color: auraColors[skinId],
        emissive: auraColors[skinId],
        emissiveIntensity: 0.35,
        roughness: 0.38,
        metalness: 0.25,
      }),
    );
    wing.position.set(s * 0.62, 0.04, 0);
    wing.rotation.z = s * 0.1;
    wg.add(wing);
    gliderMesh.add(wg);
    gliderWings.push(wg);
  }
  body.add(gliderMesh);

  const criminalRefs: CriminalRigRefs = {
    auraRing,
    auraMat,
    gliderWings,
    holsterStrap,
  };

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    weaponCategory: 'ar' as WeaponCategory,
    gliderMesh,
    backblingMount,
    hitMaterials,
    shadowPlane,
    muzzlePoint,
    face: null,
    capePivot: null,
    hairTailPivot: null,
    orbitGroup: null,
    scarfL: null,
    scarfR: null,
    prevSpeed: 0,
    prevGrounded: true,
    landSquash: 0,
    capeAngle: 0,
    hairAngle: 0,
    defaultExpression: 'focused',
    blinkSeed: 0,
    isCriminal: true,
    criminalRefs,
  };
}
