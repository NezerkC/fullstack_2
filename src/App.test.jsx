import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { makeJwt } from './test/jwtHelper'

describe('App routing & access guards', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Offline in unit test'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('renders /registro route cleanly', () => {
    render(
      <MemoryRouter initialEntries={['/registro']}>
        <App />
      </MemoryRouter>
    )

    expect(screen.getByRole('heading', { name: 'Crear Cuenta en Sonido Vivo' })).toBeInTheDocument()
  })

  it('renders /producto/:codigo route cleanly via offline fallback', async () => {
    render(
      <MemoryRouter initialEntries={['/producto/GA001']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Guitarra Acústica Folk' })).toBeInTheDocument()
    })
  })

  it('redirects /admin to /login with expired-session warning when stored JWT is expired', async () => {
    const expired = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) - 120,
    })
    localStorage.setItem('token', expired)
    localStorage.setItem('usuario', JSON.stringify({ username: 'admin', roles: ['ROLE_ADMIN'] }))

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Acceso a Sonido Vivo')).toBeInTheDocument()
    })
    expect(screen.getByText(/Tu sesión expiró/i)).toBeInTheDocument()
  })

  it('blocks ROLE_CLIENTE from accessing /admin and redirects to home', async () => {
    const clientToken = makeJwt({
      sub: 'usuario',
      roles: ['ROLE_CLIENTE'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', clientToken)
    localStorage.setItem(
      'usuario',
      JSON.stringify({ username: 'usuario', roles: ['ROLE_CLIENTE'] })
    )

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/Instrumentos Destacados/i)).toBeInTheDocument()
    })
  })
})
