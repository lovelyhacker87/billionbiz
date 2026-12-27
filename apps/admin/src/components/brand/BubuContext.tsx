import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { BubuApi, BubuClickKind, BubuMode } from './bubuEngine';
import { type BubuSpeechEvent, getSpeechDurationMs, pickBubuLine } from './bubuSpeech';

interface SpeechState {
  text: string;
  key: number;
  visible: boolean;
}

interface BubuContextValue {
  speech: SpeechState;
  isRunningSideSwitch: boolean;
  registerApi: (api: BubuApi | null) => void;
  handleStateChange: (mode: BubuMode, reason: string | null) => void;
  handleHoverChange: (hovered: boolean) => void;
  handleClickBubu: (kind: BubuClickKind) => void;
  handleTabReturn: (kind: 'tab' | 'window') => void;
  say: (event: BubuSpeechEvent, opts?: { force?: boolean; customText?: string }) => void;
  onEmailFocus: (el?: HTMLElement | null) => void;
  onPasswordFocus: () => void;
  onPasswordBlur: (passwordVisible?: boolean) => void;
  onPasswordPeek: (visible: boolean, targetEl?: HTMLElement | null) => void;
  setPasswordStepActive: (active: boolean) => void;
  onReturnToEmail: (opts?: { keepReturnSuppression?: boolean }) => void;
  onRunSideSwitch: (direction: 'left' | 'right', durationMs?: number) => void;
  onSubmitting: (active: boolean) => void;
  onHappyJump: () => void;
  onError: () => void;
  onClearError: () => void;
  onSuccess: () => void;
}

const BubuContext = createContext<BubuContextValue | null>(null);

export function BubuProvider({ children }: { children: ReactNode }) {
  const apiRef = useRef<BubuApi | null>(null);
  const passwordVisibleOnBlurRef = useRef(false);
  const passwordStepActiveRef = useRef(false);
  const lastSayAtRef = useRef(0);
  const lastHoverSayAtRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seqRef = useRef(1);
  const [speech, setSpeech] = useState<SpeechState>({ text: '', key: 0, visible: false });
  const [isRunningSideSwitch, setIsRunningSideSwitch] = useState(false);

  useEffect(() => {
    return () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(switchTimerRef.current);
    };
  }, []);

  const hideBubble = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    setSpeech((s) => ({ ...s, visible: false }));
  }, []);

  const say = useCallback(
    (event: BubuSpeechEvent, opts?: { force?: boolean; customText?: string }) => {
      const now = Date.now();
      if (event === 'hover' && !opts?.force) {
        if (now - lastHoverSayAtRef.current < 4000) return;
        lastHoverSayAtRef.current = now;
      } else if (!opts?.force && now - lastSayAtRef.current < 350) {
        return;
      }
      lastSayAtRef.current = now;

      const text = opts?.customText ?? pickBubuLine(event);
      setSpeech({ text, key: seqRef.current++, visible: true });
      clearTimeout(hideTimerRef.current);

      const dur = getSpeechDurationMs(event);
      if (dur !== null) {
        hideTimerRef.current = setTimeout(() => {
          setSpeech((s) => ({ ...s, visible: false }));
        }, dur);
      }
    },
    [],
  );

  const registerApi = useCallback((api: BubuApi | null) => {
    apiRef.current = api;
    api?.setReturnGreetingSuppressed(passwordStepActiveRef.current);
  }, []);

  const setPasswordStepActive = useCallback((active: boolean) => {
    passwordStepActiveRef.current = active;
    apiRef.current?.setReturnGreetingSuppressed(active);
  }, []);

  const handleTabReturn = useCallback(
    (_kind: 'tab' | 'window') => {
      if (!passwordStepActiveRef.current) {
        say('tab-return', { force: true });
      }
    },
    [say],
  );

  const handleClickBubu = useCallback(
    (kind: BubuClickKind) => {
      say(kind, { force: true });
    },
    [say],
  );

  const handleStateChange = useCallback(
    (mode: BubuMode, reason: string | null) => {
      switch (mode) {
        case 'greeting':
          // Strict rule: Greeting bubbles ONLY for first-visit and tab/window return
          if (reason === 'first-visit') say('first-visit', { force: true });
          else if (reason === 'tab-return' && !passwordStepActiveRef.current) {
            say('tab-return', { force: true });
          }
          break;
        case 'stretch':
          say('stretch', { force: true });
          break;
        case 'hover':
          say('hover');
          break;
        case 'jump':
          if (reason === 'continue-success') {
            say('jump', { force: true, customText: 'Got it — let’s continue!' });
          } else if (reason !== 'click') {
            say('jump', { force: true });
          }
          break;
        case 'dance':
          if (reason !== 'click') say('dance', { force: true });
          break;
        case 'happy':
          if (reason !== 'click' && reason !== 'flourish') say('happy', { force: true });
          break;
        case 'spin':
          if (reason === 'success') say('success', { force: true });
          else if (reason !== 'click') say('spin', { force: true });
          break;
        case 'surprised':
          if (reason !== 'rapid-click') say('surprised', { force: true });
          break;
        case 'covering':
        case 'covered':
          say('password-focus', { force: true });
          break;
        case 'peeking':
          say('peeking', { force: true });
          break;
        case 'uncovering':
          if (passwordVisibleOnBlurRef.current) {
            passwordVisibleOnBlurRef.current = false;
            say('password-blur', {
              force: true,
              customText: 'Ready when you are — hit Sign in!',
            });
          } else {
            say('password-blur', { force: true });
          }
          break;
        case 'thinking':
          say('thinking', { force: true });
          break;
        case 'error':
        case 'error-enter':
          say('error', { force: true });
          break;
        case 'error-exit':
          hideBubble();
          break;
        case 'sleep-enter':
        case 'sleepy':
          say('sleepy', { force: true });
          break;
        case 'wake':
          say('wake', { force: true });
          break;
        case 'dragging':
        case 'landing':
        case 'running-back':
          hideBubble();
          break;
        case 'idle':
          if (reason === 'arrived-home') {
            say('arrived-home', { force: true });
          } else if (reason === 'activity' || reason === 'wake' || reason === 'hover') {
            say('wake', { force: true });
          }
          break;
      }
    },
    [say, hideBubble],
  );

  const handleHoverChange = useCallback(
    (hovered: boolean) => {
      if (!hovered) return;
      const mode = apiRef.current?.getMode();
      if (mode === 'idle' || mode === 'hover') {
        say('hover');
      }
    },
    [say],
  );

  const onEmailFocus = useCallback(
    (el?: HTMLElement | null) => {
      apiRef.current?.setContext('email', { targetEl: el ?? null });
      const mode = apiRef.current?.getMode();
      if (mode === 'idle' || mode === 'greeting' || mode === 'sleep-loop' || mode === 'sleepy') {
        say('email-focus');
      }
    },
    [say],
  );

  const onPasswordFocus = useCallback(() => {
    passwordVisibleOnBlurRef.current = false;
    apiRef.current?.resetInactivity();
    apiRef.current?.setContext('password');
  }, []);

  const onPasswordBlur = useCallback((passwordVisible = false) => {
    if (typeof document !== 'undefined' && (!document.hasFocus() || document.hidden)) return;
    passwordVisibleOnBlurRef.current = passwordVisible;
    apiRef.current?.uncoverEyes();
  }, []);

  const onReturnToEmail = useCallback((opts?: { keepReturnSuppression?: boolean }) => {
    if (!opts?.keepReturnSuppression) {
      passwordStepActiveRef.current = false;
    }
    passwordVisibleOnBlurRef.current = false;
    clearTimeout(hideTimerRef.current);
    setSpeech((s) => ({ ...s, visible: false }));
    apiRef.current?.resetToNormal(opts);
  }, []);

  const onRunSideSwitch = useCallback(
    (direction: 'left' | 'right', durationMs = 820) => {
      const api = apiRef.current;
      clearTimeout(switchTimerRef.current);
      hideBubble();
      if (!api) return;
      const reducedMotion =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      if (reducedMotion) return;

      setIsRunningSideSwitch(true);
      const yaw = direction === 'right' ? Math.PI / 2 : -Math.PI / 2;
      api.setRunYaw(yaw);
      api.startRunBack(1.12);

      // Ease turn smoothly back to front (0°) near the end of the slide
      const turnBackAt = Math.max(200, durationMs - 200);
      switchTimerRef.current = setTimeout(() => {
        apiRef.current?.setRunYaw(0);
        apiRef.current?.setRunTimeScale(0.68);
        switchTimerRef.current = setTimeout(() => {
          apiRef.current?.finishRunHome('side-switch');
          setIsRunningSideSwitch(false);
        }, 200);
      }, turnBackAt);
    },
    [hideBubble],
  );

  const onPasswordPeek = useCallback((visible: boolean, targetEl?: HTMLElement | null) => {
    if (visible) {
      apiRef.current?.setContext('password-peek', { targetEl: targetEl ?? null });
    } else {
      apiRef.current?.setPeek(false);
    }
  }, []);

  const onSubmitting = useCallback((active: boolean) => {
    if (active) apiRef.current?.setContext('loading');
    else apiRef.current?.setThinking(false);
  }, []);

  const onHappyJump = useCallback(() => {
    apiRef.current?.setThinking(false);
    apiRef.current?.clearError('continue-success');
    apiRef.current?.triggerJump('continue-success');
  }, []);

  const onError = useCallback(() => {
    apiRef.current?.setContext('error');
  }, []);

  const onClearError = useCallback(() => {
    apiRef.current?.clearError('input-changed');
  }, []);

  const onSuccess = useCallback(() => {
    apiRef.current?.setContext('success');
  }, []);

  const value = useMemo<BubuContextValue>(
    () => ({
      speech,
      isRunningSideSwitch,
      registerApi,
      handleStateChange,
      handleHoverChange,
      handleClickBubu,
      handleTabReturn,
      say,
      onEmailFocus,
      onPasswordFocus,
      onPasswordBlur,
      onPasswordPeek,
      setPasswordStepActive,
      onReturnToEmail,
      onRunSideSwitch,
      onSubmitting,
      onHappyJump,
      onError,
      onClearError,
      onSuccess,
    }),
    [
      speech,
      isRunningSideSwitch,
      registerApi,
      handleStateChange,
      handleHoverChange,
      handleClickBubu,
      handleTabReturn,
      say,
      onEmailFocus,
      onPasswordFocus,
      onPasswordBlur,
      onPasswordPeek,
      setPasswordStepActive,
      onReturnToEmail,
      onRunSideSwitch,
      onSubmitting,
      onHappyJump,
      onError,
      onClearError,
      onSuccess,
    ],
  );

  return <BubuContext.Provider value={value}>{children}</BubuContext.Provider>;
}

export function useBubuController(): BubuContextValue | null {
  return useContext(BubuContext);
}
