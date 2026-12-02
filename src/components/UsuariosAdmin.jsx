import { useCallback, useEffect, useState } from 'react'
import { Alert, Badge, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { useAuth } from '../context/AuthContext'
import {
  actualizarUsuarioAdmin,
  cambiarEstadoUsuario,
  crearUsuarioAdmin,
  obtenerUsuarios,
} from '../services/api'

const ROLES = ['ADMIN', 'VENDEDOR', 'CLIENTE']

const ROL_BG = {
  ADMIN: 'danger',
  VENDEDOR: 'warning',
  CLIENTE: 'info',
}

export function rolSimple(role) {
  return String(role || '').replace(/^ROLE_/i, '').toUpperCase()
}

const FORM_VACIO = { username: '', email: '', password: '', role: 'CLIENTE', clienteId: '' }

/**
 * Mantenedor de cuentas (tabla USUARIO en Oracle): alta, edición de rol y activación/desactivación.
 * Solo se monta dentro del panel ADMIN; el backend exige ROLE_ADMIN en /api/v1/admin/users.
 */
function UsuariosAdmin() {
  const { usuario } = useAuth()
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [modalError, setModalError] = useState('')
  const [saving, setSaving] = useState(false)

  const cargar = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      setUsuarios(await obtenerUsuarios())
    } catch (err) {
      setUsuarios([])
      setErrorMsg(err.message || 'No se pudieron cargar los usuarios.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const abrirCrear = () => {
    setEditando(null)
    setForm(FORM_VACIO)
    setModalError('')
    setShowModal(true)
  }

  const abrirEditar = (u) => {
    setEditando(u)
    setForm({
      username: u.username,
      email: u.email || '',
      password: '',
      role: rolSimple(u.role),
      clienteId: u.clienteId || '',
    })
    setModalError('')
    setShowModal(true)
  }

  const cerrarModal = () => {
    if (!saving) setShowModal(false)
  }

  const handleChange = (campo) => (e) => setForm((prev) => ({ ...prev, [campo]: e.target.value }))

  const validar = () => {
    if (!editando) {
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(form.username.trim())) {
        return 'El usuario debe tener entre 3 y 50 caracteres (letras, números, punto, guion o guion bajo).'
      }
    }
    if (!form.email.trim()) return 'El correo electrónico es obligatorio.'
    if (!editando && form.password.length < 6) return 'La contraseña debe tener al menos 6 caracteres.'
    if (editando && form.password && form.password.length < 6) {
      return 'La nueva contraseña debe tener al menos 6 caracteres.'
    }
    return ''
  }

  const handleGuardar = async (e) => {
    e.preventDefault()
    const problema = validar()
    if (problema) {
      setModalError(problema)
      return
    }

    setSaving(true)
    setModalError('')
    try {
      if (editando) {
        await actualizarUsuarioAdmin(editando.id, form)
        setSuccessMsg(`Cuenta "${editando.username}" actualizada.`)
      } else {
        await crearUsuarioAdmin(form)
        setSuccessMsg(`Cuenta "${form.username.trim()}" creada.`)
      }
      setShowModal(false)
      await cargar()
    } catch (err) {
      setModalError(err.message || 'No se pudo guardar la cuenta.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActivo = async (u) => {
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await cambiarEstadoUsuario(u.id, !u.activo)
      setSuccessMsg(`Cuenta "${u.username}" ${u.activo ? 'desactivada' : 'activada'}.`)
      await cargar()
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo cambiar el estado de la cuenta.')
    }
  }

  return (
    <div className="usuarios-section">
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h1 className="h3 mb-1" style={{ fontFamily: 'var(--font-heading)' }}>
            Usuarios y Roles ({usuarios.length})
          </h1>
          <p className="text-muted small mb-0">
            Cuentas persistidas en Oracle <code>USUARIO</code> con rol ADMIN, VENDEDOR o CLIENTE.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={abrirCrear}>
          + Nuevo Usuario
        </button>
      </div>

      {errorMsg && (
        <Alert variant="danger" dismissible onClose={() => setErrorMsg('')}>
          {errorMsg}
        </Alert>
      )}
      {successMsg && (
        <Alert variant="success" dismissible onClose={() => setSuccessMsg('')}>
          {successMsg}
        </Alert>
      )}

      <div className="data-table-wrapper" tabIndex={0} role="region" aria-label="Tabla de usuarios">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Usuario</th>
              <th>Email</th>
              <th className="text-center">Rol</th>
              <th>Cliente vinculado</th>
              <th className="text-center">Estado</th>
              <th className="text-center">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="text-center py-4">
                  <Spinner animation="border" size="sm" className="me-2" />
                  Cargando usuarios...
                </td>
              </tr>
            )}
            {!loading &&
              usuarios.map((u) => {
                const esPropia = usuario?.username === u.username
                const rol = rolSimple(u.role)
                return (
                  <tr key={u.id}>
                    <td>
                      <code>{u.id}</code>
                    </td>
                    <td className="fw-bold">{u.username}</td>
                    <td>{u.email}</td>
                    <td className="text-center">
                      <Badge bg={ROL_BG[rol] || 'secondary'} text={rol === 'VENDEDOR' ? 'dark' : 'white'}>
                        {rol}
                      </Badge>
                    </td>
                    <td>{u.clienteId || '—'}</td>
                    <td className="text-center">
                      <Badge bg={u.activo ? 'success' : 'secondary'}>
                        {u.activo ? 'ACTIVA' : 'INACTIVA'}
                      </Badge>
                    </td>
                    <td className="text-center text-nowrap">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm py-1 px-2 me-1"
                        onClick={() => abrirEditar(u)}
                        aria-label={`Editar usuario ${u.username}`}
                      >
                        ✏️ Editar
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm py-1 px-2 ${u.activo ? 'btn-outline-danger' : 'btn-outline-primary'}`}
                        onClick={() => handleToggleActivo(u)}
                        disabled={esPropia}
                        title={esPropia ? 'No puedes desactivar tu propia cuenta' : undefined}
                        aria-label={`${u.activo ? 'Desactivar' : 'Activar'} usuario ${u.username}`}
                      >
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            {!loading && !errorMsg && usuarios.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-4 text-muted">
                  No hay usuarios registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal show={showModal} onHide={cerrarModal} centered>
        <Form onSubmit={handleGuardar} noValidate>
          <Modal.Header closeButton>
            <Modal.Title className="h5">
              {editando ? `Editar usuario: ${editando.username}` : 'Nuevo usuario'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {modalError && <Alert variant="danger">{modalError}</Alert>}

            {!editando && (
              <Form.Group className="mb-3" controlId="usrUsername">
                <Form.Label>Nombre de usuario</Form.Label>
                <Form.Control value={form.username} onChange={handleChange('username')} autoComplete="off" />
              </Form.Group>
            )}

            <Form.Group className="mb-3" controlId="usrEmail">
              <Form.Label>Correo electrónico</Form.Label>
              <Form.Control type="email" value={form.email} onChange={handleChange('email')} />
            </Form.Group>

            <Form.Group className="mb-3" controlId="usrPassword">
              <Form.Label>{editando ? 'Nueva contraseña (opcional)' : 'Contraseña'}</Form.Label>
              <Form.Control
                type="password"
                value={form.password}
                onChange={handleChange('password')}
                autoComplete="new-password"
              />
              {editando && (
                <Form.Text className="text-muted">Déjala vacía para conservar la actual.</Form.Text>
              )}
            </Form.Group>

            <Form.Group className="mb-3" controlId="usrRole">
              <Form.Label>Rol</Form.Label>
              <Form.Select value={form.role} onChange={handleChange('role')}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-1" controlId="usrCliente">
              <Form.Label>ID de cliente Oracle vinculado (opcional)</Form.Label>
              <Form.Control value={form.clienteId} onChange={handleChange('clienteId')} />
              <Form.Text className="text-muted">
                Une la cuenta con un cliente para que el rol CLIENTE vea sus boletas.
              </Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={cerrarModal} disabled={saving}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  )
}

export default UsuariosAdmin
