import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Pre-allocated math helpers outside render loop (zero GC churn)
const _dummyObj = new THREE.Object3D();

export function ThreeCafeAtmosphere() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x111111, 0.065);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.2, 7.6);
    camera.lookAt(0, 0.4, 0);

    // Three-point warm/cool hospitality lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf0d98a, 0x1b1b1b, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe5a3, 2.2);
    keyLight.position.set(4.5, 6.5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4af37, 1.4);
    rimLight.position.set(-4.5, 3.5, -3.5);
    scene.add(rimLight);

    // Composite 7-part Artisanal Service Cloche & Platter centerpiece (THREE.Group)
    const centerpiece = new THREE.Group();
    centerpiece.position.set(2.1, -0.45, -0.6);

    const darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x1b1b1b,
      roughness: 0.72,
      metalness: 0.15,
    });
    const brushedGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.22,
      metalness: 0.94,
      anisotropy: 0.75,
      clearcoat: 0.4,
    });
    const warmGoldAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf0d98a,
      roughness: 0.18,
      metalness: 0.92,
    });

    // Part 1: Pedestal Plinth
    const plinthGeo = new THREE.CylinderGeometry(1.75, 1.9, 0.18, 48);
    const plinth = new THREE.Mesh(plinthGeo, darkSlateMat);
    plinth.position.y = 0.09;
    plinth.receiveShadow = true;
    centerpiece.add(plinth);

    // Part 2: Beveled Gold Tray Rim
    const rimGeo = new THREE.TorusGeometry(1.62, 0.045, 16, 64);
    const trayRim = new THREE.Mesh(rimGeo, brushedGoldMat);
    trayRim.rotation.x = Math.PI / 2;
    trayRim.position.y = 0.2;
    centerpiece.add(trayRim);

    // Part 3: Inner Charcoal Service Dish
    const dishGeo = new THREE.CylinderGeometry(1.48, 1.42, 0.06, 48);
    const dish = new THREE.Mesh(dishGeo, darkSlateMat);
    dish.position.y = 0.22;
    centerpiece.add(dish);

    // Part 4: Lathe-profiled Artisanal Cloche Dome
    const domePoints: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const angle = t * (Math.PI / 2);
      const r = Math.cos(angle) * 1.28;
      const y = 0.26 + Math.sin(angle) * 0.96;
      domePoints.push(new THREE.Vector2(Math.max(0.02, r), y));
    }
    const domeGeo = new THREE.LatheGeometry(domePoints, 48);
    const dome = new THREE.Mesh(domeGeo, darkSlateMat);
    dome.castShadow = true;
    centerpiece.add(dome);

    // Part 5: Gold Waist Band around Dome
    const bandGeo = new THREE.TorusGeometry(1.27, 0.025, 12, 64);
    const waistBand = new THREE.Mesh(bandGeo, brushedGoldMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.y = 0.3;
    centerpiece.add(waistBand);

    // Part 6: Finial Collar
    const collarGeo = new THREE.CylinderGeometry(0.18, 0.26, 0.1, 32);
    const collar = new THREE.Mesh(collarGeo, brushedGoldMat);
    collar.position.y = 1.25;
    centerpiece.add(collar);

    // Part 7: Crown Finial Sphere
    const crownGeo = new THREE.SphereGeometry(0.14, 24, 24);
    const crown = new THREE.Mesh(crownGeo, warmGoldAccentMat);
    crown.position.y = 1.38;
    centerpiece.add(crown);

    scene.add(centerpiece);

    // Instanced golden ember motes (48 instances, single draw call)
    const particleCount = 48;
    const moteGeo = new THREE.OctahedronGeometry(0.026, 0);
    const moteMat = new THREE.MeshStandardMaterial({
      color: 0xf0d98a,
      emissive: 0xd4af37,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.8,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, particleCount);
    const moteData: Array<{ baseX: number; baseY: number; baseZ: number; speed: number; phase: number; scale: number }> = [];
    for (let i = 0; i < particleCount; i++) {
      const baseX = (Math.random() - 0.35) * 9.5;
      const baseY = Math.random() * 4.2 - 0.6;
      const baseZ = (Math.random() - 0.5) * 5.0;
      const scale = 0.6 + Math.random() * 0.9;
      moteData.push({
        baseX,
        baseY,
        baseZ,
        speed: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        scale,
      });
      _dummyObj.position.set(baseX, baseY, baseZ);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      motes.setMatrixAt(i, _dummyObj.matrix);
    }
    motes.computeBoundingSphere();
    motes.frustumCulled = false;
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        centerpiece.rotation.y += delta * 0.18;
        centerpiece.position.y = THREE.MathUtils.damp(
          centerpiece.position.y,
          -0.45 + Math.sin(elapsed * 0.9) * 0.06,
          4,
          delta
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, pointerX * 0.35, 3, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.2 - pointerY * 0.18, 3, delta);
        camera.lookAt(0, 0.4, 0);

        for (let i = 0; i < particleCount; i++) {
          const m = moteData[i];
          _dummyObj.position.set(
            m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.18,
            m.baseY + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.22,
            m.baseZ
          );
          _dummyObj.rotation.y = elapsed * m.speed;
          _dummyObj.scale.setScalar(m.scale);
          _dummyObj.updateMatrix();
          motes.setMatrixAt(i, _dummyObj.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (prefersReducedMotion) return;

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      plinthGeo.dispose();
      rimGeo.dispose();
      dishGeo.dispose();
      domeGeo.dispose();
      bandGeo.dispose();
      collarGeo.dispose();
      crownGeo.dispose();
      moteGeo.dispose();

      darkSlateMat.dispose();
      brushedGoldMat.dispose();
      warmGoldAccentMat.dispose();
      moteMat.dispose();
      envTex.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 pointer-events-none opacity-65"
      aria-hidden="true"
    />
  );
}
