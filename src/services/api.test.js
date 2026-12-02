import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeJwt } from '../test/jwtHelper'
import {
  AUTH_UNAUTHORIZED_EVENT,
  apiClient,
  homologarCategoria,
  normalizarProducto,
  obtenerCatalogoPublico,
  obtenerProductoPorCodigo,
  registrarUsuario,
} from './api'

describe('api service', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('maps legacy catalog categories to canonical MongoDB categories', () => {
    expect(homologarCategoria('Guitarras Acústicas')).toBe('Cuerdas')
    expect(homologarCategoria('Guitarras Eléctricas')).toBe('Cuerdas')
    expect(homologarCategoria('Bajos Eléctricos')).toBe('Cuerdas')
    expect(homologarCategoria('Baterías')).toBe('Percusion')
    expect(homologarCategoria('Percusión')).toBe('Percusion')
    expect(homologarCategoria('Teclados y Pianos')).toBe('Teclados')
    expect(homologarCategoria('Amplificadores')).toBe('Audio Pro')
    expect(homologarCategoria('Micrófonos')).toBe('Audio Pro')
    expect(homologarCategoria('Pedales de Efectos')).toBe('Audio Pro')
    expect(homologarCategoria('Estudio y Grabación')).toBe('Audio Pro')
    expect(homologarCategoria('Accesorios')).toBe('Accesorios')
    expect(homologarCategoria('Vientos')).toBe('Vientos')
  })

  it('normalizes backend and legacy products with consistent fields', () => {
    const normalized = normalizarProducto({
      codigo: 'G-FND-STRAT-01',
      nombre: 'Fender Stratocaster',
      categoria: 'Guitarras Eléctricas',
      precio_clp: 849990,
      stock_disponible: 5,
      especificaciones: { marca: 'Fender', modelo: 'Player', codigo_legacy: 'GE001' },
    })

    expect(normalized.categoria).toBe('Cuerdas')
    expect(normalized.subcategoria).toBe('Guitarras Eléctricas')
    expect(normalized.precio).toBe(849990)
    expect(normalized.precioClp).toBe(849990)
    expect(normalized.stock).toBe(5)
    expect(normalized.estado).toBe('ACTIVO')
    expect(normalized.codigoLegacy).toBe('GE001')
    expect(normalized.resenas).toEqual([])
  })

  it('queries public catalog with estado=ACTIVO and filters out DESCONTINUADO products', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [
        {
          codigo: 'G-FND-STRAT-01',
          nombre: 'Stratocaster Activa',
          categoria: 'Cuerdas',
          precio_clp: 849990,
          stock_disponible: 4,
          estado: 'ACTIVO',
        },
        {
          codigo: 'G-FND-OLD-02',
          nombre: 'Modelo Descontinuado',
          categoria: 'Cuerdas',
          precio_clp: 199990,
          stock_disponible: 0,
          estado: 'DESCONTINUADO',
        },
      ],
    })

    const result = await obtenerCatalogoPublico({ categoria: 'Cuerdas' })

    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    const [calledUrl] = globalThis.fetch.mock.calls[0]
    expect(calledUrl).toContain('/public/products?')
    expect(calledUrl).toContain('categoria=Cuerdas')
    expect(calledUrl).toContain('estado=ACTIVO')
    expect(result.offline).toBe(false)
    expect(result.items).toHaveLength(1)
    expect(result.items[0].codigo).toBe('G-FND-STRAT-01')
  })

  it('falls back to homologated local catalog when backend is unreachable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    globalThis.fetch.mockRejectedValueOnce(new Error('Network error'))

    const cuerdas = await obtenerCatalogoPublico({ categoria: 'Cuerdas' })
    expect(cuerdas.offline).toBe(true)
    expect(cuerdas.items).toHaveLength(13)
    expect(cuerdas.items.every((item) => item.categoria === 'Cuerdas')).toBe(true)

    globalThis.fetch.mockRejectedValueOnce(new Error('Network error'))
    const vientos = await obtenerCatalogoPublico({ categoria: 'Vientos' })
    expect(vientos.offline).toBe(true)
    expect(vientos.items).toHaveLength(0)
  })

  it('resolves product detail online, handles 404, and supports offline fallback', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        codigo: 'MIC-SHU-SM58-01',
        nombre: 'Shure SM58',
        categoria: 'Audio Pro',
        precio_clp: 119990,
        stock_disponible: 10,
        estado: 'ACTIVO',
      }),
    })

    const online = await obtenerProductoPorCodigo('MIC-SHU-SM58-01')
    expect(online.offline).toBe(false)
    expect(online.notFound).toBe(false)
    expect(online.producto.nombre).toBe('Shure SM58')

    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ message: 'Product not found' }),
    })
    const missing = await obtenerProductoPorCodigo('G-XXX-MISS-99')
    expect(missing.notFound).toBe(true)
    expect(missing.producto).toBeNull()

    vi.spyOn(console, 'warn').mockImplementation(() => {})
    globalThis.fetch.mockRejectedValueOnce(new Error('Offline'))
    const offline = await obtenerProductoPorCodigo('GA001')
    expect(offline.offline).toBe(true)
    expect(offline.notFound).toBe(false)
    expect(offline.producto.codigo).toBe('GA001')
    expect(offline.producto.categoria).toBe('Cuerdas')
  })

  it('dispatches unauthorized event and clears storage on HTTP 401', async () => {
    const validToken = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', validToken)
    localStorage.setItem('usuario', JSON.stringify({ username: 'admin', roles: ['ROLE_ADMIN'] }))

    const listener = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener)

    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Token revoked' }),
    })

    await expect(apiClient('/admin/dashboard/metrics')).rejects.toMatchObject({
      status: 401,
      message: 'Token revoked',
    })

    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('usuario')).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener)
  })

  it('clears expired token before request and does not attach stale Authorization header', async () => {
    const expiredToken = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) - 60,
    })
    localStorage.setItem('token', expiredToken)

    const listener = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener)

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [],
    })

    await apiClient('/public/products')

    const [, fetchOptions] = globalThis.fetch.mock.calls[0]
    expect(fetchOptions.headers.Authorization).toBeUndefined()
    expect(localStorage.getItem('token')).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)

    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener)
  })

  it('submits registration payload and exposes HTTP status on conflict', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ message: 'Username already exists' }),
    })

    await expect(
      registrarUsuario({
        username: 'admin',
        email: 'admin@sonidovivo.cl',
        password: 'password123',
      })
    ).rejects.toMatchObject({ status: 409 })
  })
})

describe('api service: boletas y usuarios', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    localStorage.clear()
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('requests receipts with paging and the optional status filter', async () => {
    const { obtenerBoletas, obtenerBoletaDetalle } = await import('./api')

    await obtenerBoletas({ page: 2, size: 10, estado: 'LIQUIDADA' })
    expect(globalThis.fetch.mock.calls[0][0]).toBe('/api/v1/boletas?page=2&size=10&estado=LIQUIDADA')

    await obtenerBoletas()
    expect(globalThis.fetch.mock.calls[1][0]).toBe('/api/v1/boletas?page=0&size=20')

    await obtenerBoletaDetalle(1001)
    expect(globalThis.fetch.mock.calls[2][0]).toBe('/api/v1/boletas/1001')
  })

  it('builds the admin user payloads and omits an empty password on update', async () => {
    const { crearUsuarioAdmin, actualizarUsuarioAdmin, cambiarEstadoUsuario } = await import('./api')

    await crearUsuarioAdmin({
      username: ' ana ',
      email: 'ana@sonidovivo.cl',
      password: 'clave123',
      role: 'VENDEDOR',
      clienteId: ' ',
    })
    expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual({
      username: 'ana',
      email: 'ana@sonidovivo.cl',
      password: 'clave123',
      role: 'VENDEDOR',
      clienteId: null,
      activo: true,
    })

    await actualizarUsuarioAdmin(5, { role: 'ADMIN', email: 'ana@sonidovivo.cl', password: '', clienteId: '3' })
    const put = globalThis.fetch.mock.calls[1]
    expect(put[0]).toBe('/api/v1/admin/users/5')
    expect(put[1].method).toBe('PUT')
    expect(JSON.parse(put[1].body)).toEqual({ role: 'ADMIN', email: 'ana@sonidovivo.cl', clienteId: '3' })

    await cambiarEstadoUsuario(5, false)
    const patch = globalThis.fetch.mock.calls[2]
    expect(patch[0]).toBe('/api/v1/admin/users/5/status')
    expect(JSON.parse(patch[1].body)).toEqual({ activo: false })
  })
})
