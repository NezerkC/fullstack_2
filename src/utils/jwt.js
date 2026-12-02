/**
 * Utilidades puras para inspeccionar y validar expiracion de tokens JWT en cliente.
 */

function decodeBase64Url(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padding = (4 - (normalized.length % 4)) % 4
  const padded = normalized + '='.repeat(padding)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/**
 * Decodifica el payload de un JWT sin verificar firma criptografica.
 * Retorna null si el token esta mal formado.
 */
export function parseJwtPayload(token) {
  if (typeof token !== 'string' || !token.trim()) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null

  try {
    const json = decodeBase64Url(parts[1])
    const payload = JSON.parse(json)
    return payload && typeof payload === 'object' ? payload : null
  } catch {
    return null
  }
}

/**
 * Indica si un JWT es invalido o ya supero su timestamp `exp` (en segundos Unix).
 */
export function isTokenExpired(token, nowMs = Date.now()) {
  const payload = parseJwtPayload(token)
  if (!payload) return true
  if (typeof payload.exp !== 'number') return false
  return payload.exp * 1000 <= nowMs
}

/**
 * Retorna los milisegundos restantes antes de la expiracion del JWT, o null si no tiene `exp`.
 */
export function getTokenRemainingMs(token, nowMs = Date.now()) {
  const payload = parseJwtPayload(token)
  if (!payload || typeof payload.exp !== 'number') return null
  return Math.max(0, payload.exp * 1000 - nowMs)
}

/**
 * Extrae metadatos basicos del usuario desde los claims del JWT.
 */
export function extractUserFromToken(token) {
  const payload = parseJwtPayload(token)
  if (!payload) return null

  const rawRoles = Array.isArray(payload.roles)
    ? payload.roles
    : typeof payload.role === 'string'
      ? [payload.role]
      : []

  return {
    username: payload.sub || payload.username || '',
    roles: rawRoles,
    email: payload.email || null,
    clienteId: payload.clienteId ?? payload.customerId ?? null,
  }
}
