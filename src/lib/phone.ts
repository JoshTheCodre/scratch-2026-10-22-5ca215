/** Nigerian numbers to +234…; other numbers keep their + and digits. Null when not a plausible number. */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  let digits = trimmed.replace(/[^\d]/g, '')
  if (trimmed.startsWith('+')) digits = digits.replace(/^0+/, '')
  else if (digits.startsWith('0') && digits.length === 11) digits = `234${digits.slice(1)}`
  else if (digits.length === 10 && /^[789]/.test(digits)) digits = `234${digits}`
  if (digits.length < 10 || digits.length > 15) return null
  return `+${digits}`
}

/** "+2348031234567" → "0803 123 4567"; other countries stay international. */
export function displayPhone(phone: string): string {
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(phone)
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : phone
}
