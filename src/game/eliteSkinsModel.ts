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
  | 'skin_abu_refai';

export const ELITE_PACK_SKIN_IDS: readonly ElitePackSkinId[] = [
  'skin_s10_flame',
  'skin_cyber_angel',
  'skin_f_captain',
  'skin_sv_flame',
  'skin_brazil_samurai',
  'skin_abu_refai',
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

  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColors[skinId],
    transparent: true,
    opacity: skinId === 'skin_abu_refai' ? 0.52 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.46, skinId === 'skin_abu_refai' ? 0.66 : 0.58, 36), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.02;
  group.add(auraRing);
  if (skinId === 'skin_abu_refai') {
    const innerFlameRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 32),
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.45,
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

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.058, 0.28, 12),
      isTank ? skinMat : sleeveMat,
    );
    forearm.position.set(0, -0.41, 0.02);
    arm.add(forearm);

    const gloveMat = skinId === 'skin_cyber_angel' ? darkMat : skinMat;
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

      if (skinId === 'skin_f_captain') {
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
