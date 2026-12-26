import { cn } from '@billionbiz/ui';
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from 'react';

interface OtpBoxInputProps {
  value: string;
  onChange: (next: string) => void;
  onComplete: (code: string) => void;
  disabled?: boolean;
  error?: boolean;
}

export function OtpBoxInput({ value, onChange, onComplete, disabled, error }: OtpBoxInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const updateAt = (index: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) return;
    const nextArr = [...digits];
    nextArr[index] = clean.slice(-1);
    const nextValue = nextArr.join('').slice(0, 6);
    onChange(nextValue);

    if (index < 5) {
      refs.current[index + 1]?.focus();
    }
    if (nextValue.length === 6 && /^\d{6}$/.test(nextValue)) {
      onComplete(nextValue);
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const nextArr = [...digits];
      if (nextArr[index]) {
        nextArr[index] = '';
        onChange(nextArr.join(''));
      } else if (index > 0) {
        nextArr[index - 1] = '';
        onChange(nextArr.join(''));
        refs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    refs.current[focusIdx]?.focus();
    if (pasted.length === 6) {
      onComplete(pasted);
    }
  };

  const slotKeys = ['otp-0', 'otp-1', 'otp-2', 'otp-3', 'otp-4', 'otp-5'];

  return (
    <fieldset
      className="grid w-full grid-cols-6 gap-2 border-0 p-0 sm:gap-2.5"
      aria-label="6-digit verification code"
    >
      {digits.map((digit, i) => (
        <input
          key={slotKeys[i]}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={digit}
          placeholder="·"
          onChange={(e) => updateAt(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          aria-label={`Digit ${i + 1}`}
          className={cn(
            'h-[52px] w-full rounded-[10px] border text-center text-[20px] font-semibold tabular-nums transition-all placeholder:text-[#C4C1B6] focus:outline-none focus:ring-[3px]',
            error
              ? 'border-[#A8341F] bg-[#F4DBD3]/35 text-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/20'
              : digit
                ? 'border-[#064652] bg-[#E6EFF0]/55 text-[#053B45] focus:border-[#064652] focus:ring-[#04535A]/20'
                : 'border-[#8F9189] bg-white text-[#1B1D1A] hover:border-[#064652]/70 focus:border-[#064652] focus:ring-[#04535A]/20',
            disabled && 'cursor-not-allowed opacity-55',
          )}
        />
      ))}
    </fieldset>
  );
}
