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
  | 'surprised'
  | 'dragging'
  | 'landing'
  | 'running-back';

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
  hitTestClient: (clientX: number, clientY: number) => boolean;
  startDrag: () => void;
  setDragTilt: (tiltRad: number) => void;
  playLand: () => void;
  startRunBack: (initialTimeScale?: number) => void;
  setRunTimeScale: (scale: number) => void;
  setRunYaw: (yawRad: number) => void;
  finishRunHome: (reason?: string) => void;
  triggerClickReaction: () => void;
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
  disableTabReturnGreeting?: boolean;
  disableClickReaction?: boolean;
  respectReducedMotion?: boolean;
  faceCenterXFrac?: number;
  faceCenterYFrac?: number;
  cursorLookRadiusPx?: number;
  onStateChange?: ((mode: BubuMode, reason: string | null) => void) | null;
  onHoverChange?: ((hovered: boolean) => void) | null;
  onClickBubu?: ((kind: BubuClickKind) => void) | null;
  onTabReturn?: ((kind: 'tab' | 'window') => void) | null;
  onLandFinished?: (() => void) | null;
  externalPointerControl?: boolean;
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
    disableTabReturnGreeting = false,
    disableClickReaction = false,
    respectReducedMotion = true,
    faceCenterXFrac = 0.5,
    faceCenterYFrac = 0.5,
    cursorLookRadiusPx = 240,
    onStateChange = null,
    onHoverChange = null,
    onClickBubu = null,
    onTabReturn = null,
    onLandFinished = null,
    externalPointerControl = false,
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
      hitTestClient: () => false,
      startDrag: noop,
      setDragTilt: noop,
      playLand: noop,
      startRunBack: noop,
      setRunTimeScale: noop,
      setRunYaw: noop,
      finishRunHome: noop,
      triggerClickReaction: noop,
      getMode: () => 'idle',
      getContext: () => 'normal',
      dispose: noop,
    };
  }

  // Supersample at >= 2x DPR (capped at 3x) so Bubu's edges, eyes & highlights stay razor-sharp
  // even on standard 1x desktop monitors.
  const applyPixelRatio = () => {
    renderer.setPixelRatio(Math.max(2, Math.min(window.devicePixelRatio || 1, 3)));
  };
  applyPixelRatio();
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
    const w = Math.max(1, Math.round(canvas.clientWidth || 380));
    const h = Math.max(1, Math.round(canvas.clientHeight || 380));
    applyPixelRatio();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const canvasRo = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  canvasRo?.observe(canvas);
  window.addEventListener('resize', resize);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  let mixer: THREE.AnimationMixer | null = null;
  let bubuRoot: THREE.Object3D | null = null;
  const hitMeshes: THREE.Mesh[] = [];
  const actions: Record<string, THREE.AnimationAction> = {};
  let mode: BubuMode = 'loading';
  let currentContext: BubuPageContext = 'normal';
  let bodyBone: THREE.Bone | null = null;
  let legLBone: THREE.Bone | null = null;
  let legRBone: THREE.Bone | null = null;
  let armUpperLBone: THREE.Bone | null = null;
  let armUpperRBone: THREE.Bone | null = null;
  let armForeLBone: THREE.Bone | null = null;
  let armForeRBone: THREE.Bone | null = null;
  let prevLegRestore = false;
  let prevCoverRestore = false;
  let coverPoseBlend = 0;
  let peekPoseBlend = 0;
  let bodyFrontPoseBlend = 0;
  let peekLookSide: -1 | 1 = 1; // +1 = look right (Login), -1 = look left (Register)
  let pendingPasswordAction: 'cover' | 'peek' | 'thinking' | 'error' | 'success' | null = null;
  let pendingPeekTargetEl: HTMLElement | null = null;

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
  let lastUserActivityAt = performance.now();
  let flourishPlayedSinceActivity = false;
  let bodyLeanWeight = 0;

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
  let isHoverOver = false;
  let hoverIntentTimer: ReturnType<typeof setTimeout> | undefined;
  const HOVER_INTENT_DELAY_MS = 340;
  let clickIndex = 0;
  let targetDragTiltZ = 0;
  let smoothDragTiltZ = 0;
  let targetRunYaw = 0;
  let smoothRunYaw = 0;
  const clickTimestamps: number[] = [];

  // Modes where baked glTF eyelid tracks own the eyelids (do NOT override with JS random blink)
  const isDragFamilyMode = () =>
    mode === 'dragging' || mode === 'landing' || mode === 'running-back';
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
      m.visible = h >= 0.5;
      setMorph(m, 'Happy', h);
    }
    for (const m of cheekMeshes) {
      m.visible = true;
      setMorph(m, 'Happy', h);
    }
    for (const m of happyHideEyeMeshes) {
      m.visible = h < 0.5;
      setMorph(m, 'Hide', h);
    }
    for (const m of defaultSmileMeshes) {
      m.visible = hideSmile < 0.5;
      setMorph(m, 'Hide', hideSmile);
    }
    for (const m of oopsMeshes) {
      m.visible = o >= 0.5;
      setMorph(m, 'Oops', o);
    }
    for (const m of surprisedMeshes) {
      m.visible = s >= 0.5;
      setMorph(m, 'Surprised', s);
    }
    for (const m of thinkMeshes) {
      m.visible = th >= 0.5;
      setMorph(m, 'Think', th);
    }
    for (const m of worriedMeshes) {
      m.visible = w >= 0.5;
      setMorph(m, 'Worried', w);
    }
  };

  let activeAction: THREE.AnimationAction | null = null;
  const crossFadeTo = (
    nextAct: THREE.AnimationAction | undefined,
    fadeSec = 0.36,
    {
      loop = THREE.LoopOnce,
      repetitions = 1,
      timeScale = 1.0,
      clamp = true,
    }: {
      loop?: THREE.AnimationActionLoopStyles;
      repetitions?: number;
      timeScale?: number;
      clamp?: boolean;
    } = {},
  ) => {
    if (!nextAct) return;
    nextAct.enabled = true;
    nextAct.setLoop(loop, repetitions);
    nextAct.clampWhenFinished = clamp;
    nextAct.timeScale = timeScale;
    nextAct.setEffectiveWeight(1);
    nextAct.reset().play();
    if (activeAction && activeAction !== nextAct) {
      activeAction.crossFadeTo(nextAct, fadeSec, false);
    }
    for (const a of Object.values(actions)) {
      if (a !== nextAct && a !== activeAction) {
        if (a.isRunning()) a.fadeOut(fadeSec);
        else if (a.enabled) a.stop();
      }
    }
    activeAction = nextAct;
  };

  const clearHoverIntent = () => {
    clearTimeout(hoverIntentTimer);
    hoverIntentTimer = undefined;
  };

  const clearTimers = () => {
    clearTimeout(blinkTimer);
    clearTimeout(flourishTimer);
    clearTimeout(sleepyTimer);
    clearHoverIntent();
  };

  const markUserActivity = () => {
    lastUserActivityAt = performance.now();
    flourishPlayedSinceActivity = false;
  };

  const scheduleSleepy = () => {
    clearTimeout(sleepyTimer);
    if (disposed || !sleepyTimeoutMs || sleepyTimeoutMs <= 0) return;
    // Only count inactivity while the user is actively viewing this tab/window.
    if (document.hidden || windowBlurred) return;
    const elapsed = performance.now() - lastUserActivityAt;
    const remaining = Math.max(0, sleepyTimeoutMs - elapsed);
    sleepyTimer = setTimeout(() => {
      if (disposed || document.hidden || windowBlurred) return;
      if (
        mode === 'idle' &&
        !isHovered &&
        !isPasswordMode() &&
        !isErrorMode() &&
        !isDragFamilyMode()
      ) {
        enterSleepy();
      } else if (mode === 'idle') {
        scheduleSleepy();
      }
    }, remaining);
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

  // One calm idle break (Stretch / Shy Blush) per idle period — NEVER repeats Hi and
  // never fires too close to the 20s sleep threshold.
  const scheduleFlourish = () => {
    clearTimeout(flourishTimer);
    if (disposed || prefersReducedMotion || flourishPlayedSinceActivity) return;
    const elapsed = performance.now() - lastUserActivityAt;
    const remainingToSleep = sleepyTimeoutMs > 0 ? sleepyTimeoutMs - elapsed : 20000;
    const delayMs = Math.max(0, 10000 - elapsed);
    if (remainingToSleep < 6500) return;
    flourishTimer = setTimeout(() => {
      if (disposed || flourishPlayedSinceActivity) return;
      const left =
        sleepyTimeoutMs > 0 ? sleepyTimeoutMs - (performance.now() - lastUserActivityAt) : 20000;
      if (mode === 'idle' && !isHovered && !isErrorMode() && !isDragFamilyMode() && left >= 5500) {
        flourishPlayedSinceActivity = true;
        if (Math.random() < 0.65 && actions.Bubu_Stretch) triggerStretch('flourish');
        else if (actions.Bubu_Shy_Blush) triggerShy('flourish');
      }
    }, delayMs);
  };

  const enterIdle = (fadeSec = 0.22, reason: string | null = null) => {
    const idle = actions.Bubu_Idle;
    if (!idle) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    setBlink(0, 0);
    setMode('idle', reason);
    if (activeAction !== idle) {
      crossFadeTo(idle, fadeSec, {
        loop: THREE.LoopRepeat,
        repetitions: Number.POSITIVE_INFINITY,
        clamp: false,
      });
    } else if (!idle.isRunning()) {
      idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY).setEffectiveWeight(1).play();
    }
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
      crossFadeTo(enter, 0.28, { loop: THREE.LoopOnce, repetitions: 1, clamp: true });
    } else if (legacy) {
      setMode('sleepy', 'sleep');
      crossFadeTo(legacy, 0.35, {
        loop: THREE.LoopRepeat,
        repetitions: Number.POSITIVE_INFINITY,
        clamp: false,
      });
    }
  };

  const enterSleepLoop = () => {
    const loop = actions.Bubu_Sleep_Loop;
    if (!loop) return;
    clearTimers();
    clearFaceTargets();
    setMode('sleep-loop');
    crossFadeTo(loop, 0.28, {
      loop: THREE.LoopRepeat,
      repetitions: Number.POSITIVE_INFINITY,
      clamp: false,
    });
  };

  const wakeUp = (reason = 'wake') => {
    markUserActivity();
    if (mode === 'sleep-enter' || mode === 'sleep-loop') {
      const wake = actions.Bubu_Wake;
      if (wake) {
        clearTimers();
        clearFaceTargets();
        setMode('wake', reason);
        crossFadeTo(wake, 0.28, { loop: THREE.LoopOnce, repetitions: 1, clamp: true });
      } else {
        enterIdle(0.28, reason);
      }
    } else if (mode === 'sleepy') {
      enterIdle(0.28, reason);
    } else if (mode === 'idle') {
      scheduleSleepy();
      scheduleFlourish();
    }
  };

  const resetInactivity = () => {
    markUserActivity();
    if (mode === 'sleep-loop' || mode === 'sleepy') wakeUp('activity');
    else if (mode === 'idle') {
      scheduleSleepy();
      scheduleFlourish();
    }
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
    crossFadeTo(act, Math.max(fadeIn, fadeOut), {
      loop: THREE.LoopOnce,
      repetitions: 1,
      timeScale,
      clamp: true,
    });
  };

  const enterHover = () => {
    if (isSleepMode()) return;
    if (mode !== 'idle') return;
    const now = performance.now();
    if (now - lastHoverAt < 2000) return;
    lastHoverAt = now;
    playOneShot('Bubu_Hover_React', 'hover', {
      timeScale: 1.0,
      fadeIn: 0.24,
      fadeOut: 0.24,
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
    markUserActivity();
    playOneShot('Bubu_Greeting', 'greeting', {
      timeScale: greetingSpeed,
      fadeIn: 0.24,
      fadeOut: 0.24,
      happy: 1,
      reason,
    });
  };

  const triggerStretch = (reason = 'stretch') => {
    playOneShot('Bubu_Stretch', 'stretch', {
      timeScale: 1.0,
      fadeIn: 0.24,
      fadeOut: 0.24,
      happy: 0,
      reason,
      restart: true,
      fallback: () => triggerShy(reason),
    });
  };

  const triggerJump = (reason = 'click') => {
    if (isDragFamilyMode()) return;
    playOneShot('Bubu_Click_Jump', 'jump', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.18,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerHappy = (reason = 'manual') => {
    playOneShot('Bubu_Happy_Bounce', 'happy', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.18,
      happy: 1,
      reason,
      restart: true,
    });
  };

  const triggerSpin = (reason = 'manual') => {
    if (isDragFamilyMode()) {
      if (reason === 'success') {
        pendingPasswordAction = 'success';
        pendingPeekTargetEl = null;
      }
      return;
    }
    if (prefersReducedMotion) {
      triggerJump(reason);
      return;
    }
    playOneShot('Bubu_Click_Spin', 'spin', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.18,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerJump(reason),
    });
  };

  const triggerDance = (reason = 'click') => {
    playOneShot('Bubu_Dance_Wiggle', 'dance', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.18,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerShy = (reason = 'flourish') => {
    playOneShot('Bubu_Shy_Blush', 'shy', {
      timeScale: 1.0,
      fadeIn: 0.24,
      fadeOut: 0.24,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  // Persistent error: plays Enter ONCE, then holds worried Loop until clearError() is called!
  const triggerError = (reason = 'error') => {
    if (isDragFamilyMode()) {
      pendingPasswordAction = 'error';
      pendingPeekTargetEl = null;
      return;
    }
    if (mode === 'error-enter' || mode === 'error-loop') return; // Do NOT replay shocked reaction!
    const enter = actions.Bubu_Error_Enter;
    const loop = actions.Bubu_Error_Loop;
    if (enter && loop) {
      playOneShot('Bubu_Error_Enter', 'error-enter', {
        timeScale: 1.0,
        fadeIn: 0.24,
        fadeOut: 0.24,
        worried: 1,
        reason,
        restart: true,
      });
    } else {
      playOneShot('Bubu_Error_Shake', 'error', {
        timeScale: prefersReducedMotion ? 0.85 : 1.0,
        fadeIn: 0.2,
        fadeOut: 0.2,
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
    crossFadeTo(loop, 0.24, {
      loop: THREE.LoopRepeat,
      repetitions: Number.POSITIVE_INFINITY,
      clamp: false,
    });
  };

  // Call when the user changes/edits the invalid input field!
  const clearError = (reason = 'input-changed') => {
    if (isDragFamilyMode()) {
      if (pendingPasswordAction === 'error') pendingPasswordAction = null;
      return;
    }
    if (mode === 'error-enter' || mode === 'error-loop') {
      const exit = actions.Bubu_Error_Exit;
      if (exit) {
        playOneShot('Bubu_Error_Exit', 'error-exit', {
          timeScale: 1.0,
          fadeIn: 0.24,
          fadeOut: 0.24,
          worried: 0,
          reason,
          restart: true,
        });
      } else {
        enterIdle(0.24, reason);
      }
    } else if (mode === 'error') {
      enterIdle(0.24, reason);
    }
  };

  const triggerErrorShake = (reason = 'error-shake') => {
    playOneShot('Bubu_Error_Shake', 'error', {
      timeScale: prefersReducedMotion ? 0.85 : 1.0,
      fadeIn: 0.2,
      fadeOut: 0.2,
      oops: 1,
      reason,
      restart: true,
    });
  };

  const triggerSurprised = (reason = 'surprised') => {
    playOneShot('Bubu_Surprised', 'surprised', {
      timeScale: 1.0,
      fadeIn: 0.18,
      fadeOut: 0.18,
      surprised: 1,
      reason,
      restart: true,
    });
  };

  const setThinking = (thinking: boolean) => {
    if (isDragFamilyMode()) {
      if (thinking) {
        pendingPasswordAction = 'thinking';
        pendingPeekTargetEl = null;
      } else if (pendingPasswordAction === 'thinking') {
        pendingPasswordAction = null;
      }
      return;
    }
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
        crossFadeTo(think, 0.3, {
          loop: THREE.LoopRepeat,
          repetitions: Number.POSITIVE_INFINITY,
          clamp: false,
        });
      }
    } else if (mode === 'thinking') {
      enterIdle(0.3, 'thinking-end');
    }
  };

  const coverEyes = () => {
    const cov = actions.Bubu_CoverEyes;
    if (!cov) return;
    if (isDragFamilyMode()) {
      // Finish running/landing first, then cover eyes cleanly once standing at home!
      pendingPasswordAction = 'cover';
      pendingPeekTargetEl = null;
      return;
    }
    if (mode === 'covering' || mode === 'covered' || mode === 'peeking') return;
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    clearTimers();
    clearFaceTargets();
    eyesClosedForPassword = true;
    setMode('covering');
    crossFadeTo(cov, 0.24, { loop: THREE.LoopOnce, repetitions: 1, timeScale: 1.0, clamp: true });
  };

  const uncoverEyes = () => {
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    const uncov = actions.Bubu_UncoverEyes;
    if (!uncov || (mode !== 'covering' && mode !== 'covered' && mode !== 'peeking')) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    setMode('uncovering');
    // UncoverEyes starts from the Covered pose — bodyFrontPoseBlend keeps Body facing forward cleanly!
    crossFadeTo(uncov, 0.28, { loop: THREE.LoopOnce, repetitions: 1, timeScale: 1.0, clamp: true });
  };

  const setPeek = (
    peeking: boolean,
    { targetEl = null }: { targetEl?: HTMLElement | null } = {},
  ) => {
    const peek = actions.Bubu_Peek;
    if (!peek) return;
    if (isDragFamilyMode()) {
      pendingPasswordAction = peeking ? 'peek' : 'cover';
      pendingPeekTargetEl = peeking ? targetEl : null;
      return;
    }
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    if (peeking) {
      if (mode === 'peeking') return;
      clearTimers();
      eyesClosedForPassword = false;
      clearFaceTargets();
      setMode('peeking');
      if (targetEl) {
        const cr = canvas.getBoundingClientRect();
        const tr = targetEl.getBoundingClientRect();
        const canvasCx = cr.left + cr.width * 0.5;
        const targetCx = tr.left + tr.width * 0.5;
        peekLookSide = targetCx < canvasCx ? -1 : 1;
        lookAtElement(targetEl);
      } else {
        peekLookSide = 1;
      }
      crossFadeTo(peek, 0.26, {
        loop: THREE.LoopOnce,
        repetitions: 1,
        timeScale: 1.0,
        clamp: true,
      });
    } else if (actions.Bubu_CoverEyes) {
      eyesClosedForPassword = true;
      clearFaceTargets();
      if (mode === 'peeking') {
        setMode('covered');
        const cov = actions.Bubu_CoverEyes;
        cov.enabled = true;
        cov.paused = false;
        cov.setLoop(THREE.LoopOnce, 1);
        cov.clampWhenFinished = true;
        cov.timeScale = 1.0;
        cov.reset();
        cov.time = cov.getClip().duration;
        cov.setEffectiveWeight(1).play();
        if (activeAction && activeAction !== cov) {
          activeAction.crossFadeTo(cov, 0.28, false);
        }
        for (const a of Object.values(actions)) {
          if (a !== cov && a !== activeAction) {
            if (a.isRunning()) a.fadeOut(0.28);
            else if (a.enabled) a.stop();
          }
        }
        activeAction = cov;
      } else {
        coverEyes();
      }
    }
  };

  const resetToNormal = ({ keepReturnSuppression = false } = {}) => {
    if (!keepReturnSuppression) returnGreetingSuppressed = false;
    currentContext = 'normal';
    if (isDragFamilyMode()) {
      pendingPasswordAction = null;
      pendingPeekTargetEl = null;
      return;
    }
    if (mode === 'idle') return;
    markUserActivity();
    clearTimers();
    for (const a of Object.values(actions)) a.stop();
    activeAction = null;
    prevLegRestore = false;
    prevCoverRestore = false;
    coverPoseBlend = 0;
    peekPoseBlend = 0;
    bodyFrontPoseBlend = 0;
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    bodyLeanWeight = 0;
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
    if (isDragFamilyMode()) {
      // Never interrupt dragging/landing/running-back — queue the latest target state for arrival home!
      if (ctx === 'password') {
        pendingPasswordAction = 'cover';
        pendingPeekTargetEl = null;
      } else if (ctx === 'password-peek') {
        pendingPasswordAction = 'peek';
        pendingPeekTargetEl = targetEl;
      } else if (ctx === 'loading' || ctx === 'thinking') {
        pendingPasswordAction = 'thinking';
        pendingPeekTargetEl = null;
      } else if (ctx === 'error') {
        pendingPasswordAction = 'error';
        pendingPeekTargetEl = null;
      } else if (ctx === 'success') {
        pendingPasswordAction = 'success';
        pendingPeekTargetEl = null;
      } else if (ctx === 'normal' || ctx === 'email') {
        pendingPasswordAction = null;
        pendingPeekTargetEl = null;
      }
      return;
    }
    if (ctx === 'normal') {
      if (isPasswordMode()) uncoverEyes();
      else if (isErrorMode()) clearError('normal');
      else if (mode === 'thinking') setThinking(false);
      else if (isSleepMode()) wakeUp('normal');
      else if (mode !== 'idle') enterIdle(0.24, 'normal');
    } else if (ctx === 'email') {
      if (mode === 'thinking') {
        if (targetEl) lookAtElement(targetEl);
        return;
      }
      if (isPasswordMode()) uncoverEyes();
      else if (isErrorMode()) clearError('email');
      else if (isSleepMode()) wakeUp('activity');
      resetInactivity();
      if (targetEl) lookAtElement(targetEl);
    } else if (ctx === 'password') {
      if (mode === 'thinking') return;
      markUserActivity();
      if (isErrorMode()) clearError('password');
      if (isSleepMode()) wakeUp('password');
      if (mode === 'peeking') setPeek(false);
      else coverEyes();
    } else if (ctx === 'password-peek') {
      if (mode === 'thinking') return;
      markUserActivity();
      setPeek(true, { targetEl });
    } else if (ctx === 'loading' || ctx === 'thinking') {
      markUserActivity();
      setThinking(true);
    } else if (ctx === 'error') {
      markUserActivity();
      setThinking(false);
      triggerError('error');
    } else if (ctx === 'success') {
      markUserActivity();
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
      if (!isSleepMode()) {
        markUserActivity();
        if (mode === 'idle') {
          scheduleSleepy();
          scheduleFlourish();
        }
      }
    }
    const over = hitTest(e.clientX, e.clientY);
    const inClickCooldown = performance.now() < clickCooldownUntil;
    canvas.style.cursor =
      mode === 'dragging'
        ? 'grabbing'
        : isDragFamilyMode()
          ? 'default'
          : over && !inClickCooldown
            ? 'grab'
            : 'default';
    if (isSleepMode() || isDragFamilyMode()) {
      clearHoverIntent();
      isHoverOver = false;
      if (isHovered) {
        isHovered = false;
        onHoverChange?.(false);
      }
      return;
    }
    if (over !== isHoverOver) {
      isHoverOver = over;
      if (over) {
        clearHoverIntent();
        hoverIntentTimer = setTimeout(() => {
          hoverIntentTimer = undefined;
          if (disposed || !isHoverOver || isSleepMode() || isDragFamilyMode() || mode !== 'idle') {
            return;
          }
          if (!isHovered) {
            isHovered = true;
            onHoverChange?.(true);
            enterHover();
          }
        }, HOVER_INTENT_DELAY_MS);
      } else {
        clearHoverIntent();
        if (isHovered) {
          isHovered = false;
          onHoverChange?.(false);
          leaveHover();
        }
      }
    }
  };

  const onPointerLeaveWindow = () => {
    clearTimeout(cursorIdleTimer);
    clearHoverIntent();
    isHoverOver = false;
    if (isHovered) {
      isHovered = false;
      onHoverChange?.(false);
      leaveHover();
    }
    pointer.nx = 0;
    pointer.ny = 0;
    pointer.active = false;
  };

  const startDrag = () => {
    clearTimers();
    clearFaceTargets();
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    coverPoseBlend = 0;
    peekPoseBlend = 0;
    bodyFrontPoseBlend = 0;
    eyesClosedForPassword = false;
    coverBlink = 0;
    setBlink(0, 0);
    targetSurprised = 1;
    targetDragTiltZ = 0;
    targetRunYaw = 0;
    canvas.style.cursor = 'grabbing';
    setMode('dragging', 'drag-start');
    const act = actions.Bubu_Drag_Hold;
    if (act) {
      crossFadeTo(act, 0.14, {
        loop: THREE.LoopRepeat,
        repetitions: Number.POSITIVE_INFINITY,
        clamp: false,
      });
    }
  };

  const setDragTilt = (tiltRad: number) => {
    targetDragTiltZ = THREE.MathUtils.clamp(tiltRad, -0.26, 0.26);
  };

  const playLand = () => {
    clearTimers();
    clearFaceTargets();
    eyesClosedForPassword = false;
    setBlink(0, 0);
    targetDragTiltZ = 0;
    targetHappy = 1;
    canvas.style.cursor = 'default';
    setMode('landing', 'drag-land');
    const act = actions.Bubu_Land;
    if (act) {
      crossFadeTo(act, 0.1, {
        loop: THREE.LoopOnce,
        repetitions: 1,
        timeScale: 1.2,
        clamp: true,
      });
    } else {
      onLandFinished?.();
    }
  };

  const startRunBack = (initialTimeScale = 0.75) => {
    clearTimers();
    clearFaceTargets();
    eyesClosedForPassword = false;
    setBlink(0, 0);
    targetDragTiltZ = 0;
    targetHappy = 0;
    setMode('running-back', 'run-home');
    const act = actions.Bubu_Run;
    if (act) {
      crossFadeTo(act, 0.16, {
        loop: THREE.LoopRepeat,
        repetitions: Number.POSITIVE_INFINITY,
        clamp: false,
        timeScale: initialTimeScale,
      });
    }
  };

  const setRunTimeScale = (scale: number) => {
    const act = actions.Bubu_Run;
    if (act && mode === 'running-back') {
      act.timeScale = THREE.MathUtils.clamp(scale, 0.25, 1.35);
    }
  };

  const setRunYaw = (yawRad: number) => {
    targetRunYaw = yawRad;
  };

  const finishRunHome = (reason = 'arrived-home') => {
    targetRunYaw = 0;
    targetDragTiltZ = 0;
    markUserActivity();
    const pending = pendingPasswordAction;
    const targetEl = pendingPeekTargetEl;
    pendingPasswordAction = null;
    pendingPeekTargetEl = null;
    enterIdle(0.24, reason);
    if (pending === 'cover') {
      coverEyes();
    } else if (pending === 'peek') {
      setPeek(true, { targetEl });
    } else if (pending === 'thinking') {
      setThinking(true);
    } else if (pending === 'error') {
      triggerError('error');
    } else if (pending === 'success') {
      triggerSpin('success');
    }
  };

  const triggerClickReaction = () => {
    const now = performance.now();
    if (now < clickCooldownUntil) return;
    if (
      isPasswordMode() ||
      mode === 'thinking' ||
      isErrorMode() ||
      mode === 'wake' ||
      isDragFamilyMode()
    )
      return;
    markUserActivity();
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
        if (!disposed && isHovered && !isSleepMode()) canvas.style.cursor = 'grab';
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

  const onPointerDown = (e: PointerEvent) => {
    if (externalPointerControl || disableClickReaction) return;
    if (!hitTest(e.clientX, e.clientY)) return;
    triggerClickReaction();
  };

  const onUserActivity = () => {
    if (mode === 'sleep-loop' || mode === 'sleepy') wakeUp('activity');
    else if (mode !== 'sleep-enter' && mode !== 'wake' && !isDragFamilyMode()) {
      markUserActivity();
      if (mode === 'idle') {
        scheduleSleepy();
        scheduleFlourish();
      }
    }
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
    hitTestClient: hitTest,
    startDrag,
    setDragTilt,
    playLand,
    startRunBack,
    setRunTimeScale,
    setRunYaw,
    finishRunHome,
    triggerClickReaction,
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
        if ((obj as THREE.Bone).isBone && obj.name === 'Leg_L') legLBone = obj as THREE.Bone;
        if ((obj as THREE.Bone).isBone && obj.name === 'Leg_R') legRBone = obj as THREE.Bone;
        if ((obj as THREE.Bone).isBone && obj.name === 'Arm_Upper_L') {
          armUpperLBone = obj as THREE.Bone;
        }
        if ((obj as THREE.Bone).isBone && obj.name === 'Arm_Upper_R') {
          armUpperRBone = obj as THREE.Bone;
        }
        if ((obj as THREE.Bone).isBone && obj.name === 'Arm_Fore_L') {
          armForeLBone = obj as THREE.Bone;
        }
        if ((obj as THREE.Bone).isBone && obj.name === 'Arm_Fore_R') {
          armForeRBone = obj as THREE.Bone;
        }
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
        // Ignore stale 'finished' events from previously interrupted clips fading out
        if (e.action !== activeAction) return;
        const clipName = e.action.getClip().name;
        if (clipName === 'Bubu_Land' && mode === 'landing') {
          onLandFinished?.();
        } else if (clipName === 'Bubu_Sleep_Enter' && mode === 'sleep-enter') {
          enterSleepLoop();
        } else if (clipName === 'Bubu_Error_Enter' && mode === 'error-enter') {
          enterErrorLoop();
        } else if (oneShotReturnClips.has(clipName)) {
          enterIdle(0.42);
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
    // Never drift off to sleep while the user is in another tab or window
    clearTimeout(sleepyTimer);
    clearTimeout(flourishTimer);
    markUserActivity();
    if (isSleepMode() && !isPasswordMode() && !isErrorMode() && !isDragFamilyMode()) {
      enterIdle(0.18, 'tab-away');
    }
  };
  const handleReturn = (kind: 'tab' | 'window') => {
    const awayMs = awayAt ? performance.now() - awayAt : 0;
    awayAt = 0;
    // Stay in thinking mode while any form submission/loading request is active
    if (mode === 'thinking' || currentContext === 'loading' || currentContext === 'thinking') {
      return;
    }
    markUserActivity();
    if (sleepyTimeoutMs <= 0) {
      // Never sleep (e.g. mobile compact mode): stay calm in normal idle mode across tab/app switches.
      if (isSleepMode() && !isPasswordMode() && !isErrorMode() && !isDragFamilyMode()) {
        enterIdle(0.2, 'tab-return');
      }
      return;
    }
    const canWelcome =
      !disableTabReturnGreeting &&
      awayMs >= awayMinMs &&
      Boolean(actions.Bubu_Greeting) &&
      !returnGreetingSuppressed &&
      !isPasswordMode() &&
      !isDragFamilyMode() &&
      !isErrorMode();
    if (canWelcome) {
      onTabReturn?.(kind);
      triggerGreeting('tab-return');
    } else if (isSleepMode() && !isPasswordMode() && !isErrorMode() && !isDragFamilyMode()) {
      enterIdle(0.24, 'tab-return');
    } else if (mode === 'idle') {
      scheduleSleepy();
      scheduleFlourish();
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
  const _legPosL = new THREE.Vector3();
  const _legQuatL = new THREE.Quaternion();
  const _legSclL = new THREE.Vector3();
  const _legPosR = new THREE.Vector3();
  const _legQuatR = new THREE.Quaternion();
  const _legSclR = new THREE.Vector3();
  const _invBodyWorld = new THREE.Matrix4();
  const _tmpMat = new THREE.Matrix4();
  const _tmpLocal = new THREE.Matrix4();
  const _preLegLPos = new THREE.Vector3();
  const _preLegLQuat = new THREE.Quaternion();
  const _preLegLScl = new THREE.Vector3();
  const _preLegRPos = new THREE.Vector3();
  const _preLegRQuat = new THREE.Quaternion();
  const _preLegRScl = new THREE.Vector3();
  const _preLeanBodyQuat = new THREE.Quaternion();
  const _preCoverBodyQuat = new THREE.Quaternion();
  const _preCoverAuLQuat = new THREE.Quaternion();
  const _preCoverAuRQuat = new THREE.Quaternion();
  const _preCoverAfLQuat = new THREE.Quaternion();
  const _preCoverAfRQuat = new THREE.Quaternion();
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
    // Restore previous frame's body-lean & leg-compensation in exact reverse order
    // before cover restore and mixer.update so zero drift/clipping can ever accumulate!
    if (prevLegRestore) {
      if (legLBone) {
        legLBone.position.copy(_preLegLPos);
        legLBone.quaternion.copy(_preLegLQuat);
        legLBone.scale.copy(_preLegLScl);
      }
      if (legRBone) {
        legRBone.position.copy(_preLegRPos);
        legRBone.quaternion.copy(_preLegRQuat);
        legRBone.scale.copy(_preLegRScl);
      }
      if (bodyBone) bodyBone.quaternion.copy(_preLeanBodyQuat);
      prevLegRestore = false;
    }
    // Restore previous frame's password cover/peek bone overrides so rotations NEVER accumulate!
    if (prevCoverRestore) {
      if (bodyBone) bodyBone.quaternion.copy(_preCoverBodyQuat);
      if (armUpperLBone) armUpperLBone.quaternion.copy(_preCoverAuLQuat);
      if (armUpperRBone) armUpperRBone.quaternion.copy(_preCoverAuRQuat);
      if (armForeLBone) armForeLBone.quaternion.copy(_preCoverAfLQuat);
      if (armForeRBone) armForeRBone.quaternion.copy(_preCoverAfRQuat);
      prevCoverRestore = false;
    }
    mixer?.update(dt);

    // Keep Bubu facing front and bring hands squarely over his eyes during password cover/peek.
    // Also hold Body facing front throughout 'uncovering' so the baked clip's +58 deg yaw never tilts sideways!
    const isCovering = mode === 'covering' || mode === 'covered';
    const isPeeking = mode === 'peeking';
    const isPasswordAny = isCovering || isPeeking || mode === 'uncovering';
    const poseLerp = 1 - Math.exp(-10 * dt);
    coverPoseBlend = THREE.MathUtils.lerp(coverPoseBlend, isCovering ? 1 : 0, poseLerp);
    peekPoseBlend = THREE.MathUtils.lerp(peekPoseBlend, isPeeking ? 1 : 0, poseLerp);
    bodyFrontPoseBlend = THREE.MathUtils.lerp(
      bodyFrontPoseBlend,
      isPasswordAny ? 1 : 0,
      isPasswordAny ? 1 - Math.exp(-14 * dt) : poseLerp,
    );
    const bodyFrontBlend = Math.min(1, bodyFrontPoseBlend);
    const leftHandCoverBlend = Math.min(1, Math.max(coverPoseBlend, peekPoseBlend));
    const rightHandCoverBlend = Math.min(1, coverPoseBlend);

    if (bodyFrontBlend > 0.002 || leftHandCoverBlend > 0.002 || rightHandCoverBlend > 0.002) {
      if (bodyBone) _preCoverBodyQuat.copy(bodyBone.quaternion);
      if (armUpperLBone) _preCoverAuLQuat.copy(armUpperLBone.quaternion);
      if (armUpperRBone) _preCoverAuRQuat.copy(armUpperRBone.quaternion);
      if (armForeLBone) _preCoverAfLQuat.copy(armForeLBone.quaternion);
      if (armForeRBone) _preCoverAfRQuat.copy(armForeRBone.quaternion);
      prevCoverRestore = true;

      if (bodyBone && bodyFrontBlend > 0.002) {
        tiltEuler.setFromQuaternion(bodyBone.quaternion, 'YXZ');
        // Face straight forward when fully covered; turn gently toward the password input side when peeking!
        const targetYawRad = peekPoseBlend * peekLookSide * (24 * (Math.PI / 180));
        tiltEuler.y = tiltEuler.y * (1 - bodyFrontBlend) + targetYawRad;
        bodyBone.quaternion.setFromEuler(tiltEuler);
      }
      if (leftHandCoverBlend > 0.002) {
        const deg = (d: number) => d * (Math.PI / 180) * leftHandCoverBlend;
        if (armUpperLBone) {
          tiltEuler.set(deg(-30), deg(-15), 0, 'YXZ');
          tiltQuat.setFromEuler(tiltEuler);
          armUpperLBone.quaternion.premultiply(tiltQuat);
        }
        if (armForeLBone) {
          tiltEuler.set(deg(25), 0, deg(-5), 'YXZ');
          tiltQuat.setFromEuler(tiltEuler);
          armForeLBone.quaternion.premultiply(tiltQuat);
        }
      }
      if (rightHandCoverBlend > 0.002) {
        const deg = (d: number) => d * (Math.PI / 180) * rightHandCoverBlend;
        if (armUpperRBone) {
          tiltEuler.set(deg(-30), deg(15), 0, 'YXZ');
          tiltQuat.setFromEuler(tiltEuler);
          armUpperRBone.quaternion.premultiply(tiltQuat);
        }
        if (armForeRBone) {
          tiltEuler.set(deg(25), 0, deg(5), 'YXZ');
          tiltQuat.setFromEuler(tiltEuler);
          armForeRBone.quaternion.premultiply(tiltQuat);
        }
      }
    }

    const k = 1 - Math.exp(-10 * dt);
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

    const isActivelyTracking = pointer.active || mode === 'thinking' || mode === 'peeking';
    // Frame-rate independent exponential smoothing: responsive when tracking,
    // calm smooth return to centre after 5s of cursor inactivity (zero snap/jitter).
    const lookLerp = 1 - Math.exp(-(isActivelyTracking ? 9.0 : 3.2) * dt);
    // In peeking mode, lock gaze directly toward the password input side (Login = right, Register = left)
    // In thinking mode, bias default gaze softly up-right if pointer isn't actively steering
    const targetNx =
      mode === 'peeking'
        ? peekLookSide * 0.92
        : mode === 'thinking' && !pointer.active
          ? 0.45
          : pointer.nx;
    const targetNy =
      mode === 'peeking' ? 0.2 : mode === 'thinking' && !pointer.active ? 0.55 : pointer.ny;
    smoothLook.x = THREE.MathUtils.lerp(smoothLook.x, targetNx, lookLerp);
    smoothLook.y = THREE.MathUtils.lerp(smoothLook.y, targetNy, lookLerp);

    const eyeWeight =
      isSleepMode() || isDragFamilyMode()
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

    // Subtle, realistic upper-body yaw/pitch/roll toward cursor — legs & shoes STAY 100% PLANTED on the floor!
    // Uses exact world-space compensation on Leg_L & Leg_R so shoes never tilt, slide, sink, or float.
    // Strictly OFF during password mode, sleeping, spinning, and jumping!
    // Smoothly ramp upper-body lean weight so switching between idle and full-body
    // choreography (jump, spin, dance, greeting, sleep, password) never snaps in 1 frame.
    // Smooth drag inertia tilt & shortest-arc 360° run-back facing direction on bubuRoot
    if (bubuRoot) {
      smoothDragTiltZ = THREE.MathUtils.lerp(
        smoothDragTiltZ,
        targetDragTiltZ,
        Math.min(1, dt * 12),
      );
      const yawDiff =
        ((((targetRunYaw - smoothRunYaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) %
          (Math.PI * 2)) -
        Math.PI;
      smoothRunYaw += yawDiff * (1 - Math.exp(-14 * dt));
      if (targetRunYaw === 0 && Math.abs(smoothRunYaw) < 0.002) smoothRunYaw = 0;
      bubuRoot.rotation.z = smoothDragTiltZ;
      bubuRoot.rotation.y = smoothRunYaw;
    }

    const targetLeanWeight =
      prefersReducedMotion || isPasswordMode() || isSleepMode() || isDragFamilyMode()
        ? 0
        : mode === 'idle'
          ? 1.0
          : mode === 'hover'
            ? 0.65
            : mode === 'thinking'
              ? 0.3
              : mode === 'error-loop'
                ? 0.2
                : 0.0;
    bodyLeanWeight = THREE.MathUtils.lerp(
      bodyLeanWeight,
      targetLeanWeight,
      1 - Math.exp(-6.5 * dt),
    );
    if (bodyBone && !prefersReducedMotion && bodyLeanWeight > 0.002) {
      if (bubuRoot) bubuRoot.updateMatrixWorld(true);
      if (legLBone) {
        _preLegLPos.copy(legLBone.position);
        _preLegLQuat.copy(legLBone.quaternion);
        _preLegLScl.copy(legLBone.scale);
        legLBone.matrixWorld.decompose(_legPosL, _legQuatL, _legSclL);
      }
      if (legRBone) {
        _preLegRPos.copy(legRBone.position);
        _preLegRQuat.copy(legRBone.quaternion);
        _preLegRScl.copy(legRBone.scale);
        legRBone.matrixWorld.decompose(_legPosR, _legQuatR, _legSclR);
      }
      tiltEuler.set(
        -smoothLook.y * 0.088 * bodyLeanWeight, // ±5.0° subtle pitch up/down
        smoothLook.x * 0.175 * bodyLeanWeight, // ±10.0° natural yaw left/right
        -smoothLook.x * 0.044 * bodyLeanWeight, // ±2.5° gentle tilt
        'YXZ',
      );
      tiltQuat.setFromEuler(tiltEuler);
      _preLeanBodyQuat.copy(bodyBone.quaternion);
      bodyBone.quaternion.multiply(tiltQuat);
      bodyBone.updateMatrixWorld(true);
      _invBodyWorld.copy(bodyBone.matrixWorld).invert();
      if (legLBone) {
        _tmpMat.compose(_legPosL, _legQuatL, _legSclL);
        _tmpLocal.multiplyMatrices(_invBodyWorld, _tmpMat);
        _tmpLocal.decompose(legLBone.position, legLBone.quaternion, legLBone.scale);
      }
      if (legRBone) {
        _tmpMat.compose(_legPosR, _legQuatR, _legSclR);
        _tmpLocal.multiplyMatrices(_invBodyWorld, _tmpMat);
        _tmpLocal.decompose(legRBone.position, legRBone.quaternion, legRBone.scale);
      }
      prevLegRestore = true;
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
      canvasRo?.disconnect();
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
