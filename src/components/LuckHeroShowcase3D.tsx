import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  animateHeroRig,
  createHeroRig,
  setHeroRigWeapon,
  type HeroRig,
  type StudioAnimMode,
} from '../game/characterModel';
import { detectSoftwareWebGL, scheduleAfterDraw } from '../game/threeUtils';

interface LuckHeroShowcase3DProps {
  skinId: string;
  accentColor?: string;
  animMode?: StudioAnimMode;
  styleVariant?: string;
  lowFx?: boolean;
  cameraPreset?: 'full' | 'close' | 'back';
}

function disposeObj(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.geometry && typeof m.geometry.dispose === 'function') m.geometry.dispose();
    const mat = m.material;
    if (Array.isArray(mat)) {
      mat.forEach((x) => x && typeof x.dispose === 'function' && x.dispose());
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}

export const LuckHeroShowcase3D: React.FC<LuckHeroShowcase3DProps> = ({
  skinId,
  accentColor = '#22c55e',
  animMode = 'idle',
  styleVariant,
  lowFx = false,
  cameraPreset = 'full',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<HeroRig | null>(null);
  const stateRef = useRef({
    skinId,
    accentColor,
    animMode,
    styleVariant,
    cameraPreset,
    yaw: 0.18,
    pitch: 0.12,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  stateRef.current.skinId = skinId;
  stateRef.current.accentColor = accentColor;
  stateRef.current.animMode = animMode;
  stateRef.current.styleVariant = styleVariant;
  stateRef.current.cameraPreset = cameraPreset;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSw = detectSoftwareWebGL();
    const w = Math.max(200, container.clientWidth || 360);
    const h = Math.max(240, container.clientHeight || 420);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSw || lowFx ? 1 : Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 60);
    camera.position.set(0.4, 1.4, 4.1);
    camera.lookAt(0, 1.0, 0);

    // Dramatic neon emerald + warm rim studio lighting
    scene.add(new THREE.HemisphereLight(0xbbf7d0, 0x050907, 1.15));
    const key = new THREE.DirectionalLight(0xfffbeb, 2.1);
    key.position.set(2.5, 4.2, 4.0);
    scene.add(key);
    const rimGreen = new THREE.PointLight(new THREE.Color(accentColor), 16, 14);
    rimGreen.position.set(-2.4, 2.2, -1.8);
    scene.add(rimGreen);
    const rimGold = new THREE.PointLight(0xfacc15, 8, 12);
    rimGold.position.set(2.2, 1.4, -1.5);
    scene.add(rimGold);

    // Glowing Pedestal Platform
    const pedestalGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.28, 0.16, 36),
      new THREE.MeshStandardMaterial({ color: 0x09110e, metalness: 0.85, roughness: 0.25 }),
    );
    baseDisc.position.y = -0.08;
    pedestalGroup.add(baseDisc);

    const ringMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor),
      emissive: new THREE.Color(accentColor),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.032, 12, 64), ringMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.y = 0.01;
    pedestalGroup.add(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.016, 10, 64), ringMat);
    ringB.rotation.x = Math.PI / 2;
    ringB.position.y = 0.02;
    pedestalGroup.add(ringB);
    scene.add(pedestalGroup);

    const heroHolder = new THREE.Group();
    scene.add(heroHolder);

    let activeKey = '';
    const rebuildHero = (sId: string, variant?: string) => {
      const nextKey = `${sId}_${variant || ''}`;
      if (nextKey === activeKey && rigRef.current) return;
      activeKey = nextKey;
      if (rigRef.current) {
        heroHolder.remove(rigRef.current.group);
        disposeObj(rigRef.current.group);
        rigRef.current = null;
      }
      const rig = createHeroRig({
        skinId: sId,
        custom: stateRef.current.accentColor
          ? { accentOverride: stateRef.current.accentColor }
          : undefined,
      });
      setHeroRigWeapon(rig, 'ar');
      rig.group.position.set(0, 0, 0);
      heroHolder.add(rig.group);
      rigRef.current = rig;
    };

    rebuildHero(stateRef.current.skinId, stateRef.current.styleVariant);

    // Drag to orbit camera
    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.yaw += dx * 0.012;
      stateRef.current.pitch = Math.max(-0.18, Math.min(0.42, stateRef.current.pitch + dy * 0.006));
    };
    const onPointerUp = () => {
      stateRef.current.dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = Math.max(180, container.clientWidth || 340);
      const nh = Math.max(220, container.clientHeight || 400);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let prev = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const t = now * 0.001;
      const st = stateRef.current;

      rebuildHero(st.skinId, st.styleVariant);

      const accentC = new THREE.Color(st.accentColor || '#22c55e');
      ringMat.color.copy(accentC);
      ringMat.emissive.copy(accentC);
      rimGreen.color.copy(accentC);
      ringB.rotation.z = t * 0.4;

      if (!st.dragging) {
        st.yaw += dt * 0.22;
      }

      const dist = st.cameraPreset === 'close' ? 2.55 : st.cameraPreset === 'back' ? 3.9 : 3.95;
      const targetY = st.cameraPreset === 'close' ? 1.38 : 1.02;
      const camYaw = st.cameraPreset === 'back' ? st.yaw + Math.PI : st.yaw;
      const camX = Math.sin(camYaw) * Math.cos(st.pitch) * dist;
      const camY = targetY + Math.sin(st.pitch) * dist * 0.8 + 0.15;
      const camZ = Math.cos(camYaw) * Math.cos(st.pitch) * dist;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 6, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 6, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 6, dt);
      camera.lookAt(0, targetY, 0);

      if (rigRef.current) {
        animateHeroRig(rigRef.current, t, {
          speed: 0,
          grounded: true,
          lobbyIdle: true,
          emote: st.animMode === 'emote' ? 'emote_yos_legend_dance' : st.animMode === 'victory' ? 'emote_victory_wave' : null,
          studioAnim: st.animMode === 'victory' ? 'victory' : 'idle',
        });
      }

      renderer.render(scene, camera);
      if (isSw) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (rigRef.current) disposeObj(rigRef.current.group);
      renderer.dispose();
    };
  }, [lowFx]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none touch-none"
    />
  );
};
