"use client";

import { useRef } from "react";

export function OtpInput({
  value,
  onChange,
  disabled = false,
  idPrefix = "otp",
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function updateAt(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    const currentDigit = digits[index];

    if (!cleaned) {
      const nextArr = [...digits];
      nextArr[index] = "";
      onChange(nextArr.join(""));
      return;
    }

    // Typing over an existing digit when browser didn't replace selection (e.g. "29" or "92")
    if (cleaned.length === 2 && currentDigit) {
      const replacement =
        cleaned[0] === currentDigit
          ? cleaned[1]
          : cleaned[1] === currentDigit
            ? cleaned[0]
            : cleaned[cleaned.length - 1];
      const nextArr = [...digits];
      nextArr[index] = replacement;
      onChange(nextArr.join(""));
      if (index < 5) {
        inputsRef.current[index + 1]?.focus();
      }
      return;
    }

    // Multi-digit autofill (e.g. SMS/email one-time-code)
    if (cleaned.length > 1) {
      const nextArr = [...digits];
      const start = cleaned.length >= 6 ? 0 : Math.min(index, value.length);
      for (let i = 0; i < cleaned.length && start + i < 6; i++) {
        nextArr[start + i] = cleaned[i];
      }
      const nextVal = nextArr.join("").slice(0, 6);
      onChange(nextVal);
      const focusIdx = Math.min(5, start + cleaned.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    // Single digit typed: clamp target slot to first empty slot if typing past the end
    const targetIdx = Math.min(index, value.length);
    const nextArr = [...digits];
    nextArr[targetIdx] = cleaned;
    onChange(nextArr.join(""));
    if (targetIdx < 5) {
      inputsRef.current[targetIdx + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const nextArr = [...digits];
      nextArr[index - 1] = "";
      onChange(nextArr.join(""));
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(index: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    if (pasted.length === 6) {
      onChange(pasted);
      inputsRef.current[5]?.focus();
      return;
    }
    const nextArr = [...digits];
    const start = Math.min(index, value.length);
    for (let i = 0; i < pasted.length && start + i < 6; i++) {
      nextArr[start + i] = pasted[i];
    }
    onChange(nextArr.join("").slice(0, 6));
    const focusIdx = Math.min(5, start + pasted.length);
    inputsRef.current[focusIdx]?.focus();
  }

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="Mã OTP 6 chữ số">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          id={`${idPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={6}
          disabled={disabled}
          aria-label={`Chữ số OTP thứ ${idx + 1}`}
          value={digit}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          className="h-12 w-full rounded-xl border border-slate-300 bg-white text-center font-mono text-lg font-bold text-[#0F172A] transition outline-none focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/20 disabled:bg-slate-50 disabled:opacity-60"
        />
      ))}
    </div>
  );
}
