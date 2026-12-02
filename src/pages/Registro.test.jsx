import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import Login from './Login'
import Registro from './Registro'

function renderRegistro() {
  return render(
    <MemoryRouter initialEntries={['/registro']}>
      <AuthProvider>
        <Routes>
          <Route path="/registro" element={<Registro />} />
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<div>Inicio Storefront</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Registro page', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('validates required inputs and password confirmation on client side', async () => {
    const user = userEvent.setup()
    renderRegistro()

    await user.click(screen.getByRole('button', { name: 'Crear Cuenta' }))
    expect(screen.getByText('El nombre de usuario es obligatorio.')).toBeInTheDocument()
    expect(screen.getByText('El correo electrónico es obligatorio.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Nombre de Usuario'), 'musico_cl')
    await user.type(screen.getByLabelText('Correo Electrónico'), 'musico@sonidovivo.cl')
    await user.type(screen.getByLabelText('Contraseña'), 'clave123')
    await user.type(screen.getByLabelText('Confirmar Contraseña'), 'otra456')
    await user.click(screen.getByRole('button', { name: 'Crear Cuenta' }))

    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('handles 409 conflict and redirects to login with prefilled username on 201', async () => {
    const user = userEvent.setup()

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({ message: 'Duplicate user' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: 7, username: 'musico_cl', role: 'ROLE_CLIENTE' }),
      })

    renderRegistro()

    await user.type(screen.getByLabelText('Nombre de Usuario'), 'musico_cl')
    await user.type(screen.getByLabelText('Correo Electrónico'), 'musico@sonidovivo.cl')
    await user.type(screen.getByLabelText('Contraseña'), 'clave123')
    await user.type(screen.getByLabelText('Confirmar Contraseña'), 'clave123')
    await user.click(screen.getByRole('button', { name: 'Crear Cuenta' }))

    await waitFor(() => {
      expect(
        screen.getByText(/ya se encuentran registrados/i)
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Crear Cuenta' }))

    await waitFor(() => {
      expect(screen.getByText(/Cuenta registrada correctamente/i)).toBeInTheDocument()
    })
    expect(screen.getByLabelText('Usuario')).toHaveValue('musico_cl')
  })
})
