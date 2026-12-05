'use client'

import React, { useState } from 'react'

export function evaluatePasswordStrength(pw: string): {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  colorClass: string
  isValid: boolean
} {
  if (!pw) {
    return { score: 0, label: 'Chưa nhập', colorClass: 'bg-slate-200', isValid: false }
  }
  let pts = 0
  if (pw.length >= 8) pts += 1
  if (pw.length >= 12) pts += 1
  if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) pts += 1
  if (/[^A-Za-z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) pts += 1

  const score = Math.min(4, pts) as 0 | 1 | 2 | 3 | 4
  const isValid = pw.length >= 8 && /[A-Za-z]/.test(pw) && /[0-9]/.test(pw)

  if (!isValid || score <= 1) {
    return { score: 1, label: 'Yếu (cần ≥ 8 ký tự gồm chữ & số)', colorClass: 'bg-[#DC2626]', isValid: false }
  }
  if (score === 2) {
    return { score: 2, label: 'Trung bình (hợp lệ)', colorClass: 'bg-[#FACC15]', isValid: true }
  }
  if (score === 3) {
    return { score: 3, label: 'Khá mạnh', colorClass: 'bg-[#F97316]', isValid: true }
  }
  return { score: 4, label: 'Rất mạnh', colorClass: 'bg-[#16A34A]', isValid: true }
}

interface PasswordInputProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
  placeholder?: string
  error?: string
  showStrength?: boolean
  darkTheme?: boolean
  required?: boolean
}

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder = '••••••••',
  error,
  showStrength = false,
  darkTheme = false,
  required = true,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  const strength = showStrength ? evaluatePasswordStrength(value) : null

  return (
    <div>
      <label
        htmlFor={id}
        className={`block text-xs font-semibold mb-1.5 ${darkTheme ? 'text-slate-200' : 'text-[#111827]'}`}
      >
        {label} {required && <span className="text-[#DC2626]">*</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className={`w-full px-3.5 py-2.5 pr-11 rounded-xl border text-xs transition-colors focus:outline-hidden ${
            darkTheme
              ? 'bg-[#1E293B] border-[#374151] text-white placeholder:text-slate-500 focus:border-[#F97316]'
              : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#111827] placeholder:text-slate-400 focus:bg-white focus:border-[#111827]'
          } ${error ? 'border-[#DC2626]' : ''}`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-xs ${
            darkTheme ? 'text-slate-400 hover:text-white' : 'text-[#64748B] hover:text-[#111827]'
          }`}
        >
          {visible ? (
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
            </svg>
          ) : (
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )}
        </button>
      </div>

      {showStrength && value.length > 0 && strength && (
        <div className="mt-2 space-y-1">
          <div className="grid grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-1 rounded-full transition-colors ${
                  step <= strength.score ? strength.colorClass : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">
            Độ mạnh: <span className="font-semibold text-[#111827]">{strength.label}</span>
          </p>
        </div>
      )}

      {error && <p className="text-[11px] font-medium text-[#DC2626] mt-1">{error}</p>}
    </div>
  )
}
