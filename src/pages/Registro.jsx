import { useState } from 'react'
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Registro() {
  const { register, isAuthenticated, usuario, logout } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errores, setErrores] = useState({})
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  if (isAuthenticated) {
    return (
      <div className="py-5 text-center">
        <Card className="border-0 shadow-sm mx-auto p-4" style={{ maxWidth: '500px' }}>
          <div style={{ fontSize: '3rem' }}>👤</div>
          <h1 className="h4 fw-bold mt-2">Ya tienes una sesión activa</h1>
          <p className="text-muted">
            Conectado como <strong>{usuario?.username}</strong> ({usuario?.roles?.join(', ')}).
          </p>
          <div className="d-flex justify-content-center gap-2 mt-3">
            <Button variant="primary" onClick={() => navigate('/productos')}>
              Ir al Catálogo
            </Button>
            <Button variant="outline-danger" onClick={() => logout()}>
              Cerrar Sesión
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const handleChange = (campo, valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }))
    if (errores[campo]) {
      setErrores((prev) => {
        const next = { ...prev }
        delete next[campo]
        return next
      })
    }
  }

  const validarFormulario = () => {
    const nextErrors = {}
    const username = form.username.trim()
    const email = form.email.trim()

    if (!username) {
      nextErrors.username = 'El nombre de usuario es obligatorio.'
    } else if (!USERNAME_REGEX.test(username)) {
      nextErrors.username =
        'Usa entre 3 y 40 caracteres (letras, números, punto, guion o guion bajo).'
    }

    if (!email) {
      nextErrors.email = 'El correo electrónico es obligatorio.'
    } else if (!EMAIL_REGEX.test(email)) {
      nextErrors.email = 'Ingresa un correo electrónico válido.'
    }

    if (!form.password) {
      nextErrors.password = 'La contraseña es obligatoria.'
    } else if (form.password.length < 6) {
      nextErrors.password = 'La contraseña debe tener al menos 6 caracteres.'
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = 'Confirma tu contraseña.'
    } else if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Las contraseñas no coinciden.'
    }

    setErrores(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    if (!validarFormulario()) return

    setLoading(true)
    try {
      const res = await register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      })

      if (res.authenticated) {
        navigate('/')
      } else {
        navigate('/login', {
          state: { registeredUsername: form.username.trim() },
        })
      }
    } catch (err) {
      if (err.status === 409) {
        setErrorMsg('El nombre de usuario o el correo electrónico ya se encuentran registrados.')
      } else if (err.status === 404 || err.status === 405) {
        setErrorMsg(
          'El endpoint de registro (POST /api/v1/auth/register) aún no está disponible en el servidor backend.'
        )
      } else {
        setErrorMsg(err.message || 'No fue posible completar el registro. Intenta nuevamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="register-page py-5">
      <Row className="justify-content-center">
        <Col xs={12} sm={10} md={8} lg={5}>
          <Card className="border-0 shadow-sm">
            <Card.Body className="p-4 p-md-5">
              <div className="text-center mb-4">
                <img
                  src="/assets/img/logo.svg"
                  alt="Sonido Vivo"
                  height="45"
                  className="mb-3"
                />
                <h1 className="h4 fw-bold">Crear Cuenta en Sonido Vivo</h1>
                <p className="text-muted small">
                  Regístrate como cliente para comprar en línea y publicar reseñas.
                </p>
              </div>

              {errorMsg && (
                <Alert variant="danger" dismissible onClose={() => setErrorMsg('')}>
                  {errorMsg}
                </Alert>
              )}

              <Form noValidate onSubmit={handleSubmit}>
                <Form.Group className="mb-3" controlId="registerUsername">
                  <Form.Label className="small fw-semibold">Nombre de Usuario</Form.Label>
                  <Form.Control
                    type="text"
                    value={form.username}
                    onChange={(e) => handleChange('username', e.target.value)}
                    isInvalid={Boolean(errores.username)}
                    placeholder="Ej: musico.valpo"
                    autoComplete="username"
                    required
                  />
                  <Form.Control.Feedback type="invalid">{errores.username}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3" controlId="registerEmail">
                  <Form.Label className="small fw-semibold">Correo Electrónico</Form.Label>
                  <Form.Control
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    isInvalid={Boolean(errores.email)}
                    placeholder="nombre@correo.cl"
                    autoComplete="email"
                    required
                  />
                  <Form.Control.Feedback type="invalid">{errores.email}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3" controlId="registerPassword">
                  <Form.Label className="small fw-semibold">Contraseña</Form.Label>
                  <Form.Control
                    type="password"
                    value={form.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    isInvalid={Boolean(errores.password)}
                    placeholder="Mínimo 6 caracteres"
                    autoComplete="new-password"
                    required
                  />
                  <Form.Control.Feedback type="invalid">{errores.password}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-4" controlId="registerConfirmPassword">
                  <Form.Label className="small fw-semibold">Confirmar Contraseña</Form.Label>
                  <Form.Control
                    type="password"
                    value={form.confirmPassword}
                    onChange={(e) => handleChange('confirmPassword', e.target.value)}
                    isInvalid={Boolean(errores.confirmPassword)}
                    placeholder="Repite tu contraseña"
                    autoComplete="new-password"
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {errores.confirmPassword}
                  </Form.Control.Feedback>
                </Form.Group>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-100 py-2 fw-semibold"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      Creando cuenta...
                    </>
                  ) : (
                    'Crear Cuenta'
                  )}
                </Button>
              </Form>

              <div className="text-center mt-4 pt-3 border-top small">
                <span className="text-muted">¿Ya tienes cuenta? </span>
                <Link to="/login" className="fw-semibold text-decoration-underline">
                  Inicia sesión aquí
                </Link>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default Registro
