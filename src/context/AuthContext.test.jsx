import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTH_UNAUTHORIZED_EVENT } from '../services/api'
import { makeJwt } from '../test/jwtHelper'
import { AuthProvider, useAuth } from './AuthContext'

function AuthProbe() {
  const {
    isAuthenticated,
    isAdmin,
    isCliente,
    usuario,
    sessionExpired,
    login,
    register,
    logout,
  } = useAuth()

  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'authenticated' : 'anonymous'}</span>
      <span data-testid="auth-role">{isAdmin ? 'ADMIN' : isCliente ? 'CLIENTE' : 'NONE'}</span>
      <span data-testid="auth-user">{usuario?.username || ''}</span>
      <span data-testid="auth-expired">{sessionExpired ? 'expired' : 'active'}</span>
      <button type="button" onClick={() => login('admin', 'admin123')}>
        DoLogin
      </button>
      <button
        type="button"
        onClick={() =>
          register({
            username: 'nuevo_cliente',
            email: 'nuevo@sonidovivo.cl',
            password: 'secret123',
          })
        }
      >
        DoRegister
      </button>
      <button type="button" onClick={() => logout()}>
        DoLogout
      </button>
    </div>
  )
}

describe('AuthContext', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('clears expired JWT on initial hydration and sets sessionExpired flag', () => {
    const expired = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) - 30,
    })
    localStorage.setItem('token', expired)
    localStorage.setItem('usuario', JSON.stringify({ username: 'admin', roles: ['ROLE_ADMIN'] }))

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous')
    expect(screen.getByTestId('auth-expired')).toHaveTextContent('expired')
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('hydrates valid JWT and logs out automatically on unauthorized event', async () => {
    const valid = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', valid)

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
    expect(screen.getByTestId('auth-role')).toHaveTextContent('ADMIN')
    expect(screen.getByTestId('auth-user')).toHaveTextContent('admin')

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT))
    })

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous')
      expect(screen.getByTestId('auth-expired')).toHaveTextContent('expired')
    })
  })

  it('logs in and registers users with JWT persistence', async () => {
    const user = userEvent.setup()
    const adminToken = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    const clientToken = makeJwt({
      sub: 'nuevo_cliente',
      roles: ['ROLE_CLIENTE'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          token: adminToken,
          username: 'admin',
          roles: ['ROLE_ADMIN'],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          token: clientToken,
          username: 'nuevo_cliente',
          roles: ['ROLE_CLIENTE'],
        }),
      })

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    )

    await user.click(screen.getByText('DoLogin'))
    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('auth-role')).toHaveTextContent('ADMIN')
    })

    await user.click(screen.getByText('DoLogout'))
    expect(screen.getByTestId('auth-status')).toHaveTextContent('anonymous')

    await user.click(screen.getByText('DoRegister'))
    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('auth-role')).toHaveTextContent('CLIENTE')
      expect(screen.getByTestId('auth-user')).toHaveTextContent('nuevo_cliente')
    })
  })
})
