import * as THREE from "three";

export interface FbusSceneHandles {
  busRoot: THREE.Group;
  roofCapGroup: THREE.Group;
  sideGlassMat: THREE.MeshPhysicalMaterial;
  boardingDoorGroup: THREE.Group;
  wheels: THREE.Group[];
  seatItems: {
    group: THREE.Group;
    headrestMat: THREE.MeshStandardMaterial;
    order: number;
  }[];
  lastSeatHalo: THREE.Mesh;
  gpsRingOuter: THREE.Mesh;
  gpsRingInner: THREE.Mesh;
  qrLaserLine: THREE.Mesh;
  qrLaserMat: THREE.MeshBasicMaterial;
  qrScreenMat: THREE.MeshBasicMaterial;
  qrTicketCard: THREE.Mesh;
  qrTicketMat: THREE.MeshBasicMaterial;
  qrSuccessRing: THREE.Mesh;
  qrSuccessRingMat: THREE.MeshBasicMaterial;
  blinkerMat: THREE.MeshBasicMaterial;
  tailLightMat: THREE.MeshBasicMaterial;
  speedLines: { mesh: THREE.Mesh; speed: number; baseX: number }[];
  speedLineMat: THREE.MeshBasicMaterial;
  roadDashes: THREE.Mesh[];
  roadDashMat: THREE.MeshBasicMaterial;
  routeCurve: THREE.CatmullRomCurve3;
  routeRibbonMat: THREE.MeshBasicMaterial;
  telemetryOrbs: THREE.Mesh[];
  telemetryOrbMat: THREE.MeshBasicMaterial;
  stopBeacons: THREE.Mesh[];
  stopPillars: THREE.Mesh[];
  stopPillarMat: THREE.MeshBasicMaterial;
  turntableRing: THREE.Mesh;
  turntableRingMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createLiveryTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 384;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 2048, 0);
    grad.addColorStop(0, "#e64a00");
    grad.addColorStop(0.5, "#f37021");
    grad.addColorStop(1, "#dc2626");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 384);

    // Rich dynamic wave ribbons
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.bezierCurveTo(540, 130, 1140, 360, 2048, 160);
    ctx.lineTo(2048, 384);
    ctx.lineTo(0, 384);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(2048, 0);
    ctx.lineTo(2048, 42);
    ctx.lineTo(0, 42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 148px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FPT UNIVERSITY", 1024, 166);

    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.font = "700 44px 'JetBrains Mono', monospace";
    ctx.fillText("F-BUS  ·  STUDENT SHUTTLE", 1024, 290);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createLedSignTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = "#ff7b29";
    ctx.font = "700 44px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FB-01 · FPTU CAMPUS", 256, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createQrTicketTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 256, 340);

    // Orange top bar
    ctx.fillStyle = "#f37021";
    ctx.fillRect(0, 0, 256, 62);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("F-BUS QR", 128, 32);

    // Crisp geometric QR matrix pattern
    ctx.fillStyle = "#0f172a";
    const cell = 14;
    const ox = 44;
    const oy = 84;
    const pattern = [
      "111110101111",
      "100010010001",
      "101011010101",
      "100010100001",
      "111110011111",
      "000001100000",
      "101101011010",
      "010010100101",
      "111110110110",
      "100010001001",
      "101011101101",
      "111110101011",
    ];
    pattern.forEach((row, r) => {
      for (let col = 0; col < row.length; col++) {
        if (row[col] === "1") {
          ctx.fillRect(ox + col * cell, oy + r * cell, cell - 2, cell - 2);
        }
      }
    });

    // Ticket code
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 24px 'JetBrains Mono', monospace";
    ctx.fillText("FBUS-8412", 128, 286);

    ctx.fillStyle = "#16a34a";
    ctx.font = "700 18px 'JetBrains Mono', monospace";
    ctx.fillText("CONFIRMED", 128, 316);

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 334);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlateTexture(code: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(0, 0, 256, 72);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 64);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 34px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(code, 128, 38);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    const grad = ctx.createRadialGradient(256, 128, 36, 256, 128, 224);
    grad.addColorStop(0, "rgba(15, 23, 42, 0.28)");
    grad.addColorStop(0.55, "rgba(15, 23, 42, 0.13)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  return new THREE.CanvasTexture(c);
}

function createRoundedTireGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.27, -0.14),
    new THREE.Vector2(0.39, -0.145),
    new THREE.Vector2(0.435, -0.12),
    new THREE.Vector2(0.45, -0.07),
    new THREE.Vector2(0.45, 0.07),
    new THREE.Vector2(0.435, 0.12),
    new THREE.Vector2(0.39, 0.145),
    new THREE.Vector2(0.27, 0.14),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function buildFbusScene(scene: THREE.Scene): FbusSceneHandles {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  /* =========================================================================
     HIGH-CONTRAST STUDIO MATERIALS (POPS SHARPLY AGAINST #FFFFFF CANVAS!)
     ========================================================================= */
  // Crisp ceramic cool-pearl body (defined silhouette against pure white canvas)
  const paintBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf0f6,
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    })
  );
  const paintRoofMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      roughness: 0.24,
      metalness: 0.05,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
    })
  );
  const paintInteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.42,
      metalness: 0.04,
    })
  );
  // Deep Obsidian-Navy Coach Trim (frames windows, lower bumper, pillars)
  const trimDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1324,
      roughness: 0.34,
      metalness: 0.24,
    })
  );
  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const brushedAlloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      roughness: 0.18,
      metalness: 0.9,
    })
  );
  const brakeRotorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  // Vibrant FPT Signature Orange with subtle self-luminous richness (never washed out!)
  const orangeBrandMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf36818,
      emissive: 0xc2410c,
      emissiveIntensity: 0.16,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );
  // Rich deep cobalt-tinted reflective glass
  const sideGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1830,
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 1.5,
    })
  );
  const windshieldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1830,
      roughness: 0.05,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.82,
      envMapIntensity: 1.5,
    })
  );
  const seatNavyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162238,
      roughness: 0.65,
    })
  );

  const liveryTex = trackTex(createLiveryTexture());
  const liveryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: liveryTex,
      emissive: 0xea580c,
      emissiveIntensity: 0.09,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
    })
  );
  const ledTex = trackTex(createLedSignTexture());
  const ledSignMat = trackMat(new THREE.MeshBasicMaterial({ map: ledTex }));
  const plateTex = trackTex(createPlateTexture("51B-897.65"));
  const plateMat = trackMat(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 }));

  const busRoot = new THREE.Group();
  scene.add(busRoot);

  // Grounding Soft Contact Shadow + Studio Turntable Arc (Scene 05)
  const contactShadowTex = trackTex(createContactShadowTexture());
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.4, 3.8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.005, 0);
  busRoot.add(contactShadow);

  const turntableRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf37021,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  const turntableRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(4.15, 4.21, 72, 1, 0, Math.PI * 1.45)),
    turntableRingMat
  );
  turntableRing.rotation.x = -Math.PI / 2;
  turntableRing.position.set(0, 0.012, 0);
  scene.add(turntableRing);

  /* =========================================================================
     1. SCULPTED LOWER COACH HULL WITH REAL HOLLOW DOORWAY & ORANGE SKIRT STRIPE
     ========================================================================= */
  const fullHullShape = new THREE.Shape();
  fullHullShape.moveTo(-3.12, 0.48);
  fullHullShape.lineTo(-2.38, 0.48);
  fullHullShape.absarc(-1.82, 0.48, 0.56, Math.PI, 0, true);
  fullHullShape.lineTo(0.78, 0.48);
  fullHullShape.absarc(1.34, 0.48, 0.56, Math.PI, 0, true);
  fullHullShape.lineTo(2.96, 0.48);
  fullHullShape.quadraticCurveTo(3.2, 0.5, 3.2, 0.76);
  fullHullShape.lineTo(3.15, 1.38);
  fullHullShape.lineTo(-3.15, 1.38);
  fullHullShape.lineTo(-3.18, 0.66);
  fullHullShape.quadraticCurveTo(-3.18, 0.48, -3.12, 0.48);

  const leftCenterHullGeo = trackGeo(
    new THREE.ExtrudeGeometry(fullHullShape, {
      depth: 1.45,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    })
  );
  leftCenterHullGeo.translate(0, 0, -0.97);
  const leftCenterHull = new THREE.Mesh(leftCenterHullGeo, paintBodyMat);
  leftCenterHull.castShadow = true;
  leftCenterHull.receiveShadow = true;
  busRoot.add(leftCenterHull);

  const rightMainShape = new THREE.Shape();
  rightMainShape.moveTo(-3.12, 0.48);
  rightMainShape.lineTo(-2.38, 0.48);
  rightMainShape.absarc(-1.82, 0.48, 0.56, Math.PI, 0, true);
  rightMainShape.lineTo(0.78, 0.48);
  rightMainShape.absarc(1.34, 0.48, 0.56, Math.PI, 0, true);
  rightMainShape.lineTo(1.98, 0.48);
  rightMainShape.lineTo(1.98, 1.38);
  rightMainShape.lineTo(-3.15, 1.38);
  rightMainShape.lineTo(-3.18, 0.66);
  rightMainShape.quadraticCurveTo(-3.18, 0.48, -3.12, 0.48);

  const rightMainGeo = trackGeo(
    new THREE.ExtrudeGeometry(rightMainShape, {
      depth: 0.51,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    })
  );
  rightMainGeo.translate(0, 0, 0.46);
  const rightMainHull = new THREE.Mesh(rightMainGeo, paintBodyMat);
  rightMainHull.castShadow = true;
  rightMainHull.receiveShadow = true;
  busRoot.add(rightMainHull);

  const rightFrontShape = new THREE.Shape();
  rightFrontShape.moveTo(2.78, 0.48);
  rightFrontShape.lineTo(2.96, 0.48);
  rightFrontShape.quadraticCurveTo(3.2, 0.5, 3.2, 0.76);
  rightFrontShape.lineTo(3.15, 1.38);
  rightFrontShape.lineTo(2.78, 1.38);
  rightFrontShape.closePath();

  const rightFrontGeo = trackGeo(
    new THREE.ExtrudeGeometry(rightFrontShape, {
      depth: 0.51,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    })
  );
  rightFrontGeo.translate(0, 0, 0.46);
  const rightFrontHull = new THREE.Mesh(rightFrontGeo, paintBodyMat);
  rightFrontHull.castShadow = true;
  rightFrontHull.receiveShadow = true;
  busRoot.add(rightFrontHull);

  // Dark Sculpted Lower Bumper Apron + Bold FPT Orange Rocker Accent Stripe!
  const lowerApronFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.16, 1.98)),
    trimDarkMat
  );
  lowerApronFront.position.set(3.16, 0.54, 0);
  busRoot.add(lowerApronFront);

  const frontChinAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.045, 1.78)),
    orangeBrandMat
  );
  frontChinAccent.position.set(3.17, 0.51, 0);
  busRoot.add(frontChinAccent);

  const lowerApronRear = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.18, 1.98)),
    trimDarkMat
  );
  lowerApronRear.position.set(-3.16, 0.55, 0);
  busRoot.add(lowerApronRear);

  // Molded dark wheel-arch fender trims on both sides
  const archRingGeo = trackGeo(new THREE.RingGeometry(0.535, 0.59, 32, 1, 0, Math.PI));
  [-1.82, 1.34].forEach((ax) => {
    [1.015, -1.015].forEach((az) => {
      const arch = new THREE.Mesh(archRingGeo, trimDarkMat);
      arch.position.set(ax, 0.48, az);
      if (az < 0) arch.rotation.y = Math.PI;
      busRoot.add(arch);
    });
  });

  // Dark underbody chassis & wheel wells
  const chassisBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.96, 0.24, 1.66)), trimDarkMat);
  chassisBlock.position.set(-0.02, 0.56, 0);
  busRoot.add(chassisBlock);

  // Dynamic Orange Lower Rocker Stripe + Navy Seam Trim + Blinking Amber Markers
  const blinkerMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  const seamGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.72, 0.012));
  const orangeSkirtGeo = trackGeo(new THREE.BoxGeometry(1.94, 0.072, 0.018));
  const markerLightGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.036, 0.02));
  const ventGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.024, 0.014));

  [-1.016, 1.016].forEach((z) => {
    const skirtStripe = new THREE.Mesh(orangeSkirtGeo, orangeBrandMat);
    skirtStripe.position.set(-0.24, 0.54, z);
    busRoot.add(skirtStripe);

    [-0.92, -0.24, 0.44].forEach((sx) => {
      const seam = new THREE.Mesh(seamGeo, trimDarkMat);
      seam.position.set(sx, 0.94, z);
      busRoot.add(seam);
    });

    [-2.74, -0.24, 2.95].forEach((mx) => {
      const marker = new THREE.Mesh(markerLightGeo, blinkerMat);
      marker.position.set(mx, 0.62, z);
      busRoot.add(marker);
    });

    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(ventGeo, trimDarkMat);
      vent.position.set(-2.74, 0.7 + i * 0.078, z);
      busRoot.add(vent);
    }
  });

  // High-Contrast FPT UNIVERSITY Orange Livery Decal (cleanly ABOVE wheel arches)
  const decalGeo = trackGeo(new THREE.PlaneGeometry(3.26, 0.3));
  const decalRight = new THREE.Mesh(decalGeo, liveryMat);
  decalRight.position.set(-0.34, 1.21, 1.02);
  busRoot.add(decalRight);

  const decalLeft = new THREE.Mesh(decalGeo, liveryMat);
  decalLeft.position.set(-0.34, 1.21, -1.02);
  decalLeft.rotation.y = Math.PI;
  busRoot.add(decalLeft);

  /* =========================================================================
     2. INTERIOR CABIN: AISLE, 28 ANIMATED SEATS & FULL VISIBLE DRIVER COCKPIT
     ========================================================================= */
  const cabinFloorMain = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.06, 0.07, 1.84)),
    paintInteriorMat
  );
  cabinFloorMain.position.set(-0.56, 1.39, 0);
  busRoot.add(cabinFloorMain);

  const cockpitFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.16, 0.07, 1.28)),
    paintInteriorMat
  );
  cockpitFloor.position.set(2.52, 1.39, -0.28);
  busRoot.add(cockpitFloor);

  // Warm interior dome fill light illuminating driver seat & cockpit
  const cockpitLight = new THREE.PointLight(0xfff7ed, 2.4, 4.4, 1.4);
  cockpitLight.position.set(2.36, 2.08, 0.15);
  busRoot.add(cockpitLight);

  const aisleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
  const aisleStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.076, 0.38)), aisleMat);
  aisleStrip.position.set(-0.32, 1.393, 0);
  busRoot.add(aisleStrip);

  const aisleGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf37021 }));
  [-0.2, 0.2].forEach((z) => {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.95, 0.012, 0.02)), aisleGlowMat);
    strip.position.set(-0.32, 1.435, z);
    busRoot.add(strip);
  });

  // 28 Contoured Seats — each headrest has its own material for live 3D booking cascade!
  const cushionGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.095, 0.34));
  const backGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.44, 0.33));
  const headrestGeo = trackGeo(new THREE.BoxGeometry(0.098, 0.14, 0.3));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.035));
  const seatItems: { group: THREE.Group; headrestMat: THREE.MeshStandardMaterial; order: number }[] =
    [];

  for (let row = 0; row < 7; row++) {
    const sx = -2.44 + row * 0.66;
    [-0.64, -0.29, 0.29, 0.64].forEach((sz, idx) => {
      const seatGroup = new THREE.Group();
      seatGroup.position.set(sx, 1.44, sz);

      const cushion = new THREE.Mesh(cushionGeo, seatNavyMat);
      cushion.position.set(0.06, 0.08, 0);
      seatGroup.add(cushion);

      const backrest = new THREE.Mesh(backGeo, seatNavyMat);
      backrest.position.set(-0.08, 0.29, 0);
      backrest.rotation.z = 0.17;
      seatGroup.add(backrest);

      const headrestMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf37021,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.45,
        })
      );
      const headrest = new THREE.Mesh(headrestGeo, headrestMat);
      headrest.position.set(-0.125, 0.53, 0);
      headrest.rotation.z = 0.17;
      seatGroup.add(headrest);

      const armrest = new THREE.Mesh(armGeo, trimDarkMat);
      armrest.position.set(0.04, 0.2, sz > 0 ? -0.17 : 0.17);
      seatGroup.add(armrest);

      busRoot.add(seatGroup);
      seatItems.push({ group: seatGroup, headrestMat, order: row * 4 + idx });
    });
  }

  // Glowing lock halo above final seat (#28) illustrating "0 Overbooking · FOR UPDATE"
  const lastSeatHalo = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.2, 0.25, 28)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x16a34a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    )
  );
  lastSeatHalo.rotation.x = -Math.PI / 2;
  lastSeatHalo.position.set(-2.44 + 6 * 0.66, 2.08, 0.64);
  busRoot.add(lastSeatHalo);

  // Sculpted Driver's Air-Suspension Seat (clearly visible through open doorway!)
  const driverSeatGroup = new THREE.Group();
  driverSeatGroup.position.set(2.3, 1.43, -0.44);
  busRoot.add(driverSeatGroup);

  const driverPedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.22, 16)),
    trimDarkMat
  );
  driverPedestal.position.set(0, 0.11, 0);
  driverSeatGroup.add(driverPedestal);

  const driverCushion = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.44)),
    seatNavyMat
  );
  driverCushion.position.set(0.05, 0.25, 0);
  driverSeatGroup.add(driverCushion);

  const driverBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.54, 0.42)),
    seatNavyMat
  );
  driverBack.position.set(-0.14, 0.54, 0);
  driverBack.rotation.z = 0.15;
  driverSeatGroup.add(driverBack);

  const driverOrangeStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.13, 0.36)),
    orangeBrandMat
  );
  driverOrangeStripe.position.set(-0.175, 0.72, 0);
  driverOrangeStripe.rotation.z = 0.15;
  driverSeatGroup.add(driverOrangeStripe);

  const driverHeadrest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.17, 0.28)),
    orangeBrandMat
  );
  driverHeadrest.position.set(-0.2, 0.88, 0);
  driverHeadrest.rotation.z = 0.12;
  driverSeatGroup.add(driverHeadrest);

  [-0.24, 0.24].forEach((az) => {
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.055)), trimDarkMat);
    arm.position.set(0.04, 0.44, az);
    driverSeatGroup.add(arm);
  });

  const driverPartition = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.78, 0.74)),
    windshieldMat
  );
  driverPartition.position.set(1.94, 1.82, -0.52);
  busRoot.add(driverPartition);

  const partitionRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.04, 0.76)),
    brushedAlloyMat
  );
  partitionRail.position.set(1.94, 2.21, -0.52);
  busRoot.add(partitionRail);

  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.36, 1.24)), trimDarkMat);
  dash.position.set(2.84, 1.56, -0.32);
  busRoot.add(dash);

  const clusterScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.28, 0.13)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
  );
  clusterScreen.position.set(2.55, 1.68, -0.44);
  clusterScreen.rotation.y = -Math.PI / 2;
  busRoot.add(clusterScreen);

  const fbusConsole = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.16, 0.12)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xf37021 }))
  );
  fbusConsole.position.set(2.55, 1.66, -0.14);
  fbusConsole.rotation.y = -Math.PI / 2;
  busRoot.add(fbusConsole);

  const steerColumn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.028, 0.036, 0.38, 12)),
    trimDarkMat
  );
  steerColumn.position.set(2.68, 1.66, -0.44);
  steerColumn.rotation.z = 0.58;
  busRoot.add(steerColumn);

  const steerWheel = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.175, 0.024, 12, 28)),
    trimDarkMat
  );
  steerWheel.position.set(2.54, 1.79, -0.44);
  steerWheel.rotation.y = Math.PI / 2;
  steerWheel.rotation.x = 0.45;
  busRoot.add(steerWheel);

  const gearStick = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.28, 10)),
    brushedAlloyMat
  );
  gearStick.position.set(2.56, 1.58, -0.06);
  gearStick.rotation.z = -0.2;
  busRoot.add(gearStick);

  const gearKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 12, 12)), orangeBrandMat);
  gearKnob.position.set(2.53, 1.72, -0.06);
  busRoot.add(gearKnob);

  /* =========================================================================
     3. OPEN 3D STAIRWELL, QR TERMINAL & ANIMATED FLOATING QR TICKET CARD
     ========================================================================= */
  const wellBackWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.88, 0.04)), trimDarkMat);
  wellBackWall.position.set(2.38, 0.94, 0.36);
  busRoot.add(wellBackWall);

  const stepGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.06, 0.22));
  const stepEdgeGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.02, 0.026));
  for (let s = 0; s < 3; s++) {
    const sy = 0.56 + s * 0.28;
    const sz = 0.86 - s * 0.18;
    const stepMesh = new THREE.Mesh(stepGeo, brushedAlloyMat);
    stepMesh.position.set(2.38, sy, sz);
    stepMesh.receiveShadow = true;
    busRoot.add(stepMesh);

    const stepEdge = new THREE.Mesh(stepEdgeGeo, orangeBrandMat);
    stepEdge.position.set(2.38, sy + 0.032, sz + 0.1);
    busRoot.add(stepEdge);
  }

  const grabRailFront = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.08, 12)),
    brushedAlloyMat
  );
  grabRailFront.position.set(2.72, 1.44, 0.88);
  busRoot.add(grabRailFront);

  const grabRailRear = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 12)),
    brushedAlloyMat
  );
  grabRailRear.position.set(2.04, 1.66, 0.42);
  busRoot.add(grabRailRear);

  const qrReaderHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.18, 0.06)), trimDarkMat);
  qrReaderHead.position.set(2.05, 1.56, 0.68);
  qrReaderHead.rotation.y = 0.25;
  busRoot.add(qrReaderHead);

  const qrScreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x16a34a }));
  const qrReaderScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.075, 0.11)), qrScreenMat);
  qrReaderScreen.position.set(2.06, 1.56, 0.715);
  qrReaderScreen.rotation.y = 0.25;
  busRoot.add(qrReaderScreen);

  const qrLaserMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf37021,
      transparent: true,
      opacity: 0,
    })
  );
  const qrLaserLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.016, 0.016)), qrLaserMat);
  qrLaserLine.position.set(2.38, 1.48, 0.96);
  busRoot.add(qrLaserLine);

  // Floating 3D QR Boarding Pass ("FBUS-8412") tapping into scanner in Chapter 04!
  const qrTicketTex = trackTex(createQrTicketTexture());
  const qrTicketMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: qrTicketTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  const qrTicketCard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.37)), qrTicketMat);
  qrTicketCard.position.set(2.26, 1.56, 1.18);
  qrTicketCard.rotation.y = 0.38;
  busRoot.add(qrTicketCard);

  // Expanding green check-in confirmation ring at scanner
  const qrSuccessRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x16a34a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  const qrSuccessRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.11, 0.145, 28)),
    qrSuccessRingMat
  );
  qrSuccessRing.position.set(2.08, 1.56, 0.76);
  qrSuccessRing.rotation.y = 0.25;
  busRoot.add(qrSuccessRing);

  // Plug-out Coach Boarding Door
  const boardingDoorGroup = new THREE.Group();
  boardingDoorGroup.position.set(2.38, 1.38, 1.04);
  busRoot.add(boardingDoorGroup);

  const doorOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 1.78, 0.042)), paintBodyMat);
  boardingDoorGroup.add(doorOuter);

  const doorGlassTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.63, 0.98, 0.052)), windshieldMat);
  doorGlassTop.position.set(0, 0.28, 0);
  boardingDoorGroup.add(doorGlassTop);

  const doorGlassBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.63, 0.44, 0.052)), windshieldMat);
  doorGlassBot.position.set(0, -0.52, 0);
  boardingDoorGroup.add(doorGlassBot);

  const doorHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.22, 0.068)), orangeBrandMat);
  doorHandle.position.set(-0.29, -0.1, 0.01);
  boardingDoorGroup.add(doorHandle);

  /* =========================================================================
     4. GROUNDED GREENHOUSE PILLARS & PANORAMIC WINDOWS
     ========================================================================= */
  const leftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.74, 0.86, 0.035)), sideGlassMat);
  leftGlass.position.set(-0.22, 1.82, -0.995);
  busRoot.add(leftGlass);

  const rightGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.96, 0.86, 0.035)), sideGlassMat);
  rightGlass.position.set(-0.6, 1.82, 0.995);
  busRoot.add(rightGlass);

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.89, 0.064));
  [-2.98, -2.06, -1.14, -0.22, 0.7, 1.62, 1.94].forEach((px) => {
    const pr = new THREE.Mesh(pillarGeo, trimDarkMat);
    pr.position.set(px, 1.82, 0.998);
    busRoot.add(pr);

    const pl = new THREE.Mesh(pillarGeo, trimDarkMat);
    pl.position.set(px, 1.82, -0.998);
    busRoot.add(pl);
  });

  // Crisp dark-navy window beltline trim (sharp graphic contrast!)
  const beltRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.05, 0.036, 0.018)), trimDarkMat);
  beltRight.position.set(-0.56, 1.385, 1.018);
  busRoot.add(beltRight);

  const beltLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.82, 0.036, 0.018)), trimDarkMat);
  beltLeft.position.set(-0.22, 1.385, -1.018);
  busRoot.add(beltLeft);

  const frontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.96, 1.88)), windshieldMat);
  frontGlass.position.set(3.08, 1.83, 0);
  frontGlass.rotation.z = 0.14;
  busRoot.add(frontGlass);

  [-0.36, 0.36].forEach((wz) => {
    const wiper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.022, 0.62)), trimDarkMat);
    wiper.position.set(3.16, 1.44, wz);
    wiper.rotation.x = 0.12;
    busRoot.add(wiper);
  });

  const ledBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.22, 0.21)), ledSignMat);
  ledBoard.position.set(3.05, 2.17, 0);
  ledBoard.rotation.y = Math.PI / 2;
  busRoot.add(ledBoard);

  const rearGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.82, 1.72)), windshieldMat);
  rearGlass.position.set(-3.16, 1.82, 0);
  busRoot.add(rearGlass);

  const rearCornerGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.92, 0.15));
  [-0.94, 0.94].forEach((z) => {
    const rc = new THREE.Mesh(rearCornerGeo, paintBodyMat);
    rc.position.set(-3.08, 1.83, z);
    busRoot.add(rc);
  });

  /* =========================================================================
     5. DETACHABLE ROOF CAP + BOLD ORANGE ROOF BROW & REAR SPOILER + HVAC POD
     ========================================================================= */
  const roofCapGroup = new THREE.Group();
  busRoot.add(roofCapGroup);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.16, 2.25);
  roofShape.lineTo(3.0, 2.25);
  roofShape.quadraticCurveTo(3.1, 2.48, 2.76, 2.54);
  roofShape.lineTo(-2.96, 2.54);
  roofShape.quadraticCurveTo(-3.2, 2.5, -3.16, 2.25);

  const roofGeo = trackGeo(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.92,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
    })
  );
  roofGeo.translate(0, 0, -0.96);
  const roofCap = new THREE.Mesh(roofGeo, paintRoofMat);
  roofCap.castShadow = true;
  roofCapGroup.add(roofCap);

  // Signature FPT Orange Upper Roof Accent Rail (Left, Right & Front Brow!)
  [-1.005, 1.005].forEach((z) => {
    const roofStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.86, 0.068, 0.022)),
      orangeBrandMat
    );
    roofStripe.position.set(-0.08, 2.31, z);
    roofCapGroup.add(roofStripe);
  });

  const frontBrowAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.075, 1.86)),
    orangeBrandMat
  );
  frontBrowAccent.position.set(3.02, 2.34, 0);
  roofCapGroup.add(frontBrowAccent);

  // Sporty Rear Roof Spoiler in Deep Navy + Orange Tip
  const rearSpoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.09, 1.88)), trimDarkMat);
  rearSpoiler.position.set(-3.08, 2.54, 0);
  roofCapGroup.add(rearSpoiler);

  // Rounded Aerodynamic HVAC Pod with Navy & Orange Accent Trim
  const hvacShape = new THREE.Shape();
  hvacShape.moveTo(-1.12, 0);
  hvacShape.lineTo(1.12, 0);
  hvacShape.quadraticCurveTo(1.28, 0.16, 0.96, 0.21);
  hvacShape.lineTo(-0.96, 0.21);
  hvacShape.quadraticCurveTo(-1.28, 0.16, -1.12, 0);
  const hvacGeo = trackGeo(
    new THREE.ExtrudeGeometry(hvacShape, {
      depth: 1.14,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    })
  );
  hvacGeo.translate(-0.18, 2.56, -0.57);
  const acPod = new THREE.Mesh(hvacGeo, trimDarkMat);
  acPod.castShadow = true;
  roofCapGroup.add(acPod);

  const acOrangeStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.82, 0.035, 1.21)),
    orangeBrandMat
  );
  acOrangeStrip.position.set(-0.18, 2.66, 0);
  roofCapGroup.add(acOrangeStrip);

  // Orange GPS-Bus Telemetry Pod + Dual Radar Rings
  const gpsPod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.13, 0.175, 0.12, 24)),
    orangeBrandMat
  );
  gpsPod.position.set(1.74, 2.6, 0);
  roofCapGroup.add(gpsPod);

  const gpsRingOuter = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.22, 0.28, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf37021,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    )
  );
  gpsRingOuter.rotation.x = -Math.PI / 2;
  gpsRingOuter.position.set(1.74, 2.68, 0);
  roofCapGroup.add(gpsRingOuter);

  const gpsRingInner = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.16, 0.2, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf37021,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    )
  );
  gpsRingInner.rotation.x = -Math.PI / 2;
  gpsRingInner.position.set(1.74, 2.68, 0);
  roofCapGroup.add(gpsRingInner);

  /* =========================================================================
     6. FRONT & REAR FASCIA (GRILLE, LED LAMPS, BLINKERS, ORANGE MIRROR CAPS)
     ========================================================================= */
  const frontGrille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.28, 0.98)), trimDarkMat);
  frontGrille.position.set(3.21, 0.89, 0);
  busRoot.add(frontGrille);

  const grilleAccentBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.062, 0.036, 0.9)),
    orangeBrandMat
  );
  grilleAccentBar.position.set(3.216, 0.98, 0);
  busRoot.add(grilleAccentBar);

  const frontPlate = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.13)), plateMat);
  frontPlate.position.set(3.245, 0.64, 0);
  frontPlate.rotation.y = Math.PI / 2;
  busRoot.add(frontPlate);

  const rearPlate = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.13)), plateMat);
  rearPlate.position.set(-3.23, 0.68, 0);
  rearPlate.rotation.y = -Math.PI / 2;
  busRoot.add(rearPlate);

  const ledWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const tailLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));

  [-0.73, 0.73].forEach((z) => {
    const hlHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.19, 0.36)), trimDarkMat);
    hlHousing.position.set(3.2, 0.89, z);
    busRoot.add(hlHousing);

    const hlBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.09, 0.26)), ledWhiteMat);
    hlBeam.position.set(3.208, 0.91, z);
    busRoot.add(hlBeam);

    const drl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.028, 0.31)), blinkerMat);
    drl.position.set(3.21, 0.825, z);
    busRoot.add(drl);

    const fog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16)), ledWhiteMat);
    fog.rotation.z = Math.PI / 2;
    fog.position.set(3.2, 0.64, z * 0.96);
    busRoot.add(fog);

    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.48, 0.16)), tailLightMat);
    tl.position.set(-3.2, 1.02, z * 1.12);
    busRoot.add(tl);
  });

  const thirdBrake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.048, 0.56)), tailLightMat);
  thirdBrake.position.set(-3.19, 2.38, 0);
  busRoot.add(thirdBrake);

  // Twin Sculpted Coach Mirrors with Vibrant Orange Mirror Caps!
  [-1, 1].forEach((side) => {
    const upperArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.036, 0.036)), trimDarkMat);
    upperArm.position.set(3.12, 2.02, side * 1.06);
    upperArm.rotation.y = side * -0.28;
    busRoot.add(upperArm);

    const mirrorHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.12)), orangeBrandMat);
    mirrorHousing.position.set(3.3, 1.87, side * 1.16);
    busRoot.add(mirrorHousing);
  });

  /* =========================================================================
     7. SHOWROOM 5-SPOKE ALLOY WHEELS WITH ORANGE BRAKE CALIPERS
     ========================================================================= */
  const tireGeo = trackGeo(createRoundedTireGeometry());
  const rimBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.285, 0.285, 0.26, 32));
  rimBarrelGeo.rotateX(Math.PI / 2);
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 24));
  rotorGeo.rotateX(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.29, 20));
  hubGeo.rotateX(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.028, 0.035));
  const lugGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 10));
  lugGeo.rotateX(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.13, 0.06));

  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number, number][] = [
    [1.34, 0.45, 0.92],
    [1.34, 0.45, -0.92],
    [-1.82, 0.45, 0.92],
    [-1.82, 0.45, -0.92],
  ];

  wheelCoords.forEach(([x, y, z]) => {
    const out = z > 0 ? 1 : -1;

    // Non-rotating orange brake caliper mounted behind spokes!
    const caliper = new THREE.Mesh(caliperGeo, orangeBrandMat);
    caliper.position.set(x - 0.12, y + 0.04, z + out * 0.06);
    busRoot.add(caliper);

    const wGroup = new THREE.Group();
    wGroup.position.set(x, y, z);

    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    wGroup.add(tire);

    const rimBarrel = new THREE.Mesh(rimBarrelGeo, brushedAlloyMat);
    wGroup.add(rimBarrel);

    const rotor = new THREE.Mesh(rotorGeo, brakeRotorMat);
    wGroup.add(rotor);

    const hub = new THREE.Mesh(hubGeo, brushedAlloyMat);
    wGroup.add(hub);

    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, brushedAlloyMat);
      spoke.position.set(Math.cos(ang) * 0.15, Math.sin(ang) * 0.15, out * 0.125);
      spoke.rotation.z = ang;
      wGroup.add(spoke);
    }

    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, trimDarkMat);
      lug.position.set(Math.cos(ang) * 0.115, Math.sin(ang) * 0.115, out * 0.142);
      wGroup.add(lug);
    }

    busRoot.add(wGroup);
    wheels.push(wGroup);
  });

  /* =========================================================================
     8. KINETIC AIRFLOW SLIPSTREAMS + ROAD DASHES + 3D GPS ROUTE & PILLARS
     ========================================================================= */
  const speedLineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf37021,
      transparent: true,
      opacity: 0.24,
    })
  );
  const speedLines: { mesh: THREE.Mesh; speed: number; baseX: number }[] = [];
  const lineSpecs: [number, number, number, number, number][] = [
    [0, 2.78, -0.65, 1.8, 0.14],
    [2.5, 2.92, 0.55, 1.4, 0.17],
    [-2.0, 1.95, 1.42, 1.6, 0.16],
    [1.2, 1.25, -1.48, 2.0, 0.13],
    [-3.2, 2.55, 0.0, 1.5, 0.18],
  ];
  lineSpecs.forEach(([x, y, z, len, spd]) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.016, 0.016)), speedLineMat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    speedLines.push({ mesh, speed: spd, baseX: x });
  });

  const roadDashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.52,
    })
  );
  const roadDashGeo = trackGeo(new THREE.BoxGeometry(1.05, 0.012, 0.09));
  const roadDashes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const dash = new THREE.Mesh(roadDashGeo, roadDashMat);
    dash.position.set(-12 + i * 2.2, 0.01, 0);
    scene.add(dash);
    roadDashes.push(dash);
  }

  const routeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10.5, 0.032, 1.8),
    new THREE.Vector3(-4.5, 0.032, 0.25),
    new THREE.Vector3(0, 0.032, 0),
    new THREE.Vector3(4.8, 0.032, -0.55),
    new THREE.Vector3(10.5, 0.032, -2.5),
  ]);
  const routeRibbonMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf37021,
      transparent: true,
      opacity: 0.2,
    })
  );
  const routeRibbon = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(routeCurve, 84, 0.06, 10, false)),
    routeRibbonMat
  );
  scene.add(routeRibbon);

  // 3 Streaming GPS Telemetry Orbs along the 3D route
  const telemetryOrbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf37021 }));
  const orbGeo = trackGeo(new THREE.SphereGeometry(0.14, 18, 18));
  const telemetryOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const orb = new THREE.Mesh(orbGeo, telemetryOrbMat);
    orb.visible = false;
    scene.add(orb);
    telemetryOrbs.push(orb);
  }

  // 4 Stop Beacons + Vertical Translucent Signal Pillars (rise up in Chapter 03!)
  const stopBeacons: THREE.Mesh[] = [];
  const stopPillars: THREE.Mesh[] = [];
  const markerGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.055, 24));
  const haloGeo = trackGeo(new THREE.RingGeometry(0.24, 0.3, 28));
  const pillarLightGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.09, 1.8, 16, 1, true));
  const stopPillarMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf37021,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );

  [0.15, 0.37, 0.65, 0.87].forEach((u) => {
    const p = routeCurve.getPoint(u);
    const marker = new THREE.Mesh(markerGeo, orangeBrandMat);
    marker.position.set(p.x, 0.032, p.z);
    scene.add(marker);

    const halo = new THREE.Mesh(
      haloGeo,
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf37021,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.38,
        })
      )
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(p.x, 0.042, p.z);
    scene.add(halo);
    stopBeacons.push(halo);

    const pillar = new THREE.Mesh(pillarLightGeo, stopPillarMat);
    pillar.position.set(p.x, 0.9, p.z);
    pillar.scale.y = 0.01;
    scene.add(pillar);
    stopPillars.push(pillar);
  });

  const dispose = () => {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    busRoot,
    roofCapGroup,
    sideGlassMat,
    boardingDoorGroup,
    wheels,
    seatItems,
    lastSeatHalo,
    gpsRingOuter,
    gpsRingInner,
    qrLaserLine,
    qrLaserMat,
    qrScreenMat,
    qrTicketCard,
    qrTicketMat,
    qrSuccessRing,
    qrSuccessRingMat,
    blinkerMat,
    tailLightMat,
    speedLines,
    speedLineMat,
    roadDashes,
    roadDashMat,
    routeCurve,
    routeRibbonMat,
    telemetryOrbs,
    telemetryOrbMat,
    stopBeacons,
    stopPillars,
    stopPillarMat,
    turntableRing,
    turntableRingMat,
    dispose,
  };
}
