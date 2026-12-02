import { vi } from 'vitest'
import { makeJwt } from './jwtHelper'

const ROLES = {
  ADMIN: { username: 'admin', roles: ['ROLE_ADMIN'] },
  VENDEDOR: { username: 'vendedor', roles: ['ROLE_VENDEDOR'] },
  CLIENTE: { username: 'usuario', roles: ['ROLE_CLIENTE'] },
}

/** Deja una sesión válida en localStorage para el rol indicado (ADMIN, VENDEDOR o CLIENTE). */
export function iniciarSesionComo(rol) {
  const { username, roles } = ROLES[rol]
  const token = makeJwt({ sub: username, roles, exp: Math.floor(Date.now() / 1000) + 3600 })
  localStorage.setItem('token', token)
  localStorage.setItem('usuario', JSON.stringify({ username, roles }))
}

/**
 * Reemplaza fetch por un enrutador: cada clave es "METODO /ruta-sin-base" (sin query) y
 * su valor devuelve el cuerpo JSON o un objeto { status, body }.
 */
export function mockApi(rutas) {
  const llamadas = []
  globalThis.fetch = vi.fn(async (url, options = {}) => {
    const metodo = (options.method || 'GET').toUpperCase()
    const ruta = String(url).replace(/^\/api\/v1/, '')
    llamadas.push({ metodo, ruta, body: options.body ? JSON.parse(options.body) : undefined })
    const clave = `${metodo} ${ruta.split('?')[0]}`
    const handler = rutas[clave]
    if (!handler) {
      return { ok: false, status: 404, json: async () => ({ message: `Sin mock para ${clave}` }) }
    }
    const resultado = typeof handler === 'function' ? handler(ruta, options) : handler
    if (resultado && typeof resultado === 'object' && typeof resultado.status === 'number') {
      return {
        ok: resultado.status < 400,
        status: resultado.status,
        json: async () => resultado.body ?? {},
      }
    }
    return { ok: true, status: 200, json: async () => resultado }
  })
  return llamadas
}
