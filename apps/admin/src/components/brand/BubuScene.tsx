import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface BubuSceneProps {
  modelUrl?: string;
  useMeshopt?: boolean;
  className?: string;
  onReady?: () => void;
  onFallback?: () => void;
}

/**
 * Interactive WebGL renderer for the Blender-sculpted BillionBiz Bubu mascot.
 * Matches `new-assets/bubu-threejs-snippet.js` lighting, NoToneMapping (Blender
 * Standard transform), pointer eye-tracking, and `Bubu_Hi_Hello_Wave` playback.
 */
export default function BubuScene({
  modelUrl = '/models/bubu-opt.glb',
  useMeshopt = true,
  className = '',
  onReady,
  onFallback,
}: BubuSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  const onFallbackRef = useRef(onFallback);
  onReadyRef.current = onReady;
  onFallbackRef.current = onFallback;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // ACES Filmic prevents clearcoat highlights from clipping to white and keeps
    // Bubu's #02595E teal, #FFC700 yellow, and #55A400 green rich and saturated.
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    // Keep RoomEnvironment subtle so it adds crisp clearcoat reflections without washing out color
    scene.environmentIntensity = 0.28;

    // Balanced studio lighting matched to dark #01414B backdrop (zero overexposure)
    const hemi = new THREE.HemisphereLight(0xf8fbfc, 0x0b3942, 0.36);
    const key = new THREE.DirectionalLight(0xfffdf8, 0.92);
    key.position.set(2.4, 3.2, 4.2);
    const fill = new THREE.DirectionalLight(0xd8eef2, 0.28);
    fill.position.set(-3.2, 1.4, 3.0);
    const rim = new THREE.DirectionalLight(0xd6f5f7, 0.45);
    rim.position.set(-1.2, 2.2, -3.5);
    scene.add(hemi, key, fill, rim);

    // Front camera framing Bubu (glTF Y-up, ~2.08m tall)
    const camera = new THREE.PerspectiveCamera(
      32,
      canvas.clientWidth / Math.max(1, canvas.clientHeight),
      0.1,
      30,
    );
    camera.position.set(-0.18, 1.04, 4.9);
    camera.lookAt(-0.18, 1.04, 0);

    const resize = () => {
      const w = canvas.clientWidth || 360;
      const h = canvas.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', resize);

    let disposed = false;
    let mixer: THREE.AnimationMixer | null = null;
    let eyeL: THREE.Object3D | null = null;
    let eyeR: THREE.Object3D | null = null;
    let eyeBaseL: THREE.Vector3 | null = null;
    let eyeBaseR: THREE.Vector3 | null = null;
    let readyFired = false;
    let inView = true;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onFallbackRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    // Pause when canvas scrolls out of viewport
    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting);
              if (inView) clock.getDelta();
            },
            { threshold: 0.05 },
          )
        : null;
    intersectionObserver?.observe(canvas);

    // Subtle pointer eye-tracking (clamped cleanly within white face bounds)
    const targetLook = { x: 0, y: 0 };
    const curLook = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      targetLook.x = THREE.MathUtils.clamp(nx, -1, 1) * 0.022;
      targetLook.y = THREE.MathUtils.clamp(ny, -1, 1) * 0.018;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const loader = new GLTFLoader();
    if (useMeshopt) {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        scene.add(root);

        root.traverse((obj) => {
          if (obj.name === 'Bubu_Eye_L') {
            eyeL = obj;
            eyeBaseL = obj.position.clone();
          }
          if (obj.name === 'Bubu_Eye_R') {
            eyeR = obj;
            eyeBaseR = obj.position.clone();
          }
        });

        mixer = new THREE.AnimationMixer(root);
        const waveClip = gltf.animations.find((a) => a.name === 'Bubu_Hi_Hello_Wave');
        if (waveClip) {
          mixer.clipAction(waveClip).play();
        } else if (gltf.animations[0]) {
          mixer.clipAction(gltf.animations[0]).play();
        }

        // Render one clean frame immediately before signalling ready for cross-fade
        mixer.update(0);
        renderer.render(scene, camera);
        if (!readyFired) {
          readyFired = true;
          onReadyRef.current?.();
        }
      },
      undefined,
      () => {
        if (!disposed) onFallbackRef.current?.();
      },
    );

    const clock = new THREE.Clock();
    let rafId = 0;
    let paused = document.hidden;
    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) clock.getDelta();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (paused || !inView) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      mixer?.update(dt);

      // Smoothly track pointer with both eyes
      curLook.x = THREE.MathUtils.lerp(curLook.x, targetLook.x, 0.12);
      curLook.y = THREE.MathUtils.lerp(curLook.y, targetLook.y, 0.12);
      if (eyeL && eyeBaseL) {
        eyeL.position.x = eyeBaseL.x + curLook.x;
        eyeL.position.y = eyeBaseL.y + curLook.y;
      }
      if (eyeR && eyeBaseR) {
        eyeR.position.x = eyeBaseR.x + curLook.x;
        eyeR.position.y = eyeBaseR.y + curLook.y;
      }

      if (readyFired) {
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [modelUrl, useMeshopt]);

  return <canvas ref={canvasRef} className={className} aria-label="Interactive 3D Bubu mascot" />;
}
