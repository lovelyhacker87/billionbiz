// BillionBiz Bubu — Interactive Three.js Mascot (v14)
// Direct TypeScript integration of new-assets/bubu-threejs-snippet.js
// Uses: bubu-opt.glb (Meshopt-compressed, 22 seamless clips, 40 meshes, 11 solid PBR materials, 0 textures)

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BUBU_MODEL_URL } from './bubuConstants';

export type BubuMode =
  | 'loading'
  | 'idle'
  | 'greeting'
  | 'stretch'
  | 'hover'
  | 'jump'
  | 'happy'
  | 'spin'
  | 'dance'
  | 'shy'
  | 'covering'
  | 'covered'
  | 'peeking'
  | 'uncovering'
  | 'error'
  | 'error-enter'
  | 'error-loop'
  | 'error-exit'
  | 'thinking'
  | 'sleep-enter'
  | 'sleep-loop'
  | 'sleepy'
  | 'wake'
  | 'surprised';

export type BubuPageContext =
  | 'normal'
  | 'email'
  | 'password'
  | 'password-peek'
  | 'loading'
  | 'thinking'
  | 'error'
  | 'success'
  | 'stretch'
  | 'sleepy';

export type BubuClickKind = 'jump' | 'happy' | 'spin' | 'dance' | 'surprised';

export interface BubuApi {
  setContext: (ctx?: BubuPageContext, opts?: { targetEl?: HTMLElement | null }) => void;
  triggerGreeting: (reason?: string) => void;
  triggerStretch: (reason?: string) => void;
  triggerJump: (reason?: string) => void;
  triggerHappy: (reason?: string) => void;
  triggerSpin: (reason?: string) => void;
  triggerDance: (reason?: string) => void;
  triggerShy: (reason?: string) => void;
  triggerError: (reason?: string) => void;
  clearError: (reason?: string) => void;
  triggerErrorShake: (reason?: string) => void;
  triggerSurprised: (reason?: string) => void;
  setThinking: (thinking: boolean) => void;
  coverEyes: () => void;
  uncoverEyes: () => void;
  setPeek: (peeking: boolean, opts?: { targetEl?: HTMLElement | null }) => void;
  enterSleepy: () => void;
  wakeUp: (reason?: string) => void;
  resetInactivity: () => void;
  lookAtElement: (el: HTMLElement | null) => void;
  setHappyFace: (v: number) => void;
  setBlink: (bL: number, bR?: number) => void;
  setReturnGreetingSuppressed: (suppressed: boolean) => void;
  resetToNormal: (opts?: { keepReturnSuppression?: boolean }) => void;
  getMode: () => BubuMode;
  getContext: () => BubuPageContext;
}

export interface BubuHandle extends BubuApi {
  dispose: () => void;
}

export interface MountBubuOptions {
  modelUrl?: string;
  greetingSpeed?: number;
  sleepyTimeoutMs?: number;
  awayMinMs?: number;
  respectReducedMotion?: boolean;
  faceCenterXFrac?: number;
  faceCenterYFrac?: number;
  cursorLookRadiusPx?: number;
  onStateChange?: ((mode: BubuMode, reason: string | null) => void) | null;
  onHoverChange?: ((hovered: boolean) => void) | null;
  onClickBubu?: ((kind: BubuClickKind) => void) | null;
  onTabReturn?: ((kind: 'tab' | 'window') => void) | null;
  onReady?: ((api: BubuApi) => void) | null;
  onFallback?: (() => void) | null;
}

function isMorphMesh(obj: THREE.Object3D): obj is THREE.Mesh {
  return (obj as THREE.Mesh).isMesh === true;
}

export function mountBubu(
  canvas: HTMLCanvasElement,
  {
    modelUrl = BUBU_MODEL_URL,
    greetingSpeed = 1.08,
    sleepyTimeoutMs = 20000,
    awayMinMs = 600,
    respectReducedMotion = true,
    faceCenterXFrac = 0.5,
    faceCenterYFrac = 0.5,
    cursorLookRadiusPx = 240,
    onStateChange = null,
    onHoverChange = null,
    onClickBubu = null,
    onTabReturn = null,
    onReady = null,
    onFallback = null,
  }: MountBubuOptions = {},
): BubuHandle {
  const prefersReducedMotion =
    respectReducedMotion &&
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    onFallback?.();
    const noop = () => {};
    return {
      setContext: noop,
      triggerGreeting: noop,
      triggerStretch: noop,
      triggerJump: noop,
      triggerHappy: noop,
      triggerSpin: noop,
      triggerDance: noop,
      triggerShy: noop,
      triggerError: noop,
      clearError: noop,
      triggerErrorShake: noop,
      triggerSurprised: noop,
      setThinking: noop,
      coverEyes: noop,
      uncoverEyes: noop,
      setPeek: noop,
      enterSleepy: noop,
      wakeUp: noop,
      resetInactivity: noop,
      lookAtElement: noop,
      setHappyFace: noop,
      setBlink: noop,
      setReturnGreetingSuppressed: noop,
      resetToNormal: noop,
      getMode: () => 'idle',
      getContext: () => 'normal',
      dispose: noop,
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.42;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x164c54, 0.52);
  const key = new THREE.DirectionalLight(0xffffff, 1.08);
  key.position.set(2.2, 3.0, 4.0);
  const fill = new THREE.DirectionalLight(0xf2f8ff, 0.46);
  fill.position.set(-3.5, 1.8, 3.2);
  const rim = new THREE.DirectionalLight(0xeefefe, 0.6);
  rim.position.set(-1.0, 2.5, -3.5);
  scene.add(hemi, key, fill, rim);

  // Generous headroom & side margin so jumping, spinning, waving & stretching NEVER clip the canvas!
  const camera = new THREE.PerspectiveCamera(
    32,
    (canvas.clientWidth || 380) / Math.max(1, canvas.clientHeight || 380),
    0.1,
    30,
  );
  camera.position.set(-0.08, 1.12, 6.25);
  camera.lookAt(-0.08, 1.1, 0);

  const resize = () => {
    const w = canvas.clientWidth || 380;
    const h = canvas.clientHeight || 380;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  window.addEventListener('resize', resize);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  let mixer: THREE.AnimationMixer | null = null;
  let bubuRoot: THREE.Object3D | null = null;
  const hitMeshes: THREE.Mesh[] = [];
  const actions: Record<string, THREE.AnimationAction> = {};
  let mode: BubuMode = 'loading';
  let currentContext: BubuPageContext = 'normal';
  let bodyBone: THREE.Bone | null = null;

  // Black outer eye centers (stationary — NEVER moved!)
  let eyeCenterL: THREE.Vector3 | null = null;
  let eyeCenterR: THREE.Vector3 | null = null;
  // Moving inner white highlight circles (ONLY these move inside the stationary black eyes!)
  let hiL: THREE.Object3D | null = null;
  let hiR: THREE.Object3D | null = null;
  let hiBaseL: THREE.Vector3 | null = null;
  let hiBaseR: THREE.Vector3 | null = null;

  const eyelidMeshes: THREE.Mesh[] = [];
  const happyShowMeshes: THREE.Mesh[] = [];
  const cheekMeshes: THREE.Mesh[] = [];
  const happyHideEyeMeshes: THREE.Mesh[] = [];
  const defaultSmileMeshes: THREE.Mesh[] = [];
  const oopsMeshes: THREE.Mesh[] = [];
  const surprisedMeshes: THREE.Mesh[] = [];
  const thinkMeshes: THREE.Mesh[] = [];
  const worriedMeshes: THREE.Mesh[] = [];

  let disposed = false;
  let hasDoneFirstGreet = false;
  let returnGreetingSuppressed = false;
  let lastHoverAt = 0;
  let awayAt = document.hidden ? performance.now() : 0;
  let windowBlurred = false;

  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  let flourishTimer: ReturnType<typeof setTimeout> | undefined;
  let sleepyTimer: ReturnType<typeof setTimeout> | undefined;

  let happyAmount = 0;
  let targetHappy = 0;
  let oopsAmount = 0;
  let targetOops = 0;
  let surprisedAmount = 0;
  let targetSurprised = 0;
  let thinkAmount = 0;
  let targetThink = 0;
  let worriedAmount = 0;
  let targetWorried = 0;

  let currentBlinkL = 0;
  let currentBlinkR = 0;
  let eyesClosedForPassword = false;
  let coverBlink = 0;
  let isHovered = false;
  let clickIndex = 0;
  const clickTimestamps: number[] = [];

  // Modes where baked glTF eyelid tracks own the eyelids (do NOT override with JS random blink)
  const isSleepMode = () =>
    mode === 'sleep-enter' || mode === 'sleep-loop' || mode === 'sleepy' || mode === 'wake';
  const isErrorMode = () =>
    mode === 'error-enter' || mode === 'error-loop' || mode === 'error-exit' || mode === 'error';
  const isPasswordMode = () =>
    mode === 'covering' || mode === 'covered' || mode === 'peeking' || mode === 'uncovering';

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

  const getMorph = (mesh: THREE.Mesh, name: string): number => {
    const idx = mesh.morphTargetDictionary?.[name];
    if (idx !== undefined && mesh.morphTargetInfluences) {
      return mesh.morphTargetInfluences[idx] ?? 0;
    }
    return 0;
  };

  const setBlink = (bL: number, bR = bL) => {
    currentBlinkL = bL;
    currentBlinkR = bR;
    const hideLidsForHappy = happyAmount > 0.15;
    for (const m of eyelidMeshes) {
      const b = m.name.endsWith('_L') ? bL : bR;
      m.visible = !hideLidsForHappy && b > 0.015;
      setMorph(m, 'Closed', b);
      setMorph(m, 'Half', Math.max(0, 1 - Math.abs(b - 0.5) * 2) * 0.35);
    }
    if (!hideLidsForHappy && Math.min(bL, bR) > 0.65) {
      if (hiL) hiL.visible = false;
      if (hiR) hiR.visible = false;
    } else if (!hideLidsForHappy) {
      if (hiL) hiL.visible = true;
      if (hiR) hiR.visible = true;
    }
  };

  // Sync eyelid visibility from baked glTF animation morph weights (for Sleep / Wake / Error_Loop)
  const syncBakedEyelidVisibility = () => {
    const hideLidsForHappy = happyAmount > 0.15;
    let closedL = 0;
    let closedR = 0;
    for (const m of eyelidMeshes) {
      if (hideLidsForHappy) {
        m.visible = false;
        continue;
      }
      const c = getMorph(m, 'Closed');
      const hf = getMorph(m, 'Half');
      m.visible = Math.max(c, hf) > 0.015;
      if (m.name.endsWith('_L')) closedL = Math.max(closedL, c);
      else if (m.name.endsWith('_R')) closedR = Math.max(closedR, c);
    }
    // Prevent eye highlight dots from poking through fully shut eyelids (Sleep_Loop, Wake start, etc.)
    if (!hideLidsForHappy) {
      if (hiL) hiL.visible = closedL < 0.65;
      if (hiR) hiR.visible = closedR < 0.65;
    }
  };

  const clearFaceTargets = () => {
    targetHappy = 0;
    targetOops = 0;
    targetSurprised = 0;
    targetThink = 0;
    targetWorried = 0;
  };

  const applyFaceMorphs = (
    happy: number,
    oops: number,
    surprised: number,
    think: number,
    worried: number,
  ) => {
    const h = THREE.MathUtils.clamp(happy, 0, 1);
    const o = THREE.MathUtils.clamp(oops, 0, 1);
    const s = THREE.MathUtils.clamp(surprised, 0, 1);
    const th = THREE.MathUtils.clamp(think, 0, 1);
    const w = THREE.MathUtils.clamp(worried, 0, 1);
    const hideSmile = Math.max(h, o, s, th, w);

    for (const m of happyShowMeshes) {
      m.visible = h > 0.02;
      setMorph(m, 'Happy', h);
    }
    for (const m of cheekMeshes) {
      m.visible = true;
      setMorph(m, 'Happy', h);
    }
    for (const m of happyHideEyeMeshes) {
      m.visible = h < 0.85;
      setMorph(m, 'Hide', h);
    }
    for (const m of defaultSmileMeshes) {
      m.visible = hideSmile < 0.85;
      setMorph(m, 'Hide', hideSmile);
    }
    for (const m of oopsMeshes) {
      m.visible = o > 0.02;
      setMorph(m, 'Oops', o);
    }
    for (const m of surprisedMeshes) {
      m.visible = s > 0.02;
      setMorph(m, 'Surprised', s);
    }
    for (const m of thinkMeshes) {
      m.visible = th > 0.02;
      setMorph(m, 'Think', th);
    }
    for (const m of worriedMeshes) {
      m.visible = w > 0.02;
      setMorph(m, 'Worried', w);
    }
  };

  const fadeOutExcept = (keepName: string, fadeSec = 0.24) => {
    for (const [k, a] of Object.entries(actions)) {
      if (k !== keepName) {
        if (a.isRunning()) a.fadeOut(fadeSec);
        else if (a.enabled) a.stop();
      }
    }
  };

  const clearTimers = () => {
    clearTimeout(blinkTimer);
    clearTimeout(flourishTimer);
    clearTimeout(sleepyTimer);
  };

  const scheduleSleepy = () => {
    clearTimeout(sleepyTimer);
    if (disposed || !sleepyTimeoutMs || sleepyTimeoutMs <= 0) return;
    sleepyTimer = setTimeout(() => {
      if (disposed) return;
      if (mode === 'idle' && !isHovered && !isPasswordMode() && !isErrorMode()) {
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
        if (mode !== 'idle' || targetHappy > 0.1 || eyesClosedForPassword || isSleepMode()) {
          scheduleBlink();
          return;
        }
        const doubleBlink = Math.random() < 0.22;
        const runSingle = (durMs: number, onDone?: () => void) => {
          const t0 = performance.now();
          const step = (now: number) => {
            if (
              disposed ||
              mode !== 'idle' ||
              eyesClosedForPassword ||
              targetHappy > 0.1 ||
              isSleepMode()
            ) {
              if (!eyesClosedForPassword && !isSleepMode() && mode !== 'error-loop') {
                setBlink(0, 0);
              }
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

  // Gentle idle breaks (Stretch / Shy Blush) — NEVER repeats Hi!
  const scheduleFlourish = () => {
    clearTimeout(flourishTimer);
    if (disposed || prefersReducedMotion) return;
    flourishTimer = setTimeout(
      () => {
        if (disposed) return;
        if (mode === 'idle' && !isHovered && !isErrorMode()) {
          if (Math.random() < 0.65 && actions.Bubu_Stretch) triggerStretch('flourish');
          else if (actions.Bubu_Shy_Blush) triggerShy('flourish');
          else scheduleFlourish();
        } else {
          scheduleFlourish();
        }
      },
      11000 + Math.random() * 6000,
    );
  };

  const enterIdle = (fadeSec = 0.28, reason: string | null = null) => {
    const idle = actions.Bubu_Idle;
    if (!idle) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    setBlink(0, 0);
    setMode('idle', reason);
    fadeOutExcept('Bubu_Idle', fadeSec);
    if (!idle.isRunning()) idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY);
    idle.setEffectiveWeight(1).fadeIn(fadeSec).play();
    scheduleBlink();
    scheduleFlourish();
    scheduleSleepy();
  };

  const enterSleepy = () => {
    if (isSleepMode() || isPasswordMode() || mode === 'thinking' || isErrorMode()) return;
    clearTimers();
    clearFaceTargets();
    eyesClosedForPassword = false;

    const enter = actions.Bubu_Sleep_Enter;
    const loop = actions.Bubu_Sleep_Loop;
    const legacy = actions.Bubu_Sleepy;

    if (enter && loop) {
      setMode('sleep-enter', 'sleep');
      fadeOutExcept('Bubu_Sleep_Enter', 0.35);
      enter.stop();
      enter.reset().setLoop(THREE.LoopOnce, 1);
      enter.clampWhenFinished = true;
      enter.setEffectiveWeight(1).fadeIn(0.35).play();
    } else if (legacy) {
      setMode('sleepy', 'sleep');
      fadeOutExcept('Bubu_Sleepy', 0.42);
      legacy
        .reset()
        .setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
        .setEffectiveWeight(1)
        .fadeIn(0.42)
        .play();
    }
  };

  const enterSleepLoop = () => {
    const loop = actions.Bubu_Sleep_Loop;
    if (!loop) return;
    clearTimers();
    clearFaceTargets();
    setMode('sleep-loop');
    fadeOutExcept('Bubu_Sleep_Loop', 0.22);
    loop
      .reset()
      .setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
      .setEffectiveWeight(1)
      .fadeIn(0.22)
      .play();
  };

  const wakeUp = (reason = 'wake') => {
    if (mode === 'sleep-enter' || mode === 'sleep-loop') {
      const wake = actions.Bubu_Wake;
      if (wake) {
        clearTimers();
        clearFaceTargets();
        setMode('wake', reason);
        fadeOutExcept('Bubu_Wake', 0.2);
        wake.stop();
        wake.reset().setLoop(THREE.LoopOnce, 1);
        wake.clampWhenFinished = true;
        wake.setEffectiveWeight(1).fadeIn(0.2).play();
      } else {
        enterIdle(0.28, reason);
      }
    } else if (mode === 'sleepy') {
      enterIdle(0.28, reason);
    } else if (mode === 'idle') {
      scheduleSleepy();
    }
  };

  const resetInactivity = () => {
    if (mode === 'sleep-loop' || mode === 'sleepy') wakeUp('activity');
    else if (mode === 'idle') scheduleSleepy();
  };

  let lastMoveX = -1;
  let lastMoveY = -1;

  const playOneShot = (
    clipName: string,
    nextMode: BubuMode,
    {
      timeScale = 1.0,
      fadeIn = 0.14,
      fadeOut = 0.16,
      happy = 0,
      oops = 0,
      surprised = 0,
      think = 0,
      worried = 0,
      reason = null,
      restart = true,
      fallback = null,
    }: {
      timeScale?: number;
      fadeIn?: number;
      fadeOut?: number;
      happy?: number;
      oops?: number;
      surprised?: number;
      think?: number;
      worried?: number;
      reason?: string | null;
      restart?: boolean;
      fallback?: (() => void) | null;
    } = {},
  ) => {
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
    targetThink = think;
    targetWorried = worried;
    setMode(nextMode, reason);
    fadeOutExcept(clipName, fadeOut);
    if (restart) act.stop();
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.timeScale = timeScale;
    act.setEffectiveWeight(1);
    act.fadeIn(fadeIn).play();
  };

  const enterHover = () => {
    if (isSleepMode()) return;
    if (mode !== 'idle') return;
    const now = performance.now();
    if (now - lastHoverAt < 650) return;
    lastHoverAt = now;
    playOneShot('Bubu_Hover_React', 'hover', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.2,
      happy: 1,
      reason: 'hover',
    });
  };

  const leaveHover = () => {
    if (mode === 'idle') scheduleSleepy();
  };

  // Greeting ONLY plays on first visit & tab/window return (or explicit manual call)
  const triggerGreeting = (reason = 'manual') => {
    if (reason === 'first-visit') {
      if (hasDoneFirstGreet) return;
      hasDoneFirstGreet = true;
    }
    playOneShot('Bubu_Greeting', 'greeting', {
      timeScale: greetingSpeed,
      fadeIn: 0.16,
      fadeOut: 0.2,
      happy: 1,
      reason,
    });
  };

  const triggerStretch = (reason = 'stretch') => {
    playOneShot('Bubu_Stretch', 'stretch', {
      timeScale: 1.0,
      fadeIn: 0.22,
      fadeOut: 0.24,
      happy: 0.25,
      reason,
      restart: true,
      fallback: () => triggerShy(reason),
    });
  };

  const triggerJump = (reason = 'click') => {
    playOneShot('Bubu_Click_Jump', 'jump', {
      timeScale: 1.0,
      fadeIn: 0.1,
      fadeOut: 0.12,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerHappy = (reason = 'manual') => {
    playOneShot('Bubu_Happy_Bounce', 'happy', {
      timeScale: 1.02,
      fadeIn: 0.1,
      fadeOut: 0.12,
      happy: 1,
      reason,
      restart: true,
    });
  };

  const triggerSpin = (reason = 'manual') => {
    if (prefersReducedMotion) {
      triggerJump(reason);
      return;
    }
    playOneShot('Bubu_Click_Spin', 'spin', {
      timeScale: 1.0,
      fadeIn: 0.1,
      fadeOut: 0.12,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerJump(reason),
    });
  };

  const triggerDance = (reason = 'click') => {
    playOneShot('Bubu_Dance_Wiggle', 'dance', {
      timeScale: 1.0,
      fadeIn: 0.1,
      fadeOut: 0.12,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerShy = (reason = 'flourish') => {
    playOneShot('Bubu_Shy_Blush', 'shy', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.22,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  // Persistent error: plays Enter ONCE, then holds worried Loop until clearError() is called!
  const triggerError = (reason = 'error') => {
    if (mode === 'error-enter' || mode === 'error-loop') return; // Do NOT replay shocked reaction!
    const enter = actions.Bubu_Error_Enter;
    const loop = actions.Bubu_Error_Loop;
    if (enter && loop) {
      playOneShot('Bubu_Error_Enter', 'error-enter', {
        timeScale: 1.0,
        fadeIn: 0.16,
        fadeOut: 0.18,
        worried: 1,
        reason,
        restart: true,
      });
    } else {
      playOneShot('Bubu_Error_Shake', 'error', {
        timeScale: prefersReducedMotion ? 0.85 : 1.05,
        fadeIn: 0.12,
        fadeOut: 0.15,
        oops: 1,
        reason,
        restart: true,
      });
    }
  };

  const enterErrorLoop = () => {
    const loop = actions.Bubu_Error_Loop;
    if (!loop) return;
    clearTimers();
    clearFaceTargets();
    targetWorried = 1;
    setMode('error-loop');
    fadeOutExcept('Bubu_Error_Loop', 0.2);
    loop
      .reset()
      .setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
      .setEffectiveWeight(1)
      .fadeIn(0.2)
      .play();
  };

  // Call when the user changes/edits the invalid input field!
  const clearError = (reason = 'input-changed') => {
    if (mode === 'error-enter' || mode === 'error-loop') {
      const exit = actions.Bubu_Error_Exit;
      if (exit) {
        playOneShot('Bubu_Error_Exit', 'error-exit', {
          timeScale: 1.0,
          fadeIn: 0.18,
          fadeOut: 0.2,
          worried: 0,
          reason,
          restart: true,
        });
      } else {
        enterIdle(0.28, reason);
      }
    } else if (mode === 'error') {
      enterIdle(0.28, reason);
    }
  };

  const triggerErrorShake = (reason = 'error-shake') => {
    playOneShot('Bubu_Error_Shake', 'error', {
      timeScale: prefersReducedMotion ? 0.85 : 1.05,
      fadeIn: 0.12,
      fadeOut: 0.15,
      oops: 1,
      reason,
      restart: true,
    });
  };

  const triggerSurprised = (reason = 'surprised') => {
    playOneShot('Bubu_Surprised', 'surprised', {
      timeScale: 1.05,
      fadeIn: 0.08,
      fadeOut: 0.1,
      surprised: 1,
      reason,
      restart: true,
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
      targetThink = 1;
      setMode('thinking');
      if (think) {
        fadeOutExcept('Bubu_Thinking', 0.25);
        think
          .reset()
          .setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
          .setEffectiveWeight(1)
          .fadeIn(0.25)
          .play();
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
    fadeOutExcept('Bubu_CoverEyes', 0.2);
    cov.stop();
    cov.reset().setLoop(THREE.LoopOnce, 1);
    cov.clampWhenFinished = true;
    cov.timeScale = 1.15;
    cov.setEffectiveWeight(1).fadeIn(0.18).play();
  };

  const uncoverEyes = () => {
    const uncov = actions.Bubu_UncoverEyes;
    if (!uncov || (mode !== 'covering' && mode !== 'covered' && mode !== 'peeking')) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    setMode('uncovering');
    fadeOutExcept('Bubu_UncoverEyes', 0.2);
    uncov.stop();
    uncov.reset().setLoop(THREE.LoopOnce, 1);
    uncov.clampWhenFinished = true;
    uncov.timeScale = 1.15;
    uncov.setEffectiveWeight(1).fadeIn(0.18).play();
  };

  const setPeek = (
    peeking: boolean,
    { targetEl = null }: { targetEl?: HTMLElement | null } = {},
  ) => {
    const peek = actions.Bubu_Peek;
    if (!peek || (mode !== 'covering' && mode !== 'covered' && mode !== 'peeking')) return;
    if (peeking) {
      eyesClosedForPassword = false;
      clearFaceTargets();
      setMode('peeking');
      if (targetEl) lookAtElement(targetEl);
      fadeOutExcept('Bubu_Peek', 0.18);
      peek.stop();
      peek.reset().setLoop(THREE.LoopOnce, 1);
      peek.clampWhenFinished = true;
      peek.timeScale = 1.15;
      peek.setEffectiveWeight(1).fadeIn(0.16).play();
    } else if (actions.Bubu_CoverEyes) {
      eyesClosedForPassword = true;
      clearFaceTargets();
      setMode('covered');
      fadeOutExcept('Bubu_CoverEyes', 0.18);
      const cov = actions.Bubu_CoverEyes;
      cov.reset();
      cov.time = cov.getClip().duration;
      cov.setLoop(THREE.LoopOnce, 1);
      cov.clampWhenFinished = true;
      cov.setEffectiveWeight(1).fadeIn(0.18).play();
    }
  };

  const resetToNormal = ({ keepReturnSuppression = false } = {}) => {
    if (!keepReturnSuppression) returnGreetingSuppressed = false;
    currentContext = 'normal';
    clearTimers();
    for (const a of Object.values(actions)) a.stop();
    eyesClosedForPassword = false;
    coverBlink = 0;
    happyAmount = 0;
    oopsAmount = 0;
    surprisedAmount = 0;
    thinkAmount = 0;
    worriedAmount = 0;
    clearFaceTargets();
    applyFaceMorphs(0, 0, 0, 0, 0);
    setBlink(0, 0);
    enterIdle(0);
  };

  const setContext = (
    ctx: BubuPageContext = 'normal',
    { targetEl = null }: { targetEl?: HTMLElement | null } = {},
  ) => {
    currentContext = ctx;
    if (ctx === 'normal') {
      if (isPasswordMode()) uncoverEyes();
      else if (isErrorMode()) clearError('normal');
      else if (mode === 'thinking') setThinking(false);
      else if (isSleepMode()) wakeUp('normal');
      else enterIdle(0.28, 'normal');
    } else if (ctx === 'email') {
      if (isPasswordMode()) uncoverEyes();
      else if (isErrorMode()) clearError('email');
      else if (mode === 'thinking') setThinking(false);
      else if (isSleepMode()) wakeUp('activity');
      resetInactivity();
      if (targetEl) lookAtElement(targetEl);
    } else if (ctx === 'password') {
      if (isErrorMode()) clearError('password');
      if (isSleepMode()) wakeUp('password');
      coverEyes();
    } else if (ctx === 'password-peek') {
      if (!isPasswordMode()) coverEyes();
      setPeek(true, { targetEl });
    } else if (ctx === 'loading' || ctx === 'thinking') {
      setThinking(true);
    } else if (ctx === 'error') {
      setThinking(false);
      triggerError('error');
    } else if (ctx === 'success') {
      setThinking(false);
      clearError('success');
      triggerSpin('success');
    } else if (ctx === 'stretch') {
      triggerStretch('context');
    } else if (ctx === 'sleepy') {
      enterSleepy();
    }
  };

  const raycaster = new THREE.Raycaster();
  const ndcCanvas = new THREE.Vector2();
  const pointer = { nx: 0, ny: 0, active: false };
  const smoothLook = { x: 0, y: 0 };
  const smoothHi = { x: 0, y: 0 };
  let eyeBlend = 0;
  let lastCursorX = -1;
  let lastCursorY = -1;
  let cursorIdleTimer: ReturnType<typeof setTimeout> | undefined;
  let clickCooldownTimer: ReturnType<typeof setTimeout> | undefined;
  let clickCooldownUntil = 0;
  const CURSOR_RECENTER_MS = 5000;
  const RAPID_CLICK_COUNT = 5;
  const RAPID_CLICK_WINDOW_MS = 2000;
  const CLICK_COOLDOWN_MS = 1000;

  const scheduleCursorRecenter = () => {
    clearTimeout(cursorIdleTimer);
    if (disposed) return;
    cursorIdleTimer = setTimeout(() => {
      if (disposed) return;
      pointer.nx = 0;
      pointer.ny = 0;
      pointer.active = false;
    }, CURSOR_RECENTER_MS);
  };

  const updateLookFromClient = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const faceX = rect.left + rect.width * faceCenterXFrac;
    const faceY = rect.top + rect.height * faceCenterYFrac;
    const dx = clientX - faceX;
    const dy = -(clientY - faceY);
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-4) {
      pointer.nx = 0;
      pointer.ny = 0;
      pointer.active = false;
      clearTimeout(cursorIdleTimer);
      clearTimeout(clickCooldownTimer);
      return;
    }
    const mag = Math.tanh(dist / cursorLookRadiusPx);
    pointer.nx = (dx / dist) * mag;
    pointer.ny = (dy / dist) * mag;
    pointer.active = true;
    scheduleCursorRecenter();
  };

  const lookAtElement = (el: HTMLElement | null) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    updateLookFromClient(r.left + r.width * 0.5, r.top + r.height * 0.5);
  };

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
    // Only update tracking when cursor coordinates actually change so synthetic
    // reflow events never defeat the 5s cursor-inactivity recenter timer.
    const cursorMoved = lastCursorX < 0 || e.clientX !== lastCursorX || e.clientY !== lastCursorY;
    if (cursorMoved) {
      lastCursorX = e.clientX;
      lastCursorY = e.clientY;
      updateLookFromClient(e.clientX, e.clientY);
    }
    // Only count intentional movement (ignore 0px jitter / synthetic reflow pointermove).
    // Never wake Bubu from sleep on passive pointermove — wait for explicit user interaction.
    const moved = lastMoveX < 0 || Math.hypot(e.clientX - lastMoveX, e.clientY - lastMoveY) >= 8;
    if (moved) {
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      if (mode === 'idle') scheduleSleepy();
    }
    const over = hitTest(e.clientX, e.clientY);
    const inClickCooldown = performance.now() < clickCooldownUntil;
    canvas.style.cursor = over && !inClickCooldown ? 'pointer' : 'default';
    if (isSleepMode()) return;
    if (over !== isHovered) {
      isHovered = over;
      onHoverChange?.(over);
      if (over) enterHover();
      else leaveHover();
    }
  };

  const onPointerLeaveWindow = () => {
    clearTimeout(cursorIdleTimer);
    pointer.nx = 0;
    pointer.ny = 0;
    pointer.active = false;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!hitTest(e.clientX, e.clientY)) return;
    const now = performance.now();
    if (now < clickCooldownUntil) return;
    if (isPasswordMode() || mode === 'thinking' || isErrorMode()) return;
    if (isSleepMode()) {
      wakeUp('click');
      return;
    }
    clickTimestamps.push(now);
    while (clickTimestamps.length && now - clickTimestamps[0]! > RAPID_CLICK_WINDOW_MS) {
      clickTimestamps.shift();
    }
    if (clickTimestamps.length >= RAPID_CLICK_COUNT) {
      clickTimestamps.length = 0;
      clickCooldownUntil = now + CLICK_COOLDOWN_MS;
      canvas.style.cursor = 'default';
      clearTimeout(clickCooldownTimer);
      clickCooldownTimer = setTimeout(() => {
        if (!disposed && isHovered && !isSleepMode()) canvas.style.cursor = 'pointer';
      }, CLICK_COOLDOWN_MS);
      triggerSurprised('rapid-click');
      onClickBubu?.('surprised');
      return;
    }
    const cycle: Array<'jump' | 'happy' | 'spin' | 'dance'> = ['jump', 'happy', 'spin', 'dance'];
    const kind = cycle[clickIndex++ % cycle.length]!;
    if (kind === 'jump') triggerJump('click');
    else if (kind === 'happy') triggerHappy('click');
    else if (kind === 'spin') triggerSpin('click');
    else triggerDance('click');
    onClickBubu?.(kind);
  };

  const onUserActivity = () => {
    if (mode === 'sleep-loop' || mode === 'sleepy') wakeUp('activity');
    else if (mode === 'idle') scheduleSleepy();
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeaveWindow);
  window.addEventListener('keydown', onUserActivity, { passive: true });
  window.addEventListener('pointerdown', onUserActivity, { passive: true });
  window.addEventListener('touchstart', onUserActivity, { passive: true });
  window.addEventListener('wheel', onUserActivity, { passive: true });
  window.addEventListener('focusin', onUserActivity, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);

  const api: BubuApi = {
    setContext,
    triggerGreeting,
    triggerStretch,
    triggerJump,
    triggerHappy,
    triggerSpin,
    triggerDance,
    triggerShy,
    triggerError,
    clearError,
    triggerErrorShake,
    triggerSurprised,
    setThinking,
    coverEyes,
    uncoverEyes,
    setPeek,
    enterSleepy,
    wakeUp,
    resetInactivity,
    lookAtElement,
    setHappyFace: (v: number) => {
      targetHappy = v;
    },
    setBlink,
    setReturnGreetingSuppressed: (suppressed: boolean) => {
      returnGreetingSuppressed = suppressed;
    },
    resetToNormal,
    getMode: () => mode,
    getContext: () => currentContext,
  };

  const oneShotReturnClips = new Set([
    'Bubu_Greeting',
    'Bubu_Stretch',
    'Bubu_Hover_React',
    'Bubu_Click_Jump',
    'Bubu_Happy_Bounce',
    'Bubu_Click_Spin',
    'Bubu_Dance_Wiggle',
    'Bubu_Shy_Blush',
    'Bubu_UncoverEyes',
    'Bubu_Error_Shake',
    'Bubu_Error_Exit',
    'Bubu_Surprised',
    'Bubu_Wake',
  ]);

  loader.load(
    modelUrl,
    (gltf) => {
      if (disposed) return;
      bubuRoot = gltf.scene;
      scene.add(bubuRoot);

      // Restore exact v13 linear PBR baseColorFactor values (v14 export dropped baseColorFactor on 6 materials
      // and assigned Bubu_Hair_Middle_Green to MAT_Bubu_Yellow instead of MAT_Bubu_Green_Hair).
      const MATERIAL_LINEAR_COLORS: Record<string, [number, number, number]> = {
        MAT_Bubu_Teal: [0.004024717025458813, 0.1441284716129303, 0.18782077729701996],
        MAT_Bubu_White_Glove: [0.9301108717918396, 0.9301108717918396, 0.9130986332893372],
        MAT_Bubu_Yellow: [0.9130986332893372, 0.4910208582878113, 0.061246052384376526],
        MAT_Bubu_Green_Shoe: [0.16202937066555023, 0.5028864741325378, 0.02955683507025242],
        MAT_Bubu_Green_Hair: [0.14702726900577545, 0.40724021196365356, 0.0423114113509655],
        MAT_Bubu_Cheek: [0.9386857151985168, 0.6239603757858276, 0.31854677200317383],
        MAT_Bubu_White_Face: [0.9301108717918396, 0.9301108717918396, 0.9130986332893372],
      };

      bubuRoot.traverse((obj) => {
        if (isMorphMesh(obj) && obj.material && !Array.isArray(obj.material)) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          if (obj.name.startsWith('Bubu_Hair_Middle_Green')) {
            const greenMat = mat.clone();
            const [r, g, b] = MATERIAL_LINEAR_COLORS.MAT_Bubu_Green_Hair!;
            greenMat.color.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
            greenMat.name = 'MAT_Bubu_Green_Hair';
            obj.material = greenMat;
          } else {
            const linear = MATERIAL_LINEAR_COLORS[mat.name];
            if (linear) {
              mat.color.setRGB(linear[0], linear[1], linear[2], THREE.LinearSRGBColorSpace);
            }
          }
        }
        if ((obj as THREE.Bone).isBone && obj.name === 'Body') bodyBone = obj as THREE.Bone;
        if (obj.name === 'Bubu_Eye_L') {
          eyeCenterL = obj.position.clone();
          obj.traverse((ch) => {
            if (isMorphMesh(ch)) {
              ch.renderOrder = 2;
              if (ch.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(ch);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_R') {
          eyeCenterR = obj.position.clone();
          obj.traverse((ch) => {
            if (isMorphMesh(ch)) {
              ch.renderOrder = 2;
              if (ch.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(ch);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_Highlight_L') {
          hiL = obj;
          hiBaseL = obj.position.clone();
          obj.traverse((ch) => {
            if (isMorphMesh(ch)) {
              ch.renderOrder = 4;
              if (ch.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(ch);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_Highlight_R') {
          hiR = obj;
          hiBaseR = obj.position.clone();
          obj.traverse((ch) => {
            if (isMorphMesh(ch)) {
              ch.renderOrder = 4;
              if (ch.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(ch);
            }
          });
        }
        if (isMorphMesh(obj)) {
          hitMeshes.push(obj);
          if (obj.name.startsWith('Bubu_Eyelid_')) {
            obj.renderOrder = 5;
            obj.visible = false;
            eyelidMeshes.push(obj);
          }
          if (obj.name.startsWith('Bubu_Happy_Eye_') || obj.name.startsWith('Bubu_Mouth_Happy_')) {
            obj.visible = false;
            happyShowMeshes.push(obj);
          }
          if (obj.name.startsWith('Bubu_Cheek_')) cheekMeshes.push(obj);
          if (obj.name.startsWith('Bubu_Mouth_Smile')) defaultSmileMeshes.push(obj);
          if (obj.name.startsWith('Bubu_Mouth_Oops')) {
            obj.visible = false;
            oopsMeshes.push(obj);
          }
          if (obj.name.startsWith('Bubu_Mouth_Surprised')) {
            obj.visible = false;
            surprisedMeshes.push(obj);
          }
          if (obj.name.startsWith('Bubu_Mouth_Think')) {
            obj.visible = false;
            thinkMeshes.push(obj);
          }
          if (obj.name.startsWith('Bubu_Mouth_Worried')) {
            obj.visible = false;
            worriedMeshes.push(obj);
          }
        }
      });

      mixer = new THREE.AnimationMixer(bubuRoot);
      // v14 GLB baked stale constant Closed=1 eyelid morph weights on non-sleep clips
      // (Bubu_Idle, Bubu_Greeting, Bubu_Hover_React, Bubu_Peek, etc.). Strip those tracks so
      // Bubu never looks asleep on first visit or idle; JS handles blinks & password cover cleanly.
      const BAKED_EYELID_CLIPS = new Set([
        'Bubu_Sleep_Enter',
        'Bubu_Sleep_Loop',
        'Bubu_Wake',
        'Bubu_Error_Enter',
        'Bubu_Error_Loop',
        'Bubu_Error_Shake',
      ]);
      for (const clip of gltf.animations) {
        if (!BAKED_EYELID_CLIPS.has(clip.name)) {
          clip.tracks = clip.tracks.filter((t) => !/Bubu_Eyelid_/.test(t.name));
        }
        actions[clip.name] = mixer.clipAction(clip);
      }

      mixer.addEventListener('finished', (e) => {
        const clipName = e.action.getClip().name;
        if (clipName === 'Bubu_Sleep_Enter' && mode === 'sleep-enter') {
          enterSleepLoop();
        } else if (clipName === 'Bubu_Error_Enter' && mode === 'error-enter') {
          enterErrorLoop();
        } else if (oneShotReturnClips.has(clipName)) {
          enterIdle(0.22);
        } else if (clipName === 'Bubu_CoverEyes' && mode === 'covering') {
          setMode('covered');
        }
      });

      applyFaceMorphs(0, 0, 0, 0, 0);
      setBlink(0, 0);
      triggerGreeting('first-visit');
      onReady?.(api);
    },
    undefined,
    () => {
      if (!disposed) onFallback?.();
    },
  );

  let isTabHidden = document.hidden;
  let isOffscreen = false;
  const isPaused = () => isTabHidden || isOffscreen;
  const markAway = () => {
    if (!awayAt) awayAt = performance.now();
  };
  const handleReturn = (kind: 'tab' | 'window') => {
    const awayMs = awayAt ? performance.now() - awayAt : 0;
    awayAt = 0;
    if (
      awayMs >= awayMinMs &&
      actions.Bubu_Greeting &&
      !returnGreetingSuppressed &&
      !isPasswordMode() &&
      !isSleepMode() &&
      mode !== 'thinking' &&
      !isErrorMode()
    ) {
      onTabReturn?.(kind);
      triggerGreeting('tab-return');
    }
  };

  let lastFrameMs = performance.now();
  const sampleDelta = () => {
    const now = performance.now();
    const dt = (now - lastFrameMs) / 1000;
    lastFrameMs = now;
    return Math.min(Math.max(dt, 0), 0.05);
  };

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        const wasPaused = isPaused();
        isOffscreen = !entries[0]?.isIntersecting;
        if (wasPaused && !isPaused()) sampleDelta();
      },
      { threshold: 0.05 },
    );
    observer.observe(canvas);
  }

  const onVisibility = () => {
    if (document.hidden) {
      isTabHidden = true;
      markAway();
    } else {
      isTabHidden = false;
      windowBlurred = false;
      sampleDelta();
      handleReturn('tab');
    }
  };
  const onWindowBlur = () => {
    windowBlurred = true;
    markAway();
  };
  const onWindowFocus = () => {
    if (!windowBlurred) return;
    windowBlurred = false;
    if (!document.hidden) {
      sampleDelta();
      handleReturn('window');
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('focus', onWindowFocus);

  const tiltEuler = new THREE.Euler();
  const tiltQuat = new THREE.Quaternion();
  let rafId = 0;

  // Safe elliptical clamp matching Blender v3 Bubu_Eye_Target drivers!
  const MAX_DX = 0.05;
  const MAX_DY = 0.074;
  const clampEllipse = (dx: number, dy: number): [number, number] => {
    const n = Math.hypot(dx / MAX_DX, dy / MAX_DY);
    return n > 1 ? [dx / n, dy / n] : [dx, dy];
  };

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (isPaused()) return;

    const dt = sampleDelta();
    mixer?.update(dt);

    const k = Math.min(1, dt * 12);
    happyAmount = THREE.MathUtils.lerp(happyAmount, targetHappy, k);
    oopsAmount = THREE.MathUtils.lerp(oopsAmount, targetOops, k);
    surprisedAmount = THREE.MathUtils.lerp(surprisedAmount, targetSurprised, k);
    thinkAmount = THREE.MathUtils.lerp(thinkAmount, targetThink, k);
    worriedAmount = THREE.MathUtils.lerp(worriedAmount, targetWorried, k);
    applyFaceMorphs(happyAmount, oopsAmount, surprisedAmount, thinkAmount, worriedAmount);

    // Password cover overrides lids smoothly; Sleep/Wake/Error_Loop use baked Blender eyelid morph tracks!
    const targetCoverBlink = eyesClosedForPassword ? 1 : 0;
    if (eyesClosedForPassword || coverBlink > 0.001) {
      coverBlink = THREE.MathUtils.lerp(coverBlink, targetCoverBlink, Math.min(1, dt * 10));
      if (happyAmount < 0.1) setBlink(coverBlink, coverBlink);
    } else if (
      isSleepMode() ||
      mode === 'error-loop' ||
      mode === 'error-enter' ||
      mode === 'error'
    ) {
      syncBakedEyelidVisibility();
    } else if (mode === 'idle' && (currentBlinkL > 0.001 || currentBlinkR > 0.001)) {
      // Re-apply active JS random blink over mixer update
      setBlink(currentBlinkL, currentBlinkR);
    } else {
      // Keep eyelids strictly open in all non-sleep / non-error / non-password modes
      setBlink(0, 0);
    }

    const isActivelyTracking = pointer.active || mode === 'thinking';
    // Frame-rate independent exponential smoothing: responsive when tracking,
    // calm smooth return to centre after 5s of cursor inactivity (zero snap/jitter).
    const lookLerp = 1 - Math.exp(-(isActivelyTracking ? 9.0 : 3.2) * dt);
    // In thinking mode, bias default gaze softly up-right if pointer isn't actively steering
    const targetNx = mode === 'thinking' && !pointer.active ? 0.45 : pointer.nx;
    const targetNy = mode === 'thinking' && !pointer.active ? 0.55 : pointer.ny;
    smoothLook.x = THREE.MathUtils.lerp(smoothLook.x, targetNx, lookLerp);
    smoothLook.y = THREE.MathUtils.lerp(smoothLook.y, targetNy, lookLerp);

    const eyeWeight = isSleepMode()
      ? 0.0
      : mode === 'idle' || mode === 'peeking' || mode === 'thinking' || mode === 'error-loop'
        ? 1.0
        : isPasswordMode()
          ? 0.0
          : 0.45;

    // STATIONARY BLACK OUTER EYES (Bubu_Eye_L / Bubu_Eye_R are NEVER moved!).
    // ONLY the inner white round highlights move smoothly inside the safe ellipse!
    const targetBlend = isActivelyTracking && eyeWeight > 0 ? eyeWeight : 0;
    eyeBlend = THREE.MathUtils.lerp(eyeBlend, targetBlend, lookLerp);
    const tOffX = smoothLook.x * MAX_DX;
    const tOffY = smoothLook.y * MAX_DY;
    smoothHi.x = THREE.MathUtils.lerp(smoothHi.x, tOffX, lookLerp);
    smoothHi.y = THREE.MathUtils.lerp(smoothHi.y, tOffY, lookLerp);

    if (hiL && hiBaseL && eyeCenterL) {
      const [clx, cly] = clampEllipse(
        hiBaseL.x - eyeCenterL.x + smoothHi.x * 0.95,
        hiBaseL.y - eyeCenterL.y + smoothHi.y * 0.95,
      );
      hiL.position.x = THREE.MathUtils.lerp(hiBaseL.x, eyeCenterL.x + clx, eyeBlend);
      hiL.position.y = THREE.MathUtils.lerp(hiBaseL.y, eyeCenterL.y + cly, eyeBlend);
    }
    if (hiR && hiBaseR && eyeCenterR) {
      const [crx, cry] = clampEllipse(
        hiBaseR.x - eyeCenterR.x + smoothHi.x * 0.95,
        hiBaseR.y - eyeCenterR.y + smoothHi.y * 0.95,
      );
      hiR.position.x = THREE.MathUtils.lerp(hiBaseR.x, eyeCenterR.x + crx, eyeBlend);
      hiR.position.y = THREE.MathUtils.lerp(hiBaseR.y, eyeCenterR.y + cry, eyeBlend);
    }

    // Stronger, smoother whole-body yaw/pitch/roll toward cursor (legs + shoes move seamlessly with Body!).
    // Tracks cursor across the full page INCLUDING above Bubu and directly over Bubu!
    // Strictly OFF during password mode, sleeping, spinning, and jumping!
    if (
      bodyBone &&
      !prefersReducedMotion &&
      !isPasswordMode() &&
      !isSleepMode() &&
      mode !== 'spin' &&
      mode !== 'jump'
    ) {
      const bw =
        mode === 'idle'
          ? 1.0
          : mode === 'hover'
            ? 0.75
            : mode === 'thinking'
              ? 0.35
              : mode === 'error-loop'
                ? 0.25
                : 0.15;
      tiltEuler.set(
        -smoothLook.y * 0.115 * bw,
        smoothLook.x * 0.24 * bw,
        -smoothLook.x * 0.055 * bw,
        'YXZ',
      );
      tiltQuat.setFromEuler(tiltEuler);
      bodyBone.quaternion.multiply(tiltQuat);
    }

    renderer.render(scene, camera);
  };
  animate();

  return {
    ...api,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimers();
      clearTimeout(cursorIdleTimer);
      clearTimeout(clickCooldownTimer);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeaveWindow);
      window.removeEventListener('keydown', onUserActivity);
      window.removeEventListener('pointerdown', onUserActivity);
      window.removeEventListener('touchstart', onUserActivity);
      window.removeEventListener('wheel', onUserActivity);
      window.removeEventListener('focusin', onUserActivity);
      canvas.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      envTex?.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
