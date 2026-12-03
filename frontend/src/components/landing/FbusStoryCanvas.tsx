"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildFbusScene } from "./FbusBusBuilder";

export type CameraPresetKey = "hero" | "cabin" | "route" | "door" | "closing";

interface FbusStoryCanvasProps {
  activeSceneIndex: number;
  cameraOverride: CameraPresetKey | null;
  onClearCameraOverride: () => void;
  cutawayOpen: boolean;
  doorOpen: boolean;
  isRushHour: boolean;
  autoIdleFloat: boolean;
}

const CAM_PRESETS: Record<CameraPresetKey, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  hero: { pos: new THREE.Vector3(8.5, 2.35, 9.5), look: new THREE.Vector3(0, 0.52, 0) },
  cabin: { pos: new THREE.Vector3(-4.8, 5.5, 8.2), look: new THREE.Vector3(1.5, 1.15, 0.8) },
  route: { pos: new THREE.Vector3(1.6, 8.6, 8.6), look: new THREE.Vector3(-1.8, 0.55, 0.4) },
  door: { pos: new THREE.Vector3(6.2, 2.1, 6.2), look: new THREE.Vector3(3.05, 1.42, -0.45) },
  closing: { pos: new THREE.Vector3(8.5, 2.45, 9.6), look: new THREE.Vector3(0, 0.48, 0) },
};

const KEYFRAMES = [
  CAM_PRESETS.hero,
  CAM_PRESETS.cabin,
  CAM_PRESETS.route,
  CAM_PRESETS.door,
  CAM_PRESETS.closing,
];

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export function FbusStoryCanvas({
  activeSceneIndex,
  cameraOverride,
  onClearCameraOverride,
  cutawayOpen,
  doorOpen,
  isRushHour,
  autoIdleFloat,
}: FbusStoryCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Keep reactive props in refs so the 60fps loop reads them with zero re-mounts
  const stateRef = useRef({
    activeSceneIndex,
    cameraOverride,
    cutawayOpen,
    doorOpen,
    isRushHour,
    autoIdleFloat,
    onClearCameraOverride,
  });

  useEffect(() => {
    stateRef.current = {
      activeSceneIndex,
      cameraOverride,
      cutawayOpen,
      doorOpen,
      isRushHour,
      autoIdleFloat,
      onClearCameraOverride,
    };
  }, [
    activeSceneIndex,
    cameraOverride,
    cutawayOpen,
    doorOpen,
    isRushHour,
    autoIdleFloat,
    onClearCameraOverride,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();

    // Real Showroom Studio IBL Reflections (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.copy(CAM_PRESETS.hero.pos);

    // 3-Point Pure White Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(8, 14, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfff1e6, 0.45);
    rimLight.position.set(-9, 6, -7);
    scene.add(rimLight);

    // Invisible Shadow-Catcher Studio Floor
    const floorGeo = new THREE.PlaneGeometry(44, 44);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.11 });
    const shadowFloor = new THREE.Mesh(floorGeo, floorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    // Build Sculpted Showroom F-BUS Coach
    const handles = buildFbusScene(scene);

    // Continuous Scroll + Pointer Orbit State
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const initMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let targetScrollNorm = Math.min(1, Math.max(0, window.scrollY / initMax));
    let smoothScrollNorm = targetScrollNorm;
    let lastScrollY = window.scrollY;
    let scrollVelocity = 0;

    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragYaw = 0;
    let dragPitch = 0;

    const currentCamPos = CAM_PRESETS.hero.pos.clone();
    const currentLookAt = CAM_PRESETS.hero.look.clone();
    const interpPos = new THREE.Vector3();
    const interpLook = new THREE.Vector3();
    const offsetVec = new THREE.Vector3();
    const desiredPos = new THREE.Vector3();

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragYaw = Math.max(-1.15, Math.min(1.15, dragYaw + dx * 0.0055));
      dragPitch = Math.max(-0.22, Math.min(0.45, dragPitch + dy * 0.004));
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetScrollNorm = Math.min(1, Math.max(0, window.scrollY / max));
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      scrollVelocity = Math.max(-120, Math.min(120, scrollVelocity + dy * 0.45));

      if (Math.abs(dy) > 4 && stateRef.current.cameraOverride) {
        stateRef.current.onClearCameraOverride();
      }
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let dashOffset = 0;
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      smoothScrollNorm += (targetScrollNorm - smoothScrollNorm) * (reducedMotion ? 1 : 0.1);
      scrollVelocity *= 0.88;

      if (!isDragging && Math.abs(scrollVelocity) > 2) {
        dragYaw *= 0.93;
        dragPitch *= 0.93;
      }

      // Reset drag smoothly when user switches camera preset button
      if (s.cameraOverride && !isDragging) {
        dragYaw *= 0.9;
        dragPitch *= 0.9;
      }

      const scrollStage = smoothScrollNorm * (KEYFRAMES.length - 1);
      if (s.cameraOverride) {
        interpPos.copy(CAM_PRESETS[s.cameraOverride].pos);
        interpLook.copy(CAM_PRESETS[s.cameraOverride].look);
      } else {
        const i0 = Math.min(KEYFRAMES.length - 1, Math.floor(scrollStage));
        const i1 = Math.min(KEYFRAMES.length - 1, i0 + 1);
        const localT = smoothstep(scrollStage - i0);
        interpPos.lerpVectors(KEYFRAMES[i0].pos, KEYFRAMES[i1].pos, localT);
        interpLook.lerpVectors(KEYFRAMES[i0].look, KEYFRAMES[i1].look, localT);
      }

      const idleYaw =
        s.autoIdleFloat && !isDragging && !reducedMotion ? Math.sin(t * 0.45) * 0.095 : 0;
      const totalYaw = dragYaw + idleYaw;

      offsetVec.copy(interpPos).sub(interpLook);
      const radius = Math.hypot(offsetVec.x, offsetVec.z);
      const baseAngle = Math.atan2(offsetVec.z, offsetVec.x) + totalYaw;
      desiredPos.set(
        interpLook.x + Math.cos(baseAngle) * radius,
        Math.max(1.15, interpPos.y + dragPitch * 3.8),
        interpLook.z + Math.sin(baseAngle) * radius
      );

      const camLerp = reducedMotion ? 1 : 0.095;
      currentCamPos.lerp(desiredPos, camLerp);
      currentLookAt.lerp(interpLook, reducedMotion ? 1 : 0.105);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);

      // Drive wheels & road dashes proportionally to scroll velocity + cruise
      const baseSpeed = s.doorOpen || reducedMotion ? 0 : s.isRushHour ? 0.018 : 0.068;
      const scrollBoost = s.doorOpen || reducedMotion ? 0 : Math.abs(scrollVelocity) * 0.0028;
      const totalDrive = baseSpeed + scrollBoost;

      handles.wheels.forEach((w) => {
        w.rotation.z -= totalDrive;
      });

      dashOffset = (dashOffset + totalDrive * 1.65) % 2.2;
      const showRoad = s.activeSceneIndex !== 2 && s.cameraOverride !== "route";
      handles.roadDashMat.opacity += ((showRoad ? 0.56 : 0.06) - handles.roadDashMat.opacity) * 0.08;
      handles.roadDashes.forEach((dash, i) => {
        let x = -12 + i * 2.2 - dashOffset;
        if (x < -13.2) x += 26.4;
        dash.position.x = x;
      });

      // 1. Kinetic aerodynamic airflow slipstreams (active while cruising in Hero & GPS)
      const showSlipstream = !s.doorOpen && !s.cutawayOpen && !reducedMotion;
      handles.speedLineMat.opacity +=
        ((showSlipstream ? (s.isRushHour ? 0.08 : 0.28) : 0) - handles.speedLineMat.opacity) * 0.08;
      handles.speedLines.forEach((line) => {
        line.mesh.position.x -= line.speed * (s.isRushHour ? 0.35 : 1 + Math.abs(scrollVelocity) * 0.04);
        if (line.mesh.position.x < -7.5) {
          line.mesh.position.x = 7.5;
        }
      });

      // Realistic chassis pitch + realistic bus KNEELING suspension at boarding stop!
      const targetPitch =
        s.doorOpen || reducedMotion
          ? 0
          : Math.max(-0.026, Math.min(0.026, -scrollVelocity * 0.00042));
      handles.busRoot.rotation.z += (targetPitch - handles.busRoot.rotation.z) * 0.1;

      const targetKneelTilt = s.doorOpen ? 0.026 : 0;
      handles.busRoot.rotation.x += (targetKneelTilt - handles.busRoot.rotation.x) * 0.09;

      const targetBodyY = s.doorOpen
        ? -0.055
        : reducedMotion
          ? 0
          : Math.sin(t * 3.3) * 0.012;
      handles.busRoot.position.y += (targetBodyY - handles.busRoot.position.y) * 0.1;

      // Blinking amber turn/hazard signals while parked for boarding + brake flare in rush hour
      const blinkOn = s.doorOpen ? Math.sin(t * 7.5) > 0 : true;
      handles.blinkerMat.color.setHex(
        s.doorOpen ? (blinkOn ? 0xff9500 : 0x78350f) : 0xf59e0b
      );
      handles.tailLightMat.color.setHex(s.doorOpen || s.isRushHour ? 0xff2a2a : 0xb91c1c);

      // 2. Industrial Roof Cap Cutaway + Live 3D Seat Booking Fill Cascade!
      const targetRoofY = s.cutawayOpen ? 1.32 : 0;
      handles.roofCapGroup.position.y += (targetRoofY - handles.roofCapGroup.position.y) * 0.1;
      handles.roofCapGroup.rotation.z +=
        ((s.cutawayOpen ? 0.028 : 0) - handles.roofCapGroup.rotation.z) * 0.08;

      const targetGlassOpacity = s.cutawayOpen ? 0.18 : 0.88;
      handles.sideGlassMat.opacity += (targetGlassOpacity - handles.sideGlassMat.opacity) * 0.1;

      const bookingPhase = (t * 6.5) % 36; // fills 0..27 sequentially, holds locked, repeats
      handles.seatItems.forEach(({ group, headrestMat, order }) => {
        if (s.cutawayOpen && !reducedMotion) {
          const isBooked = order <= bookingPhase;
          const justBooked = Math.abs(bookingPhase - order) < 1.2;
          headrestMat.color.setHex(isBooked ? 0xf36818 : 0x94a3b8);
          headrestMat.emissive.setHex(justBooked ? 0xf37021 : isBooked ? 0x7c2d12 : 0x000000);
          headrestMat.emissiveIntensity = justBooked ? 0.85 : isBooked ? 0.2 : 0;
          const popY = justBooked ? 0.065 : Math.sin(t * 3.0 - order * 0.2) * 0.015;
          group.position.y += (1.44 + popY - group.position.y) * 0.18;
        } else {
          headrestMat.color.setHex(0xf36818);
          headrestMat.emissive.setHex(0x7c2d12);
          headrestMat.emissiveIntensity = 0.12;
          group.position.y += (1.44 - group.position.y) * 0.15;
        }
      });

      // Green lock halo above final seat (#28) when all seats lock cleanly (0 Overbooking)
      const lastLocked = s.cutawayOpen && bookingPhase >= 27;
      const haloMat = handles.lastSeatHalo.material as THREE.MeshBasicMaterial;
      haloMat.opacity += ((lastLocked ? 0.85 : 0) - haloMat.opacity) * 0.14;
      const haloPulse = 1 + Math.sin(t * 6) * 0.15;
      handles.lastSeatHalo.scale.set(haloPulse, haloPulse, 1);

      // 3. Plug-out Boarding Door + Floating 3D QR Ticket Tap & Scan Confirmation!
      const targetDoorX = s.doorOpen ? 2.94 : 2.38;
      const targetDoorZ = s.doorOpen ? 1.15 : 1.04;
      handles.boardingDoorGroup.position.x +=
        (targetDoorX - handles.boardingDoorGroup.position.x) * 0.11;
      handles.boardingDoorGroup.position.z +=
        (targetDoorZ - handles.boardingDoorGroup.position.z) * 0.11;

      handles.qrLaserMat.opacity += ((s.doorOpen ? 0.85 : 0) - handles.qrLaserMat.opacity) * 0.12;
      handles.qrLaserLine.position.y = 1.38 + Math.sin(t * 4.2) * 0.42;

      // Floating QR ticket glides toward scanner -> flashes green confirmation ring!
      const scanCycle = (t * 0.55) % 1; // 0..1 loop (~1.8s)
      const tapApproach = Math.sin(Math.min(1, scanCycle * 1.45) * Math.PI);
      const isScanHit = s.doorOpen && scanCycle > 0.34 && scanCycle < 0.72;

      handles.qrTicketMat.opacity += ((s.doorOpen ? 0.96 : 0) - handles.qrTicketMat.opacity) * 0.12;
      handles.qrTicketCard.position.x = 2.32 - tapApproach * 0.16;
      handles.qrTicketCard.position.z = 1.24 - tapApproach * 0.32;
      handles.qrTicketCard.position.y = 1.54 + Math.sin(t * 2.4) * 0.03;

      handles.qrScreenMat.color.setHex(isScanHit ? 0x4ade80 : 0x16a34a);
      if (isScanHit) {
        const ringP = (scanCycle - 0.34) / 0.38;
        const sc = 1 + ringP * 2.1;
        handles.qrSuccessRing.scale.set(sc, sc, 1);
        handles.qrSuccessRingMat.opacity = (1 - ringP) * 0.9;
      } else {
        handles.qrSuccessRingMat.opacity *= 0.8;
      }

      // 4. Dual GPS Radar Rings + Rising Signal Pillars + 3 Streaming Telemetry Orbs
      const p1 = (t * 1.3) % 1;
      const p2 = (t * 1.3 + 0.5) % 1;
      handles.gpsRingOuter.scale.set(1 + p1 * 1.85, 1 + p1 * 1.85, 1);
      (handles.gpsRingOuter.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.78;
      handles.gpsRingInner.scale.set(1 + p2 * 1.55, 1 + p2 * 1.55, 1);
      (handles.gpsRingInner.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.58;

      const routeHighlighted = s.activeSceneIndex === 2 || s.cameraOverride === "route";
      handles.routeRibbonMat.opacity +=
        ((routeHighlighted ? 0.95 : 0.18) - handles.routeRibbonMat.opacity) * 0.08;
      const routeHex = s.isRushHour ? 0xdc2626 : 0xf37021;
      handles.routeRibbonMat.color.setHex(routeHex);
      handles.telemetryOrbMat.color.setHex(routeHex);
      handles.stopPillarMat.color.setHex(routeHex);
      handles.stopPillarMat.opacity +=
        ((routeHighlighted ? 0.24 : 0) - handles.stopPillarMat.opacity) * 0.09;

      handles.stopPillars.forEach((pillar, i) => {
        const targetH = routeHighlighted ? 0.85 + Math.sin(t * 2.4 + i) * 0.15 : 0.01;
        pillar.scale.y += (targetH - pillar.scale.y) * 0.1;
        pillar.position.y = pillar.scale.y * 0.9;
      });

      const orbSpeed = s.isRushHour ? 0.07 : 0.22;
      handles.telemetryOrbs.forEach((orb, i) => {
        const u = (t * orbSpeed + i / handles.telemetryOrbs.length) % 1;
        const pos = handles.routeCurve.getPointAt(u);
        orb.position.set(pos.x, 0.15, pos.z);
        orb.visible = routeHighlighted;
      });

      handles.stopBeacons.forEach((halo, i) => {
        const sc = reducedMotion ? 1 : 1 + Math.sin(t * 2.8 + i) * 0.2;
        halo.scale.set(sc, sc, 1);
      });

      // 5. Studio Turntable Arc in Closing Showcase (Chapter 05)
      const isClosing = s.activeSceneIndex === 4 && !s.cameraOverride;
      handles.turntableRingMat.opacity +=
        ((isClosing ? 0.34 : 0) - handles.turntableRingMat.opacity) * 0.08;
      handles.turntableRing.rotation.z = t * 0.32;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);

      handles.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[2] flex items-center justify-center bg-white"
      >
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-4 text-center text-sm text-slate-600">
          Trình duyệt chưa hỗ trợ WebGL 3D — toàn bộ thông tin hệ thống vẫn hiển thị đầy đủ.
        </div>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label="Mô hình 3D tương tác xe buýt F-BUS FPT University"
      className="fixed inset-0 z-[2] h-[100dvh] w-screen cursor-grab touch-pan-y active:cursor-grabbing"
    />
  );
}
