import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { PrimeTierId } from '../game/primeApi';

const TIER_COLORS: Record<PrimeTierId, { primary: number; secondary: number; accent: number }> = {
  silver: { primary: 0xe2e8f0, secondary: 0x64748b, accent: 0xf8fafc },
  gold: { primary: 0xfacc15, secondary: 0xb45309, accent: 0xfef08a },
  diamond: { primary: 0x22d3ee, secondary: 0x7c3aed, accent: 0xe0f2fe },
  god: { primary: 0xfde047, secondary: 0x9333ea, accent: 0xffffff },
};

export const CrystalAndCrown3D: React.FC<{
  mode: 'gem' | 'crown';
  tierId?: PrimeTierId;
  size?: number;
  className?: string;
}> = ({ mode, tierId = 'gold', size = 180, className = '' }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      setFallback(true);
      return;
    }

    const w = size;
    const h = size;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.65, 5.1);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(mode === 'gem' ? 0xa855f7 : 0xfacc15, 4.5, 16);
    rimLight.position.set(-3, 2, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(mode === 'gem' ? 0x38bdf8 : 0xa855f7, 3.2, 16);
    fillLight.position.set(3, -1.5, 3);
    scene.add(fillLight);

    const group = new THREE.Group();
    scene.add(group);

    if (mode === 'gem') {
      // Crystal Octahedron Core
      const crystalGeo = new THREE.OctahedronGeometry(1.15, 0);
      crystalGeo.scale(0.86, 1.38, 0.86);
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0x7c3aed,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.45,
        metalness: 0.25,
        roughness: 0.08,
        transmission: 0.28,
        transparent: true,
        opacity: 0.94,
        clearcoat: 1,
      });
      const gemMesh = new THREE.Mesh(crystalGeo, crystalMat);
      group.add(gemMesh);

      // Gold wireframe edges
      const edgeGeo = new THREE.EdgesGeometry(crystalGeo);
      const edgeMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 });
      const wireframe = new THREE.LineSegments(edgeGeo, edgeMat);
      wireframe.scale.setScalar(1.015);
      group.add(wireframe);

      // Orbiting golden halo ring
      const ringGeo = new THREE.TorusGeometry(1.55, 0.032, 12, 64);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        metalness: 0.92,
        roughness: 0.18,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.36;
      group.add(ring);

      // Floating mini crystal shards
      for (let i = 0; i < 6; i++) {
        const sGeo = new THREE.OctahedronGeometry(0.14, 0);
        const sMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x38bdf8 : 0xfacc15,
          emissive: i % 2 === 0 ? 0x0284c7 : 0xd97706,
          emissiveIntensity: 0.7,
          metalness: 0.7,
          roughness: 0.2,
        });
        const shard = new THREE.Mesh(sGeo, sMat);
        const ang = (i / 6) * Math.PI * 2;
        shard.position.set(Math.cos(ang) * 1.72, Math.sin(ang * 2) * 0.45, Math.sin(ang) * 1.72);
        shard.userData.ang = ang;
        group.add(shard);
      }
    } else {
      // 3D Luxury YOS PRIME Crown
      const c = TIER_COLORS[tierId];
      const goldMat = new THREE.MeshStandardMaterial({
        color: c.primary,
        emissive: c.secondary,
        emissiveIntensity: 0.32,
        metalness: 0.95,
        roughness: 0.16,
      });

      const baseGeo = new THREE.CylinderGeometry(1.22, 1.05, 0.58, 32, 1, false);
      const base = new THREE.Mesh(baseGeo, goldMat);
      base.position.y = -0.3;
      group.add(base);

      // Inner dark velvet cushion
      const velGeo = new THREE.CylinderGeometry(1.06, 0.96, 0.46, 24);
      const velMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85, metalness: 0.1 });
      const vel = new THREE.Mesh(velGeo, velMat);
      vel.position.y = -0.22;
      group.add(vel);

      // Trim band
      const bandGeo = new THREE.TorusGeometry(1.13, 0.06, 12, 48);
      const band = new THREE.Mesh(bandGeo, goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.56;
      group.add(band);

      // 6 Crown spikes + crystal tips
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spikeGeo = new THREE.ConeGeometry(0.28, 1.05, 4);
        const spike = new THREE.Mesh(spikeGeo, goldMat);
        spike.position.set(Math.cos(ang) * 1.12, 0.42, Math.sin(ang) * 1.12);
        spike.rotation.y = -ang;
        spike.rotation.z = -0.14 * Math.cos(ang);
        spike.rotation.x = 0.14 * Math.sin(ang);
        group.add(spike);

        const orbGeo = new THREE.OctahedronGeometry(i === 0 ? 0.19 : 0.13, 0);
        const orbMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? c.accent : 0xa855f7,
          emissive: i % 2 === 0 ? c.primary : 0x7c3aed,
          emissiveIntensity: 0.85,
          metalness: 0.5,
          roughness: 0.12,
        });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(Math.cos(ang) * 1.18, 1.02, Math.sin(ang) * 1.18);
        group.add(orb);
      }

      // Orbiting prestige ring
      const haloGeo = new THREE.TorusGeometry(1.75, 0.025, 10, 64);
      const haloMat = new THREE.MeshBasicMaterial({ color: c.primary, transparent: true, opacity: 0.5 });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI * 0.44;
      group.add(halo);
    }

    let rafId = 0;
    const start = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const t = (now - start) * 0.001;
      group.rotation.y = t * (mode === 'gem' ? 0.9 : 0.65);
      group.position.y = Math.sin(t * 2.1) * 0.14;
      if (mode === 'crown') {
        group.rotation.x = 0.18 + Math.sin(t * 1.3) * 0.06;
      }
      renderer?.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer?.dispose();
    };
  }, [mode, tierId, size]);

  if (fallback) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
      >
        {mode === 'gem' ? (
          <svg viewBox="0 0 100 100" className="w-4/5 h-4/5 drop-shadow-[0_0_20px_rgba(168,85,247,0.8)]">
            <polygon points="50,6 88,36 50,94 12,36" fill="url(#gemGrad)" stroke="#facc15" strokeWidth="3" />
            <polygon points="50,6 68,36 50,94 32,36" fill="rgba(255,255,255,0.22)" />
            <defs>
              <linearGradient id="gemGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="55%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#1e1b4b" />
              </linearGradient>
            </defs>
          </svg>
        ) : (
          <svg viewBox="0 0 100 100" className="w-4/5 h-4/5 drop-shadow-[0_0_20px_rgba(250,204,21,0.75)]">
            <path d="M12 72 L18 32 L38 50 L50 22 L62 50 L82 32 L88 72 Z" fill="url(#crGrad)" stroke="#fef08a" strokeWidth="2.5" />
            <rect x="14" y="72" width="72" height="10" rx="4" fill="#b45309" stroke="#fde047" strokeWidth="2" />
            <defs>
              <linearGradient id="crGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="60%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#a16207" />
              </linearGradient>
            </defs>
          </svg>
        )}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`inline-flex items-center justify-center pointer-events-none select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
