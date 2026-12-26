import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type BubuMode =
  | 'loading'
  | 'idle'
  | 'greeting'
  | 'happy'
  | 'hover'
  | 'spin'
  | 'covering'
  | 'covered'
  | 'uncovering'
  | 'peeking'
  | 'error'
  | 'thinking'
  | 'sleepy'
  | 'surprised';

export interface BubuApi {
  triggerGreeting: (reason?: string) => void;
  triggerHappy: (reason?: string) => void;
  triggerSpin: (reason?: string) => void;
  triggerError: (reason?: string) => void;
  triggerSurprised: (reason?: string) => void;
  setThinking: (thinking: boolean) => void;
  coverEyes: () => void;
  uncoverEyes: () => void;
  setPeek: (peeking: boolean) => void;
  enterSleepy: () => void;
  wakeUp: (reason?: string) => void;
  resetInactivity: () => void;
  setHappyFace: (value: number) => void;
  setBlink: (bL: number, bR?: number) => void;
  getMode: () => BubuMode;
}

export interface BubuHandle extends BubuApi {
  dispose: () => void;
}

export interface MountBubuOptions {
  modelUrl?: string;
  greetingSpeed?: number;
  sleepyTimeoutMs?: number;
  respectReducedMotion?: boolean;
  onStateChange?: (mode: BubuMode, reason: string | null) => void;
  onHoverChange?: (hovered: boolean) => void;
  onClickBubu?: (kind: 'surprised' | number) => void;
  onTabReturn?: () => void;
  onReady?: (api: BubuApi) => void;
  onFallback?: () => void;
}

/**
 * Interactive Three.js state machine for the Blender-sculpted 12-clip Bubu mascot.
 * Ported cleanly to TypeScript from `new-assets/bubu-threejs-snippet.js`.
 *
 * Uses balanced ACES Filmic lighting (`exposure: 0.86`, `environmentIntensity: 0.28`)
 * so clearcoat highlights stay silky without clipping yellow/teal/green to flat white.
 */
export function mountBubu(canvas: HTMLCanvasElement, options: MountBubuOptions = {}): BubuHandle {
  const {
    modelUrl = '/models/bubu-opt.glb',
    greetingSpeed = 1.15,
    sleepyTimeoutMs = 20000,
    respectReducedMotion = true,
    onStateChange,
    onHoverChange,
    onClickBubu,
    onTabReturn,
    onReady,
    onFallback,
  } = options;

  const prefersReducedMotion =
    respectReducedMotion &&
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'default',
    });
  } catch {
    onFallback?.();
    const noop = () => {};
    return {
      triggerGreeting: noop,
      triggerHappy: noop,
      triggerSpin: noop,
      triggerError: noop,
      triggerSurprised: noop,
      setThinking: noop,
      coverEyes: noop,
      uncoverEyes: noop,
      setPeek: noop,
      enterSleepy: noop,
      wakeUp: noop,
      resetInactivity: noop,
      setHappyFace: noop,
      setBlink: noop,
      getMode: () => 'loading',
      dispose: noop,
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Balanced ACES Filmic preserves rich #02595E teal, #FFC700 yellow & #55A400 green
  // without blowing out clearcoat highlights to flat white.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.28;

  // Studio 3-point + hemisphere lighting tuned for dark #01414B panel
  const hemi = new THREE.HemisphereLight(0xf8fbfc, 0x0b3942, 0.36);
  const key = new THREE.DirectionalLight(0xfffdf8, 0.92);
  key.position.set(2.4, 3.2, 4.2);
  const fill = new THREE.DirectionalLight(0xd8eef2, 0.28);
  fill.position.set(-3.2, 1.4, 3.0);
  const rim = new THREE.DirectionalLight(0xd6f5f7, 0.45);
  rim.position.set(-1.2, 2.2, -3.5);
  scene.add(hemi, key, fill, rim);

  const camera = new THREE.PerspectiveCamera(
    32,
    (canvas.clientWidth || 360) / Math.max(1, canvas.clientHeight || 360),
    0.1,
    30,
  );
  camera.position.set(-0.18, 1.04, 4.9);
  camera.lookAt(-0.18, 1.04, 0);

  const resize = () => {
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 360;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();

  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(canvas);
  window.addEventListener('resize', resize);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onFallback?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  let mixer: THREE.AnimationMixer | null = null;
  let bubuRoot: THREE.Object3D | null = null;
  const hitMeshes: THREE.Mesh[] = [];
  const actions: Record<string, THREE.AnimationAction> = {};
  let mode: BubuMode = 'loading';
  let bodyBone: THREE.Bone | null = null;
  let eyeL: THREE.Mesh | null = null;
  let eyeR: THREE.Mesh | null = null;
  let eyeBaseL: THREE.Vector3 | null = null;
  let eyeBaseR: THREE.Vector3 | null = null;

  const eyelidMeshes: THREE.Mesh[] = [];
  const happyShowMeshes: THREE.Mesh[] = [];
  const happyHideEyeMeshes: THREE.Mesh[] = [];
  const defaultSmileMeshes: THREE.Mesh[] = [];
  const oopsMeshes: THREE.Mesh[] = [];
  const surprisedMeshes: THREE.Mesh[] = [];

  let disposed = false;
  let readyFired = false;
  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  let flourishTimer: ReturnType<typeof setTimeout> | undefined;
  let sleepyTimer: ReturnType<typeof setTimeout> | undefined;

  let happyAmount = 0;
  let targetHappy = 0;
  let oopsAmount = 0;
  let targetOops = 0;
  let surprisedAmount = 0;
  let targetSurprised = 0;

  let eyesClosedForPassword = false;
  let coverBlink = 0;
  let sleepyBlink = 0;
  let isHovered = false;
  let clickIndex = 0;
  const clickTimestamps: number[] = [];

  const setMode = (nextMode: BubuMode, reason: string | null = null) => {
    if (mode !== nextMode || reason) {
      mode = nextMode;
      onStateChange?.(nextMode, reason);
    }
  };

  const setMorph = (mesh: THREE.Mesh, name: string, value: number) => {
    const idx = mesh.morphTargetDictionary?.[name];
    if (idx !== undefined && mesh.morphTargetInfluences) {
      mesh.morphTargetInfluences[idx] = value;
    }
  };

  const setBlink = (bL: number, bR = bL) => {
    for (const m of eyelidMeshes) {
      const b = m.name.endsWith('_L') ? bL : bR;
      setMorph(m, 'Closed', b);
      setMorph(m, 'Half', Math.max(0, 1 - Math.abs(b - 0.5) * 2) * 0.45);
    }
  };

  const clearFaceTargets = () => {
    targetHappy = 0;
    targetOops = 0;
    targetSurprised = 0;
  };

  const applyFaceMorphs = (happy: number, oops: number, surprised: number) => {
    const h = THREE.MathUtils.clamp(happy, 0, 1);
    const o = THREE.MathUtils.clamp(oops, 0, 1);
    const s = THREE.MathUtils.clamp(surprised, 0, 1);
    const hideSmile = Math.max(h, o, s);

    for (const m of happyShowMeshes) setMorph(m, 'Happy', h);
    for (const m of happyHideEyeMeshes) setMorph(m, 'Hide', h);
    for (const m of defaultSmileMeshes) setMorph(m, 'Hide', hideSmile);
    for (const m of oopsMeshes) setMorph(m, 'Oops', o);
    for (const m of surprisedMeshes) setMorph(m, 'Surprised', s);
  };

  const fadeOutExcept = (keepName: string, fadeSec = 0.2) => {
    for (const [k, a] of Object.entries(actions)) {
      if (k !== keepName) a.fadeOut(fadeSec);
    }
  };

  const clearTimers = () => {
    clearTimeout(blinkTimer);
    clearTimeout(flourishTimer);
    clearTimeout(sleepyTimer);
  };

  const enterSleepy = () => {
    const sleepy = actions.Bubu_Sleepy;
    if (!sleepy || mode === 'sleepy' || eyesClosedForPassword || mode === 'thinking') return;
    clearTimers();
    clearFaceTargets();
    setMode('sleepy');
    fadeOutExcept('Bubu_Sleepy', 0.45);
    sleepy.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY).fadeIn(0.45).play();
  };

  const scheduleSleepy = () => {
    clearTimeout(sleepyTimer);
    if (disposed || !sleepyTimeoutMs || sleepyTimeoutMs <= 0) return;
    sleepyTimer = setTimeout(() => {
      if (disposed) return;
      if (mode === 'idle' && !isHovered && !eyesClosedForPassword) {
        enterSleepy();
      }
    }, sleepyTimeoutMs);
  };

  const scheduleBlink = () => {
    clearTimeout(blinkTimer);
    if (disposed) return;
    blinkTimer = setTimeout(
      () => {
        if (disposed) return;
        if (mode !== 'idle' || targetHappy > 0.1 || eyesClosedForPassword) {
          scheduleBlink();
          return;
        }
        const doubleBlink = Math.random() < 0.22;
        const runSingle = (durMs: number, onDone?: () => void) => {
          const t0 = performance.now();
          const step = (now: number) => {
            if (disposed || mode !== 'idle' || eyesClosedForPassword || targetHappy > 0.1) {
              if (!eyesClosedForPassword && mode !== 'sleepy') setBlink(0, 0);
              return;
            }
            const t = Math.min(1, (now - t0) / durMs);
            const v = t < 0.3 ? t / 0.3 : t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
            setBlink(v, Math.max(0, Math.min(1, v * 0.96 + (v > 0.9 ? 0.04 : 0))));
            if (t < 1) requestAnimationFrame(step);
            else {
              setBlink(0, 0);
              onDone?.();
            }
          };
          requestAnimationFrame(step);
        };
        runSingle(200, () => {
          if (doubleBlink) setTimeout(() => runSingle(170, scheduleBlink), 110);
          else scheduleBlink();
        });
      },
      2500 + Math.random() * 2500,
    );
  };

  const scheduleFlourish = () => {
    clearTimeout(flourishTimer);
    if (disposed || prefersReducedMotion) return;
    flourishTimer = setTimeout(
      () => {
        if (disposed) return;
        if (mode === 'idle' && !isHovered && actions.Bubu_Happy_Bounce) {
          triggerHappy('flourish');
        } else {
          scheduleFlourish();
        }
      },
      9000 + Math.random() * 6000,
    );
  };

  const enterHover = () => {
    if (mode === 'sleepy') wakeUp('hover');
    if (mode !== 'idle') return;
    const hov = actions.Bubu_Hover_React;
    clearTimers();
    setBlink(0, 0);
    clearFaceTargets();
    targetHappy = 1;
    setMode('hover');
    if (hov) {
      fadeOutExcept('Bubu_Hover_React', 0.2);
      hov.reset().setLoop(THREE.LoopOnce, 1);
      hov.clampWhenFinished = true;
      hov.fadeIn(0.18).play();
    }
  };

  const enterIdle = (fadeSec = 0.32, reason: string | null = null) => {
    const idle = actions.Bubu_Idle;
    if (!idle) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    targetHappy = isHovered ? 1 : 0;
    setMode('idle', reason);
    fadeOutExcept('Bubu_Idle', fadeSec);
    idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY).fadeIn(fadeSec).play();
    if (isHovered && actions.Bubu_Hover_React) {
      enterHover();
    } else {
      scheduleBlink();
      scheduleFlourish();
      scheduleSleepy();
    }
  };

  const wakeUp = (reason = 'wake') => {
    if (mode === 'sleepy') enterIdle(0.28, reason);
    else if (mode === 'idle') scheduleSleepy();
  };

  const resetInactivity = () => {
    if (mode === 'sleepy') wakeUp('activity');
    else if (mode === 'idle') scheduleSleepy();
  };

  const leaveHover = () => {
    if (mode === 'hover') enterIdle(0.28);
    else if (mode === 'idle') {
      targetHappy = 0;
      scheduleSleepy();
    }
  };

  const playOneShot = (
    clipName: string,
    nextMode: BubuMode,
    opts: {
      timeScale?: number;
      fadeIn?: number;
      fadeOut?: number;
      happy?: number;
      oops?: number;
      surprised?: number;
      reason?: string | null;
      fallback?: () => void;
    } = {},
  ) => {
    const {
      timeScale = 1.0,
      fadeIn = 0.18,
      fadeOut = 0.2,
      happy = 0,
      oops = 0,
      surprised = 0,
      reason = null,
      fallback,
    } = opts;
    const act = actions[clipName];
    if (!act) {
      fallback?.();
      return;
    }
    eyesClosedForPassword = false;
    clearTimers();
    setBlink(0, 0);
    clearFaceTargets();
    targetHappy = happy;
    targetOops = oops;
    targetSurprised = surprised;
    setMode(nextMode, reason);
    fadeOutExcept(clipName, fadeOut);
    act.reset().setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.timeScale = timeScale;
    act.fadeIn(fadeIn).play();
  };

  const triggerGreeting = (reason = 'manual') => {
    playOneShot('Bubu_Greeting', 'greeting', {
      timeScale: greetingSpeed,
      happy: 1,
      reason,
    });
  };

  const triggerHappy = (reason = 'manual') => {
    playOneShot('Bubu_Happy_Bounce', 'happy', {
      timeScale: 1.05,
      happy: 1,
      reason,
    });
  };

  const triggerSpin = (reason = 'manual') => {
    if (prefersReducedMotion) {
      triggerHappy(reason);
      return;
    }
    playOneShot('Bubu_Click_Spin', 'spin', {
      timeScale: 1.1,
      fadeIn: 0.14,
      fadeOut: 0.16,
      happy: 1,
      reason,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerError = (reason = 'error') => {
    playOneShot('Bubu_Error_Shake', 'error', {
      timeScale: prefersReducedMotion ? 0.85 : 1.05,
      fadeIn: 0.14,
      fadeOut: 0.16,
      oops: 1,
      reason,
    });
  };

  const triggerSurprised = (reason = 'surprised') => {
    playOneShot('Bubu_Surprised', 'surprised', {
      timeScale: 1.05,
      fadeIn: 0.12,
      fadeOut: 0.14,
      surprised: 1,
      reason,
    });
  };

  const setThinking = (thinking: boolean) => {
    const think = actions.Bubu_Thinking;
    if (thinking) {
      if (mode === 'thinking') return;
      clearTimers();
      eyesClosedForPassword = false;
      setBlink(0, 0);
      clearFaceTargets();
      setMode('thinking');
      if (think) {
        fadeOutExcept('Bubu_Thinking', 0.25);
        think.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY).fadeIn(0.25).play();
      }
    } else if (mode === 'thinking') {
      enterIdle(0.28, 'thinking-end');
    }
  };

  const coverEyes = () => {
    const cov = actions.Bubu_CoverEyes;
    if (!cov || mode === 'covering' || mode === 'covered' || mode === 'peeking') return;
    clearTimers();
    clearFaceTargets();
    eyesClosedForPassword = true;
    setMode('covering');
    fadeOutExcept('Bubu_CoverEyes', 0.18);
    cov.reset().setLoop(THREE.LoopOnce, 1);
    cov.clampWhenFinished = true;
    cov.timeScale = 1.25;
    cov.fadeIn(0.15).play();
  };

  const uncoverEyes = () => {
    const uncov = actions.Bubu_UncoverEyes;
    if (!uncov || (mode !== 'covering' && mode !== 'covered' && mode !== 'peeking')) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    setMode('uncovering');
    fadeOutExcept('Bubu_UncoverEyes', 0.18);
    uncov.reset().setLoop(THREE.LoopOnce, 1);
    uncov.clampWhenFinished = true;
    uncov.timeScale = 1.2;
    uncov.fadeIn(0.15).play();
  };

  const setPeek = (peeking: boolean) => {
    const peek = actions.Bubu_Peek;
    if (!peek || (mode !== 'covering' && mode !== 'covered' && mode !== 'peeking')) return;
    if (peeking) {
      eyesClosedForPassword = false;
      clearFaceTargets();
      setMode('peeking');
      fadeOutExcept('Bubu_Peek', 0.16);
      peek.reset().setLoop(THREE.LoopOnce, 1);
      peek.clampWhenFinished = true;
      peek.timeScale = 1.25;
      peek.fadeIn(0.15).play();
    } else if (actions.Bubu_CoverEyes) {
      eyesClosedForPassword = true;
      clearFaceTargets();
      setMode('covered');
      fadeOutExcept('Bubu_CoverEyes', 0.16);
      const cov = actions.Bubu_CoverEyes;
      cov.reset();
      cov.time = cov.getClip().duration;
      cov.setLoop(THREE.LoopOnce, 1);
      cov.clampWhenFinished = true;
      cov.fadeIn(0.18).play();
    }
  };

  const raycaster = new THREE.Raycaster();
  const ndcCanvas = new THREE.Vector2();
  const pointer = { nx: 0, ny: 0 };
  const smoothLook = { x: 0, y: 0 };

  const hitTest = (clientX: number, clientY: number) => {
    if (!bubuRoot || hitMeshes.length === 0) return false;
    const rect = canvas.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return false;
    }
    ndcCanvas.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndcCanvas.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndcCanvas, camera);
    return raycaster.intersectObjects(hitMeshes, false).length > 0;
  };

  const onPointerMove = (e: PointerEvent) => {
    pointer.nx = THREE.MathUtils.clamp((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
    pointer.ny = THREE.MathUtils.clamp(
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1,
      -1,
      1,
    );
    resetInactivity();

    const over = hitTest(e.clientX, e.clientY);
    if (over !== isHovered) {
      isHovered = over;
      canvas.style.cursor = over ? 'pointer' : 'default';
      onHoverChange?.(over);
      if (over) enterHover();
      else leaveHover();
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!hitTest(e.clientX, e.clientY)) return;
    if (mode === 'covering' || mode === 'covered' || mode === 'peeking' || mode === 'thinking') {
      return;
    }

    const now = performance.now();
    clickTimestamps.push(now);
    while (clickTimestamps.length && now - clickTimestamps[0]! > 700) {
      clickTimestamps.shift();
    }

    if (clickTimestamps.length >= 3) {
      clickTimestamps.length = 0;
      triggerSurprised('rapid-click');
      onClickBubu?.('surprised');
      return;
    }

    const pick = clickIndex++ % 3;
    if (pick === 0) triggerSpin('click');
    else if (pick === 1) triggerHappy('click');
    else triggerGreeting('click');
    onClickBubu?.(pick);
  };

  const onKeyActivity = () => resetInactivity();

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('keydown', onKeyActivity, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);

  const api: BubuApi = {
    triggerGreeting,
    triggerHappy,
    triggerSpin,
    triggerError,
    triggerSurprised,
    setThinking,
    coverEyes,
    uncoverEyes,
    setPeek,
    enterSleepy,
    wakeUp,
    resetInactivity,
    setHappyFace: (v: number) => {
      targetHappy = v;
    },
    setBlink,
    getMode: () => mode,
  };

  const oneShotReturnModes = new Set([
    'Bubu_Greeting',
    'Bubu_Happy_Bounce',
    'Bubu_Click_Spin',
    'Bubu_UncoverEyes',
    'Bubu_Error_Shake',
    'Bubu_Surprised',
  ]);

  loader.load(
    modelUrl,
    (gltf) => {
      if (disposed) return;
      bubuRoot = gltf.scene;
      scene.add(bubuRoot);

      bubuRoot.traverse((obj) => {
        if ((obj as THREE.Bone).isBone && obj.name === 'Body') {
          bodyBone = obj as THREE.Bone;
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          hitMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Eyelid_')) eyelidMeshes.push(mesh);
          if (
            mesh.name.startsWith('Bubu_Happy_Eye_') ||
            mesh.name.startsWith('Bubu_Mouth_Happy_') ||
            mesh.name.startsWith('Bubu_Cheek_')
          ) {
            happyShowMeshes.push(mesh);
          }
          if (
            mesh.name === 'Bubu_Eye_L' ||
            mesh.name === 'Bubu_Eye_R' ||
            mesh.name === 'Bubu_Eye_Highlight_L' ||
            mesh.name === 'Bubu_Eye_Highlight_R'
          ) {
            happyHideEyeMeshes.push(mesh);
          }
          if (mesh.name.startsWith('Bubu_Mouth_Smile')) defaultSmileMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Mouth_Oops')) oopsMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Mouth_Surprised')) surprisedMeshes.push(mesh);

          if (mesh.name === 'Bubu_Eye_L') {
            eyeL = mesh;
            eyeBaseL = mesh.position.clone();
          }
          if (mesh.name === 'Bubu_Eye_R') {
            eyeR = mesh;
            eyeBaseR = mesh.position.clone();
          }
        }
      });

      mixer = new THREE.AnimationMixer(bubuRoot);
      for (const clip of gltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
      }

      mixer.addEventListener('finished', (e) => {
        const clipName = (e as { action: THREE.AnimationAction }).action.getClip().name;
        if (oneShotReturnModes.has(clipName)) {
          enterIdle(0.3);
        } else if (clipName === 'Bubu_CoverEyes' && mode === 'covering') {
          setMode('covered');
        }
      });

      triggerGreeting('first-visit');
      mixer.update(0.01);
      renderer.render(scene, camera);

      if (!readyFired) {
        readyFired = true;
        onReady?.(api);
      }
    },
    undefined,
    () => {
      if (!disposed) onFallback?.();
    },
  );

  let isTabHidden = document.hidden;
  let isOffscreen = false;
  const isPaused = () => isTabHidden || isOffscreen;
  const clock = new THREE.Clock();

  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const wasPaused = isPaused();
            isOffscreen = !entries[0]?.isIntersecting;
            if (wasPaused && !isPaused()) clock.getDelta();
          },
          { threshold: 0.05 },
        )
      : null;
  observer?.observe(canvas);

  const onVisibility = () => {
    if (document.hidden) {
      isTabHidden = true;
    } else {
      isTabHidden = false;
      clock.getDelta();
      onTabReturn?.();
      if (actions.Bubu_Greeting && !eyesClosedForPassword && mode !== 'thinking') {
        triggerGreeting('tab-return');
      }
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const tiltEuler = new THREE.Euler();
  const tiltQuat = new THREE.Quaternion();
  let rafId = 0;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (isPaused()) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    mixer?.update(dt);

    const k = Math.min(1, dt * 11);
    happyAmount = THREE.MathUtils.lerp(happyAmount, targetHappy, k);
    oopsAmount = THREE.MathUtils.lerp(oopsAmount, targetOops, k);
    surprisedAmount = THREE.MathUtils.lerp(surprisedAmount, targetSurprised, k);
    applyFaceMorphs(happyAmount, oopsAmount, surprisedAmount);

    const targetCoverBlink = eyesClosedForPassword ? 1 : 0;
    if (eyesClosedForPassword || coverBlink > 0.001) {
      coverBlink = THREE.MathUtils.lerp(coverBlink, targetCoverBlink, Math.min(1, dt * 10));
      if (happyAmount < 0.1) setBlink(coverBlink, coverBlink);
    }

    const targetSleepyBlink = mode === 'sleepy' ? 0.52 : 0;
    if (mode === 'sleepy' || sleepyBlink > 0.001) {
      sleepyBlink = THREE.MathUtils.lerp(sleepyBlink, targetSleepyBlink, Math.min(1, dt * 4));
      if (!eyesClosedForPassword && happyAmount < 0.1 && mode !== 'idle') {
        setBlink(sleepyBlink, sleepyBlink);
      }
    }

    smoothLook.x = THREE.MathUtils.lerp(smoothLook.x, pointer.nx, Math.min(1, dt * 6));
    smoothLook.y = THREE.MathUtils.lerp(smoothLook.y, pointer.ny, Math.min(1, dt * 6));

    const eyeWeight =
      mode === 'idle' || mode === 'peeking' || mode === 'thinking'
        ? 1.0
        : mode === 'covering' || mode === 'covered' || mode === 'sleepy'
          ? 0.0
          : 0.25;

    if (eyeL && eyeBaseL) {
      eyeL.position.x = eyeBaseL.x + smoothLook.x * 0.022 * eyeWeight;
      eyeL.position.y = eyeBaseL.y + smoothLook.y * 0.018 * eyeWeight;
    }
    if (eyeR && eyeBaseR) {
      eyeR.position.x = eyeBaseR.x + smoothLook.x * 0.022 * eyeWeight;
      eyeR.position.y = eyeBaseR.y + smoothLook.y * 0.018 * eyeWeight;
    }

    if (bodyBone && mode !== 'spin' && !prefersReducedMotion) {
      const bw =
        mode === 'idle'
          ? 1.0
          : mode === 'hover'
            ? 0.85
            : mode === 'thinking'
              ? 0.45
              : mode === 'covering' || mode === 'covered' || mode === 'sleepy'
                ? 0.15
                : 0.35;
      tiltEuler.set(
        -smoothLook.y * 0.065 * bw,
        smoothLook.x * 0.14 * bw,
        -smoothLook.x * 0.04 * bw,
        'YXZ',
      );
      tiltQuat.setFromEuler(tiltEuler);
      bodyBone.quaternion.multiply(tiltQuat);
    }

    if (readyFired) {
      renderer.render(scene, camera);
    }
  };
  animate();

  return {
    ...api,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimers();
      resizeObserver?.disconnect();
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyActivity);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      document.removeEventListener('visibilitychange', onVisibility);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
