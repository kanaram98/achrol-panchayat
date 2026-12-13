// Six boxes for a WhatsApp code: typing moves on, backspace moves back, pasting or autofill
// fills them all. Calls onComplete once all six are filled. Change resetKey to clear them.
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';

export function OtpBoxes({ onChange, onComplete, bad = false, disabled = false, label, resetKey = 0, autoFocus = true }: {
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
  bad?: boolean;
  disabled?: boolean;
  label: string;
  resetKey?: number;
  autoFocus?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(6).fill(''));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    setDigits(Array(6).fill(''));
    if (autoFocus || resetKey) boxes.current[0]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  function set(next: string[], typed: boolean) {
    setDigits(next);
    const code = next.join('');
    onChange?.(code);
    if (typed && code.length === 6) onComplete?.(code);
  }

  function fill(i: number, raw: string) {
    const typed = raw.replace(/\D/g, '');
    const next = [...digits];
    if (!typed) next[i] = '';
    for (let k = 0; k < typed.length && i + k < 6; k++) next[i + k] = typed[k];
    if (typed) boxes.current[Math.min(i + typed.length, 5)]?.focus();
    set(next, !!typed);
  }
  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      const next = [...digits];
      next[i - 1] = '';
      boxes.current[i - 1]?.focus();
      e.preventDefault();
      set(next, false);
    } else if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < 5) boxes.current[i + 1]?.focus();
  }
  function onPaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    fill(i, e.clipboardData.getData('text'));
  }

  return (
    <div className={`otp${bad ? ' err' : ''}`} role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input
          key={i} ref={(el) => { boxes.current[i] = el; }}
          value={d} inputMode="numeric" pattern="[0-9]*" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${i + 1}`} aria-invalid={bad} disabled={disabled}
          // A filled box that gets another digit keeps only the new one.
          onChange={(e) => fill(i, e.target.value.slice(d && e.target.value.length > 1 ? 1 : 0))}
          onKeyDown={(e) => onKey(i, e)} onPaste={(e) => onPaste(i, e)} onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
