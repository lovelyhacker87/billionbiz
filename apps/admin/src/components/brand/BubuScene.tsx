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
    // Matches Blender 'Standard' view transform so Bubu's teal/yellow/green stay vibrant
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Lightweight product-studio lighting (mobile-friendly, no shadow map cost)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xe8f2f2, 0.75);
    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(2.2, 3.0, 4.0);
    const fill = new THREE.DirectionalLight(0xf2f8ff, 0.65);
    fill.position.set(-3.5, 1.8, 3.2);
    const rim = new THREE.DirectionalLight(0xeefefe, 0.9);
    rim.position.set(-1.0, 2.5, -3.5);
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
