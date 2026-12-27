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
import type { BubuApi, BubuMode } from './bubuEngine';
import { type BubuSpeechEvent, getSpeechDurationMs, pickBubuLine } from './bubuSpeech';

interface SpeechState {
  text: string;
  key: number;
  visible: boolean;
}

interface BubuContextValue {
  speech: SpeechState;
  registerApi: (api: BubuApi | null) => void;
  handleStateChange: (mode: BubuMode, reason: string | null) => void;
  handleHoverChange: (hovered: boolean) => void;
  say: (event: BubuSpeechEvent, opts?: { force?: boolean; customText?: string }) => void;
  onEmailFocus: (el?: HTMLElement | null) => void;
  onPasswordFocus: () => void;
  onPasswordBlur: (passwordVisible?: boolean) => void;
  onPasswordPeek: (visible: boolean, targetEl?: HTMLElement | null) => void;
  setPasswordStepActive: (active: boolean) => void;
  onReturnToEmail: (opts?: { keepReturnSuppression?: boolean }) => void;
  onSubmitting: (active: boolean) => void;
  onHappyJump: () => void;
  onError: () => void;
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
  const idleHintTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seqRef = useRef(1);
  const [speech, setSpeech] = useState<SpeechState>({ text: '', key: 0, visible: false });

  const scheduleIdleHint = useCallback((delayMs = 15000 + Math.random() * 5000) => {
    clearTimeout(idleHintTimerRef.current);
    idleHintTimerRef.current = setTimeout(() => {
      const m = apiRef.current?.getMode();
      if (m === 'idle') {
        const line = pickBubuLine('idle');
        setSpeech({ text: line, key: seqRef.current++, visible: true });
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => {
          setSpeech((s) => ({ ...s, visible: false }));
        }, 3800);
      }
      scheduleIdleHint(16000 + Math.random() * 6000);
    }, delayMs);
  }, []);

  useEffect(() => {
    scheduleIdleHint(16000);
    return () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(idleHintTimerRef.current);
    };
  }, [scheduleIdleHint]);

  const say = useCallback(
    (event: BubuSpeechEvent, opts?: { force?: boolean; customText?: string }) => {
      const now = Date.now();
      if (event === 'hover' && !opts?.force) {
        // Throttle hover bubbles (>= 4s cooldown) so they never spam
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
      hideTimerRef.current = setTimeout(() => {
        setSpeech((s) => ({ ...s, visible: false }));
      }, dur);
      scheduleIdleHint(17000 + Math.random() * 5000);
    },
    [scheduleIdleHint],
  );

  const registerApi = useCallback((api: BubuApi | null) => {
    apiRef.current = api;
    api?.setReturnGreetingSuppressed(passwordStepActiveRef.current);
  }, []);

  const setPasswordStepActive = useCallback((active: boolean) => {
    passwordStepActiveRef.current = active;
    apiRef.current?.setReturnGreetingSuppressed(active);
  }, []);

  const handleStateChange = useCallback(
    (mode: BubuMode, reason: string | null) => {
      switch (mode) {
        case 'greeting':
          // Strict rule: Greeting bubbles ONLY for first-visit and tab/window return
          // (never when staying on a password step)
          if (reason === 'tab-return') {
            if (!passwordStepActiveRef.current) say('tab-return', { force: true });
          } else if (reason === 'first-visit') say('first-visit', { force: true });
          break;
        case 'hover':
          say('hover');
          break;
        case 'jump':
          if (reason === 'continue-success') {
            say('jump', { force: true, customText: 'Got it — let’s continue!' });
          } else {
            say('jump', { force: true });
          }
          break;
        case 'dance':
          say('dance', { force: true });
          break;
        case 'happy':
          if (reason === 'click') say('happy', { force: true });
          break;
        case 'spin':
          if (reason === 'success') say('success', { force: true });
          else if (reason === 'click') say('spin', { force: true });
          break;
        case 'surprised':
          say('surprised', { force: true });
          break;
        case 'covering':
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
          say('error', { force: true });
          break;
        case 'sleepy':
          say('sleepy', { force: true });
          break;
        case 'idle':
          if (reason === 'activity' || reason === 'wake' || reason === 'hover') {
            say('wake', { force: true });
          }
          break;
      }
    },
    [say],
  );

  const handleHoverChange = useCallback(
    (hovered: boolean) => {
      if (!hovered) return;
      const mode = apiRef.current?.getMode();
      if (mode === 'idle' || mode === 'sleepy' || mode === 'hover') {
        say('hover');
      }
    },
    [say],
  );

  const onEmailFocus = useCallback(
    (el?: HTMLElement | null) => {
      apiRef.current?.setContext('email', { targetEl: el ?? null });
      const mode = apiRef.current?.getMode();
      if (mode === 'idle' || mode === 'greeting' || mode === 'sleepy') {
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
    // Switching browser tab or OS window blurs the input automatically — keep Bubu's exact state!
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
    apiRef.current?.triggerJump('continue-success');
  }, []);

  const onError = useCallback(() => {
    apiRef.current?.setContext('error');
  }, []);

  const onSuccess = useCallback(() => {
    apiRef.current?.setContext('success');
  }, []);

  const value = useMemo<BubuContextValue>(
    () => ({
      speech,
      registerApi,
      handleStateChange,
      handleHoverChange,
      say,
      onEmailFocus,
      onPasswordFocus,
      onPasswordBlur,
      onPasswordPeek,
      setPasswordStepActive,
      onReturnToEmail,
      onSubmitting,
      onHappyJump,
      onError,
      onSuccess,
    }),
    [
      speech,
      registerApi,
      handleStateChange,
      handleHoverChange,
      say,
      onEmailFocus,
      onPasswordFocus,
      onPasswordBlur,
      onPasswordPeek,
      setPasswordStepActive,
      onReturnToEmail,
      onSubmitting,
      onHappyJump,
      onError,
      onSuccess,
    ],
  );

  return <BubuContext.Provider value={value}>{children}</BubuContext.Provider>;
}

export function useBubuController(): BubuContextValue | null {
  return useContext(BubuContext);
}
