import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import { iniciarSesionComo, mockApi } from '../test/session'
import UsuariosAdmin from './UsuariosAdmin'

const USUARIOS = [
  { id: 1, username: 'admin', email: 'admin@sonidovivo.cl', role: 'ROLE_ADMIN', clienteId: null, activo: true },
  { id: 2, username: 'musico_cl', email: 'musico@sonidovivo.cl', role: 'ROLE_CLIENTE', clienteId: '1', activo: true },
]

function renderUsuarios() {
  return render(
    <AuthProvider>
      <UsuariosAdmin />
    </AuthProvider>
  )
}

describe('UsuariosAdmin', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    iniciarSesionComo('ADMIN')
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('lists accounts with their role and status', async () => {
    mockApi({ 'GET /admin/users': USUARIOS })

    renderUsuarios()

    expect(await screen.findByText('musico_cl')).toBeInTheDocument()
    expect(screen.getByText('CLIENTE')).toBeInTheDocument()
    expect(screen.getAllByText('ACTIVA')).toHaveLength(2)
  })

  it('does not let an admin deactivate their own account', async () => {
    mockApi({ 'GET /admin/users': USUARIOS })

    renderUsuarios()
    await screen.findByText('musico_cl')

    expect(screen.getByRole('button', { name: 'Desactivar usuario admin' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Desactivar usuario musico_cl' })).toBeEnabled()
  })

  it('creates a user with the selected role and reloads the list', async () => {
    const user = userEvent.setup()
    const llamadas = mockApi({
      'GET /admin/users': USUARIOS,
      'POST /admin/users': { status: 201, body: { id: 3 } },
    })

    renderUsuarios()
    await screen.findByText('musico_cl')

    await user.click(screen.getByRole('button', { name: '+ Nuevo Usuario' }))
    await user.type(screen.getByLabelText('Nombre de usuario'), 'vendedor2')
    await user.type(screen.getByLabelText('Correo electrónico'), 'v2@sonidovivo.cl')
    await user.type(screen.getByLabelText('Contraseña'), 'clave123')
    await user.selectOptions(screen.getByLabelText('Rol'), 'VENDEDOR')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => {
      const post = llamadas.find((c) => c.metodo === 'POST')
      expect(post.body).toMatchObject({
        username: 'vendedor2',
        email: 'v2@sonidovivo.cl',
        role: 'VENDEDOR',
        clienteId: null,
        activo: true,
      })
    })
    expect(await screen.findByText(/Cuenta "vendedor2" creada/)).toBeInTheDocument()
  })

  it('validates the password length before calling the API', async () => {
    const user = userEvent.setup()
    const llamadas = mockApi({ 'GET /admin/users': USUARIOS })

    renderUsuarios()
    await screen.findByText('musico_cl')

    await user.click(screen.getByRole('button', { name: '+ Nuevo Usuario' }))
    await user.type(screen.getByLabelText('Nombre de usuario'), 'vendedor2')
    await user.type(screen.getByLabelText('Correo electrónico'), 'v2@sonidovivo.cl')
    await user.type(screen.getByLabelText('Contraseña'), '123')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('La contraseña debe tener al menos 6 caracteres.')).toBeInTheDocument()
    expect(llamadas.some((c) => c.metodo === 'POST')).toBe(false)
  })

  it('changes the role with PUT and toggles the status with PATCH', async () => {
    const user = userEvent.setup()
    const llamadas = mockApi({
      'GET /admin/users': USUARIOS,
      'PUT /admin/users/2': { ...USUARIOS[1], role: 'ROLE_VENDEDOR' },
      'PATCH /admin/users/2/status': { ...USUARIOS[1], activo: false },
    })

    renderUsuarios()
    await screen.findByText('musico_cl')

    await user.click(screen.getByRole('button', { name: 'Editar usuario musico_cl' }))
    await user.selectOptions(screen.getByLabelText('Rol'), 'VENDEDOR')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => {
      const put = llamadas.find((c) => c.metodo === 'PUT')
      expect(put.body).toMatchObject({ role: 'VENDEDOR', email: 'musico@sonidovivo.cl', clienteId: '1' })
      expect(put.body).not.toHaveProperty('password')
    })

    await user.click(await screen.findByRole('button', { name: 'Desactivar usuario musico_cl' }))
    await waitFor(() => {
      const patch = llamadas.find((c) => c.metodo === 'PATCH')
      expect(patch.body).toEqual({ activo: false })
    })
  })
})
