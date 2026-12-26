import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BUBU_MODEL_URL } from './bubuConstants';

export type BubuMode =
  | 'loading'
  | 'idle'
  | 'greeting'
  | 'jump'
  | 'happy'
  | 'hover'
  | 'spin'
  | 'dance'
  | 'shy'
  | 'covering'
  | 'covered'
  | 'uncovering'
  | 'peeking'
  | 'error'
  | 'thinking'
  | 'sleepy'
  | 'surprised';

export type BubuPageContext =
  | 'normal'
  | 'email'
  | 'password'
  | 'password-peek'
  | 'loading'
  | 'error'
  | 'success'
  | 'sleepy';

export type BubuClickKind = 'jump' | 'happy' | 'spin' | 'dance' | 'surprised';

export interface BubuApi {
  setContext: (ctx?: BubuPageContext, opts?: { targetEl?: HTMLElement | null }) => void;
  triggerGreeting: (reason?: string) => void;
  triggerJump: (reason?: string) => void;
  triggerHappy: (reason?: string) => void;
  triggerSpin: (reason?: string) => void;
  triggerDance: (reason?: string) => void;
  triggerShy: (reason?: string) => void;
  triggerError: (reason?: string) => void;
  triggerSurprised: (reason?: string) => void;
  setThinking: (thinking: boolean) => void;
  coverEyes: () => void;
  uncoverEyes: () => void;
  setPeek: (peeking: boolean, opts?: { targetEl?: HTMLElement | null }) => void;
  setReturnGreetingSuppressed: (suppressed: boolean) => void;
  resetToNormal: (opts?: { keepReturnSuppression?: boolean }) => void;
  enterSleepy: () => void;
  wakeUp: (reason?: string) => void;
  resetInactivity: () => void;
  lookAtElement: (el: HTMLElement | null) => void;
  setHappyFace: (value: number) => void;
  setBlink: (bL: number, bR?: number) => void;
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
  onStateChange?: (mode: BubuMode, reason: string | null) => void;
  onHoverChange?: (hovered: boolean) => void;
  onClickBubu?: (kind: BubuClickKind) => void;
  onTabReturn?: (kind: 'tab' | 'window') => void;
  onReady?: (api: BubuApi) => void;
  onFallback?: () => void;
}

// Module-level guard so React StrictMode double-mounts never trigger "Hi!" twice on first visit
let globalFirstGreetDone = false;

/**
 * Final v13 15-Clip Interactive Three.js State Machine for BillionBiz Bubu.
 * Cleaned watertight hands, silky parabolic click arcs, palm-forward wave,
 * stationary outer black eyes with cursor-tracking inner white highlights,
 * universal setContext(), and strict greeting rules.
 *
 * Uses Khronos PBR Neutral tone mapping (`exposure: 0.96`, `environmentIntensity: 0.42`)
 * matched 1:1 with the freshly captured `bubu-poster.webp` (zero hue shift or blowout).
 */
export function mountBubu(canvas: HTMLCanvasElement, options: MountBubuOptions = {}): BubuHandle {
  const {
    modelUrl = BUBU_MODEL_URL,
    greetingSpeed = 1.08,
    sleepyTimeoutMs = 20000,
    awayMinMs = 600,
    respectReducedMotion = true,
    faceCenterXFrac = 0.5,
    faceCenterYFrac = 0.5,
    cursorLookRadiusPx = 260,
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
      setContext: noop,
      triggerGreeting: noop,
      triggerJump: noop,
      triggerHappy: noop,
      triggerSpin: noop,
      triggerDance: noop,
      triggerShy: noop,
      triggerError: noop,
      triggerSurprised: noop,
      setThinking: noop,
      coverEyes: noop,
      uncoverEyes: noop,
      setPeek: noop,
      setReturnGreetingSuppressed: noop,
      resetToNormal: noop,
      enterSleepy: noop,
      wakeUp: noop,
      resetInactivity: noop,
      lookAtElement: noop,
      setHappyFace: noop,
      setBlink: noop,
      getMode: () => 'loading',
      getContext: () => 'normal',
      dispose: noop,
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Khronos PBR Neutral keeps exact brand sRGB hex colors with crisp white face & zero glare
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.42;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x164c54, 0.52);
  const key = new THREE.DirectionalLight(0xffffff, 1.08);
  key.position.set(2.2, 3.0, 4.0);
  const fill = new THREE.DirectionalLight(0xf2f8ff, 0.46);
  fill.position.set(-3.5, 1.8, 3.2);
  const rim = new THREE.DirectionalLight(0xeefefe, 0.6);
  rim.position.set(-1.0, 2.5, -3.5);
  scene.add(hemi, key, fill, rim);

  // Generous headroom & side margin so jumping, spinning & waving never clip the canvas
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
  let currentContext: BubuPageContext = 'normal';
  let bodyBone: THREE.Bone | null = null;

  let eyeCenterL: THREE.Vector3 | null = null;
  let eyeCenterR: THREE.Vector3 | null = null;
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

  let disposed = false;
  let readyFired = false;
  let lastHoverAt = 0;
  let awayAt = document.hidden ? performance.now() : 0;
  let windowBlurred = false;
  let suppressReturnGreeting = false;

  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  let flourishTimer: ReturnType<typeof setTimeout> | undefined;
  let sleepyTimer: ReturnType<typeof setTimeout> | undefined;
  let uncoverWatchdog: ReturnType<typeof setTimeout> | undefined;

  let happyAmount = 0;
  let targetHappy = 0;
  let oopsAmount = 0;
  let targetOops = 0;
  let surprisedAmount = 0;
  let targetSurprised = 0;

  let currentBlinkL = 0;
  let currentBlinkR = 0;
  let eyesClosedForPassword = false;
  let coverBlink = 0;
  let sleepyBlink = 0;
  let isHovered = false;
  let clickIndex = 0;
  const clickTimestamps: number[] = [];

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
  };

  const clearFaceTargets = () => {
    targetHappy = 0;
    targetOops = 0;
    targetSurprised = 0;
  };

  // CRITICAL v8 face visibility + morph logic (zero double-eyes, zero stuck eyelid caps!)
  const applyFaceMorphs = (happy: number, oops: number, surprised: number) => {
    const h = THREE.MathUtils.clamp(happy, 0, 1);
    const o = THREE.MathUtils.clamp(oops, 0, 1);
    const s = THREE.MathUtils.clamp(surprised, 0, 1);
    const hideSmile = Math.max(h, o, s);

    // 1. Happy eyes + Happy D-mouth + pink tongue (visible ONLY when happy > 0.02)
    for (const m of happyShowMeshes) {
      m.visible = h > 0.02;
      setMorph(m, 'Happy', h);
    }
    // 2. Cheeks always visible; Happy morph warms/puffs blush
    for (const m of cheekMeshes) {
      m.visible = true;
      setMorph(m, 'Happy', h);
    }
    // 3. Default black oval eyes + round white highlights (100% hidden when happy)
    for (const m of happyHideEyeMeshes) {
      m.visible = h < 0.85;
      setMorph(m, 'Hide', h);
    }
    // 4. Default curved smile (crisp in normal mode, hidden during happy/oops/surprised)
    for (const m of defaultSmileMeshes) {
      m.visible = hideSmile < 0.85;
      setMorph(m, 'Hide', hideSmile);
    }
    // 5. Oops & Surprised mouths
    for (const m of oopsMeshes) {
      m.visible = o > 0.02;
      setMorph(m, 'Oops', o);
    }
    for (const m of surprisedMeshes) {
      m.visible = s > 0.02;
      setMorph(m, 'Surprised', s);
    }
    // 6. Keep eyelids cleanly invisible whenever happy or fully open
    if (h > 0.15) {
      for (const m of eyelidMeshes) m.visible = false;
    } else if (
      currentBlinkL <= 0.015 &&
      currentBlinkR <= 0.015 &&
      !eyesClosedForPassword &&
      mode !== 'sleepy'
    ) {
      for (const m of eyelidMeshes) m.visible = false;
    }
  };

  const fadeOutExcept = (keepName: string, fadeSec = 0.24) => {
    for (const [k, a] of Object.entries(actions)) {
      if (k === keepName) continue;
      if (fadeSec <= 0) {
        a.stop();
      } else if (a.isRunning()) {
        a.fadeOut(fadeSec);
      } else if (a.enabled || a.getEffectiveWeight() > 0) {
        // CRITICAL: stop finished clamped LoopOnce clips (e.g. Bubu_CoverEyes / Bubu_Peek)
        // because isRunning() is false once clamped, otherwise their pose stays stuck on Bubu_Idle!
        a.stop();
      }
    }
  };

  const clearTimers = () => {
    clearTimeout(blinkTimer);
    clearTimeout(flourishTimer);
    clearTimeout(sleepyTimer);
    clearTimeout(uncoverWatchdog);
  };

  const enterSleepy = () => {
    const sleepy = actions.Bubu_Sleepy;
    if (!sleepy || mode === 'sleepy' || isPasswordMode() || mode === 'thinking') return;
    clearTimers();
    clearFaceTargets();
    setMode('sleepy');
    fadeOutExcept('Bubu_Sleepy', 0.42);
    sleepy
      .reset()
      .setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY)
      .setEffectiveWeight(1)
      .fadeIn(0.42)
      .play();
  };

  const scheduleSleepy = () => {
    clearTimeout(sleepyTimer);
    if (disposed || !sleepyTimeoutMs || sleepyTimeoutMs <= 0) return;
    sleepyTimer = setTimeout(() => {
      if (disposed) return;
      if (mode === 'idle' && !isHovered && !isPasswordMode()) {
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
    // Occasional gentle playful flourish in idle — NEVER greeting/waving!
    flourishTimer = setTimeout(
      () => {
        if (disposed) return;
        if (mode === 'idle' && !isHovered) {
          if (Math.random() < 0.55 && actions.Bubu_Shy_Blush) triggerShy('flourish');
          else if (actions.Bubu_Happy_Bounce) triggerHappy('flourish');
          else scheduleFlourish();
        } else {
          scheduleFlourish();
        }
      },
      12000 + Math.random() * 8000,
    );
  };

  const enterIdle = (fadeSec = 0.28, reason: string | null = null) => {
    const idle = actions.Bubu_Idle;
    if (!idle) return;
    eyesClosedForPassword = false;
    clearFaceTargets();
    targetHappy = 0;
    setBlink(0, 0);
    setMode('idle', reason);
    fadeOutExcept('Bubu_Idle', fadeSec);
    if (fadeSec <= 0) {
      idle.stopFading();
      idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY);
      idle.enabled = true;
      idle.setEffectiveWeight(1).play();
    } else {
      if (!idle.isRunning()) {
        idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY);
      }
      idle.enabled = true;
      idle.setEffectiveWeight(1).fadeIn(fadeSec).play();
    }
    scheduleBlink();
    scheduleFlourish();
    scheduleSleepy();
  };

  const wakeUp = (reason = 'wake') => {
    if (mode === 'sleepy') enterIdle(0.28, reason);
    else if (mode === 'idle') scheduleSleepy();
  };

  const resetInactivity = () => {
    if (mode === 'sleepy') wakeUp('activity');
    else if (mode === 'idle') scheduleSleepy();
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
      restart?: boolean;
      fallback?: () => void;
    } = {},
  ) => {
    const {
      timeScale = 1.0,
      fadeIn = 0.14,
      fadeOut = 0.16,
      happy = 0,
      oops = 0,
      surprised = 0,
      reason = null,
      restart = true,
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
    if (restart) {
      act.stopFading();
      act.stop();
    }
    act.reset();
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.timeScale = timeScale;
    act.setEffectiveWeight(1);
    act.fadeIn(fadeIn).play();
  };

  const enterHover = () => {
    if (mode === 'sleepy') wakeUp('hover');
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

  const triggerGreeting = (reason = 'manual') => {
    if (reason === 'tab-return' && suppressReturnGreeting) return;
    if (reason === 'first-visit') {
      if (globalFirstGreetDone) {
        enterIdle(0.2);
        return;
      }
      globalFirstGreetDone = true;
    }
    playOneShot('Bubu_Greeting', 'greeting', {
      timeScale: greetingSpeed,
      fadeIn: 0.14,
      fadeOut: 0.18,
      happy: 1,
      reason,
    });
  };

  const triggerJump = (reason = 'click') => {
    playOneShot('Bubu_Click_Jump', 'jump', {
      timeScale: 1.05,
      fadeIn: 0.08,
      fadeOut: 0.1,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerHappy(reason),
    });
  };

  const triggerHappy = (reason = 'manual') => {
    playOneShot('Bubu_Happy_Bounce', 'happy', {
      timeScale: 1.06,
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
      timeScale: 1.05,
      fadeIn: 0.08,
      fadeOut: 0.1,
      happy: 1,
      reason,
      restart: true,
      fallback: () => triggerJump(reason),
    });
  };

  const triggerDance = (reason = 'click') => {
    playOneShot('Bubu_Dance_Wiggle', 'dance', {
      timeScale: 1.05,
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

  const triggerError = (reason = 'error') => {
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
    clearTimers();
    eyesClosedForPassword = false;
    coverBlink = 0;
    setBlink(0, 0);
    clearFaceTargets();
    setMode('uncovering');
    // Stop all other clips cleanly (minimal 80ms crossfade only if interrupted early)
    // so no other animation can blend or linger during uncover.
    const fadeSec = actions.Bubu_CoverEyes?.isRunning() ? 0.08 : 0;
    fadeOutExcept('Bubu_UncoverEyes', fadeSec);
    const timeScale = 1.35;
    uncov.stop();
    uncov.reset().setLoop(THREE.LoopOnce, 1);
    uncov.clampWhenFinished = false;
    uncov.timeScale = timeScale;
    uncov.setEffectiveWeight(1).play();
    const expectedMs = Math.ceil((uncov.getClip().duration / timeScale) * 1000) + 180;
    uncoverWatchdog = setTimeout(() => {
      if (disposed || mode !== 'uncovering') return;
      uncov.stop();
      resetToNormal({ keepReturnSuppression: suppressReturnGreeting });
    }, expectedMs);
  };

  // Supports clicking the Show Password eye icon directly from any non-thinking state
  // and optionally aims the peeking eye's white highlight dot toward the password input.
  const setPeek = (peeking: boolean, opts: { targetEl?: HTMLElement | null } = {}) => {
    const peek = actions.Bubu_Peek;
    if (!peek) return;
    if (peeking) {
      if (mode === 'thinking') return;
      clearTimers();
      eyesClosedForPassword = false;
      setBlink(0, 0);
      clearFaceTargets();
      setMode('peeking');
      if (opts.targetEl) lookAtElement(opts.targetEl);
      fadeOutExcept('Bubu_Peek', 0.18);
      peek.stop();
      peek.reset().setLoop(THREE.LoopOnce, 1);
      peek.clampWhenFinished = true;
      peek.timeScale = 1.15;
      peek.setEffectiveWeight(1).fadeIn(0.16).play();
    } else if (mode === 'peeking' || mode === 'covering') {
      if (actions.Bubu_CoverEyes) {
        clearTimers();
        eyesClosedForPassword = true;
        clearFaceTargets();
        setMode('covered');
        fadeOutExcept('Bubu_CoverEyes', 0);
        const cov = actions.Bubu_CoverEyes;
        cov.stop();
        cov.reset();
        cov.time = cov.getClip().duration;
        cov.setLoop(THREE.LoopOnce, 1);
        cov.clampWhenFinished = true;
        cov.setEffectiveWeight(1).play();
      } else {
        enterIdle(0.24);
      }
    }
  };

  // Universal canonical context controller for ALL pages
  const setContext = (
    ctx: BubuPageContext = 'normal',
    opts: { targetEl?: HTMLElement | null } = {},
  ) => {
    currentContext = ctx;
    if (ctx === 'normal') {
      if (isPasswordMode()) uncoverEyes();
      else if (mode === 'thinking') setThinking(false);
      else enterIdle(0.28, 'normal');
    } else if (ctx === 'email') {
      if (isPasswordMode()) uncoverEyes();
      else if (mode === 'thinking') setThinking(false);
      else if (mode === 'sleepy') wakeUp('activity');
      resetInactivity();
      if (opts.targetEl) lookAtElement(opts.targetEl);
    } else if (ctx === 'password') {
      coverEyes();
    } else if (ctx === 'password-peek') {
      setPeek(true, { targetEl: opts.targetEl ?? null });
    } else if (ctx === 'loading') {
      setThinking(true);
    } else if (ctx === 'error') {
      setThinking(false);
      triggerError('error');
    } else if (ctx === 'success') {
      setThinking(false);
      triggerSpin('success');
    } else if (ctx === 'sleepy') {
      enterSleepy();
    }
  };

  const raycaster = new THREE.Raycaster();
  const ndcCanvas = new THREE.Vector2();
  const pointer = { nx: 0, ny: 0, active: false };
  const smoothLook = { x: 0, y: 0 };
  const smoothHi = { x: 0, y: 0 };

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
      return;
    }
    const mag = Math.tanh(dist / cursorLookRadiusPx);
    pointer.nx = (dx / dist) * mag;
    pointer.ny = (dy / dist) * mag;
    pointer.active = true;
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
    updateLookFromClient(e.clientX, e.clientY);
    resetInactivity();

    const over = hitTest(e.clientX, e.clientY);
    // Always keep mouse cursor visible — never cursor: none
    canvas.style.cursor = over ? 'pointer' : 'default';
    if (over !== isHovered) {
      isHovered = over;
      onHoverChange?.(over);
      if (over) enterHover();
      else leaveHover();
    }
  };

  const onPointerLeaveWindow = () => {
    pointer.nx = 0;
    pointer.ny = 0;
    pointer.active = false;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!hitTest(e.clientX, e.clientY)) return;
    if (isPasswordMode() || mode === 'thinking') return;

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

    // NEVER call triggerGreeting() on click! Cycle jump -> happy -> spin -> dance.
    const cycle: Array<'jump' | 'happy' | 'spin' | 'dance'> = ['jump', 'happy', 'spin', 'dance'];
    const kind = cycle[clickIndex++ % cycle.length]!;
    if (kind === 'jump') triggerJump('click');
    else if (kind === 'happy') triggerHappy('click');
    else if (kind === 'spin') triggerSpin('click');
    else triggerDance('click');
    onClickBubu?.(kind);
  };

  const onKeyActivity = () => resetInactivity();

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onPointerLeaveWindow);
  window.addEventListener('keydown', onKeyActivity, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);

  const setReturnGreetingSuppressed = (suppressed: boolean) => {
    suppressReturnGreeting = suppressed;
  };

  const resetToNormal = (opts: { keepReturnSuppression?: boolean } = {}) => {
    currentContext = 'normal';
    if (!opts.keepReturnSuppression) {
      suppressReturnGreeting = false;
    }
    eyesClosedForPassword = false;
    coverBlink = 0;
    sleepyBlink = 0;
    clearTimers();
    clearFaceTargets();
    happyAmount = 0;
    oopsAmount = 0;
    surprisedAmount = 0;
    applyFaceMorphs(0, 0, 0);
    setBlink(0, 0);
    pointer.nx = 0;
    pointer.ny = 0;
    pointer.active = false;
    // Hard-stop every action (including clamped Bubu_CoverEyes / Bubu_Peek)
    // so zero residual pose ever leaks onto Bubu_Idle or click/hover animations.
    mixer?.stopAllAction();
    const idle = actions.Bubu_Idle;
    if (idle) {
      idle.reset().setLoop(THREE.LoopRepeat, Number.POSITIVE_INFINITY);
      idle.enabled = true;
      idle.setEffectiveWeight(1).play();
      mixer?.update(0);
    }
    setMode('idle', 'return-email');
    scheduleBlink();
    scheduleFlourish();
    scheduleSleepy();
  };

  const api: BubuApi = {
    setContext,
    triggerGreeting,
    triggerJump,
    triggerHappy,
    triggerSpin,
    triggerDance,
    triggerShy,
    triggerError,
    triggerSurprised,
    setThinking,
    coverEyes,
    uncoverEyes,
    setPeek,
    setReturnGreetingSuppressed,
    resetToNormal,
    enterSleepy,
    wakeUp,
    resetInactivity,
    lookAtElement,
    setHappyFace: (v: number) => {
      targetHappy = v;
    },
    setBlink,
    getMode: () => mode,
    getContext: () => currentContext,
  };

  const oneShotReturnClips = new Set([
    'Bubu_Greeting',
    'Bubu_Hover_React',
    'Bubu_Click_Jump',
    'Bubu_Happy_Bounce',
    'Bubu_Click_Spin',
    'Bubu_Dance_Wiggle',
    'Bubu_Shy_Blush',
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
        if ((obj as THREE.Bone).isBone && obj.name === 'Body') bodyBone = obj as THREE.Bone;

        // Capture Eye L/R resting centers (outer black eyes stay 100% stationary in v9)
        if (obj.name === 'Bubu_Eye_L') {
          eyeCenterL = obj.position.clone();
          obj.traverse((ch) => {
            if ((ch as THREE.Mesh).isMesh) {
              const m = ch as THREE.Mesh;
              m.renderOrder = 2;
              if (m.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(m);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_R') {
          eyeCenterR = obj.position.clone();
          obj.traverse((ch) => {
            if ((ch as THREE.Mesh).isMesh) {
              const m = ch as THREE.Mesh;
              m.renderOrder = 2;
              if (m.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(m);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_Highlight_L') {
          hiL = obj;
          hiBaseL = obj.position.clone();
          obj.traverse((ch) => {
            if ((ch as THREE.Mesh).isMesh) {
              const m = ch as THREE.Mesh;
              m.renderOrder = 4;
              if (m.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(m);
            }
          });
        }
        if (obj.name === 'Bubu_Eye_Highlight_R') {
          hiR = obj;
          hiBaseR = obj.position.clone();
          obj.traverse((ch) => {
            if ((ch as THREE.Mesh).isMesh) {
              const m = ch as THREE.Mesh;
              m.renderOrder = 4;
              if (m.morphTargetDictionary?.Hide !== undefined) happyHideEyeMeshes.push(m);
            }
          });
        }

        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          hitMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Eyelid_')) {
            mesh.renderOrder = 5;
            mesh.visible = false;
            eyelidMeshes.push(mesh);
          }
          if (
            mesh.name.startsWith('Bubu_Happy_Eye_') ||
            mesh.name.startsWith('Bubu_Mouth_Happy_')
          ) {
            mesh.visible = false;
            happyShowMeshes.push(mesh);
          }
          if (mesh.name.startsWith('Bubu_Cheek_')) cheekMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Mouth_Smile')) defaultSmileMeshes.push(mesh);
          if (mesh.name.startsWith('Bubu_Mouth_Oops')) {
            mesh.visible = false;
            oopsMeshes.push(mesh);
          }
          if (mesh.name.startsWith('Bubu_Mouth_Surprised')) {
            mesh.visible = false;
            surprisedMeshes.push(mesh);
          }
        }
      });

      mixer = new THREE.AnimationMixer(bubuRoot);
      for (const clip of gltf.animations) {
        actions[clip.name] = mixer.clipAction(clip);
      }

      mixer.addEventListener('finished', (e) => {
        const finishedAction = (e as { action: THREE.AnimationAction }).action;
        const clipName = finishedAction.getClip().name;
        if (clipName === 'Bubu_UncoverEyes') {
          clearTimeout(uncoverWatchdog);
          finishedAction.stop();
          // Frame 100% of Bubu_UncoverEyes matches frame 0% of Bubu_Idle 1:1 — zero fade gap
          enterIdle(0);
        } else if (oneShotReturnClips.has(clipName)) {
          // Every one-shot clip ends at Bubu_Idle frame 0 (maxP = 0.0000m).
          // Switch directly at weight 1 with zero fadeIn gap so there is never a bind-pose snap!
          finishedAction.stop();
          enterIdle(0);
        } else if (clipName === 'Bubu_CoverEyes' && mode === 'covering') {
          setMode('covered');
        }
      });

      // Clean normal morph state immediately on frame 0
      applyFaceMorphs(0, 0, 0);
      setBlink(0, 0);

      triggerGreeting('first-visit');
      mixer.update(0.0);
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

  // Deduplicated TAB switch AND OS WINDOW switch detection
  let isTabHidden = document.hidden;
  let isOffscreen = false;
  const isPaused = () => isTabHidden || isOffscreen;
  // Use performance.now() directly instead of deprecated THREE.Clock
  let lastFrameMs = performance.now();
  const resetClock = () => {
    lastFrameMs = performance.now();
  };
  const getDeltaSec = () => {
    const now = performance.now();
    const dt = Math.max(0, (now - lastFrameMs) / 1000);
    lastFrameMs = now;
    return dt;
  };

  const markAway = () => {
    if (!awayAt) awayAt = performance.now();
  };

  const handleReturn = (kind: 'tab' | 'window') => {
    const awayMs = awayAt ? performance.now() - awayAt : 0;
    awayAt = 0;
    if (
      awayMs >= awayMinMs &&
      actions.Bubu_Greeting &&
      !suppressReturnGreeting &&
      !isPasswordMode() &&
      mode !== 'thinking'
    ) {
      onTabReturn?.(kind);
      triggerGreeting('tab-return');
    }
  };

  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const wasPaused = isPaused();
            isOffscreen = !entries[0]?.isIntersecting;
            if (wasPaused && !isPaused()) resetClock();
          },
          { threshold: 0.05 },
        )
      : null;
  observer?.observe(canvas);

  const onVisibility = () => {
    if (document.hidden) {
      isTabHidden = true;
      markAway();
    } else {
      isTabHidden = false;
      windowBlurred = false;
      resetClock();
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
      resetClock();
      handleReturn('window');
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('focus', onWindowFocus);

  const tiltEuler = new THREE.Euler();
  const tiltQuat = new THREE.Quaternion();
  let rafId = 0;

  // Safe elliptical clamp matching Blender v3 Bubu_Eye_Target drivers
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

    const dt = Math.min(getDeltaSec(), 0.05);
    mixer?.update(dt);

    const k = Math.min(1, dt * 12);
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

    const lookLerp = Math.min(1, dt * 10);
    smoothLook.x = THREE.MathUtils.lerp(smoothLook.x, pointer.nx, lookLerp);
    smoothLook.y = THREE.MathUtils.lerp(smoothLook.y, pointer.ny, lookLerp);

    const eyeWeight =
      mode === 'idle' || mode === 'peeking' || mode === 'thinking'
        ? 1.0
        : isPasswordMode() || mode === 'sleepy'
          ? 0.0
          : 0.35;

    // STATIONARY BLACK OUTER EYES (Bubu_Eye_L / Bubu_Eye_R are NEVER moved).
    // ONLY the inner white round highlights move smoothly inside the safe ellipse.
    const blend = pointer.active && eyeWeight > 0 ? eyeWeight : 0;
    const tOffX = smoothLook.x * MAX_DX;
    const tOffY = smoothLook.y * MAX_DY;
    smoothHi.x = THREE.MathUtils.lerp(smoothHi.x, tOffX, lookLerp);
    smoothHi.y = THREE.MathUtils.lerp(smoothHi.y, tOffY, lookLerp);

    if (hiL && hiBaseL && eyeCenterL) {
      const [clx, cly] = clampEllipse(
        hiBaseL.x - eyeCenterL.x + smoothHi.x * 0.95,
        hiBaseL.y - eyeCenterL.y + smoothHi.y * 0.95,
      );
      hiL.position.x = THREE.MathUtils.lerp(hiBaseL.x, eyeCenterL.x + clx, blend);
      hiL.position.y = THREE.MathUtils.lerp(hiBaseL.y, eyeCenterL.y + cly, blend);
    }
    if (hiR && hiBaseR && eyeCenterR) {
      const [crx, cry] = clampEllipse(
        hiBaseR.x - eyeCenterR.x + smoothHi.x * 0.95,
        hiBaseR.y - eyeCenterR.y + smoothHi.y * 0.95,
      );
      hiR.position.x = THREE.MathUtils.lerp(hiBaseR.x, eyeCenterR.x + crx, blend);
      hiR.position.y = THREE.MathUtils.lerp(hiBaseR.y, eyeCenterR.y + cry, blend);
    }

    // Subtle whole-body yaw/pitch toward cursor (strictly OFF during password & spin)
    if (bodyBone && !prefersReducedMotion && !isPasswordMode() && mode !== 'spin') {
      const bw = mode === 'idle' ? 0.9 : mode === 'hover' ? 0.5 : mode === 'thinking' ? 0.35 : 0.1;
      tiltEuler.set(
        -smoothLook.y * 0.065 * bw,
        smoothLook.x * 0.15 * bw,
        -smoothLook.x * 0.03 * bw,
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
      document.removeEventListener('pointerleave', onPointerLeaveWindow);
      window.removeEventListener('keydown', onKeyActivity);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
