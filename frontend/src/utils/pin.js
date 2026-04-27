import bcrypt from 'bcryptjs'

const PIN_KEY = 'msme_pin_hash'

export async function setPin(pin) {
  const hash = await bcrypt.hash(pin, 10)
  localStorage.setItem(PIN_KEY, hash)
}

export async function verifyPin(pin) {
  const hash = localStorage.getItem(PIN_KEY)
  if (!hash) return false
  return bcrypt.compare(pin, hash)
}

export function hasPin() {
  return !!localStorage.getItem(PIN_KEY)
}

export function clearPin() {
  localStorage.removeItem(PIN_KEY)
}
