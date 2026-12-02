import { useEffect, useState } from 'react'
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Col,
  Form,
  Row,
  Spinner,
  Table,
} from 'react-bootstrap'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatearPrecioCLP, obtenerRutaImagen } from '../data/productos'
import { agregarResenaProducto, obtenerProductoPorCodigo } from '../services/api'

const CLAVES_OCULTAS_ESPEC = new Set([
  'imagen',
  'descripcion',
  'stock_critico',
  'codigo_legacy',
])

function formatearClaveEspecificacion(clave) {
  return String(clave || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letra) => letra.toUpperCase())
}

function renderEstrellas(calificacion) {
  const valor = Math.max(0, Math.min(5, Math.round(Number(calificacion) || 0)))
  return '★'.repeat(valor) + '☆'.repeat(5 - valor)
}

function ProductoDetalle() {
  const { codigo } = useParams()
  const location = useLocation()
  const { addToCart } = useCart()
  const { isAuthenticated, usuario } = useAuth()

  const [producto, setProducto] = useState(null)
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [cantidad, setCantidad] = useState(1)
  const [mensajeCarrito, setMensajeCarrito] = useState('')

  // Estado del formulario de reseña
  const [clienteResena, setClienteResena] = useState(() => usuario?.username || '')
  const [calificacion, setCalificacion] = useState(5)
  const [comentario, setComentario] = useState('')
  const [enviandoResena, setEnviandoResena] = useState(false)
  const [errorResena, setErrorResena] = useState('')
  const [exitoResena, setExitoResena] = useState('')

  useEffect(() => {
    if (usuario?.username) {
      setClienteResena((prev) => prev || usuario.username)
    }
  }, [usuario?.username])

  useEffect(() => {
    let montado = true
    setLoading(true)
    setNotFound(false)
    setImgError(false)
    setCantidad(1)
    setMensajeCarrito('')

    obtenerProductoPorCodigo(codigo)
      .then((res) => {
        if (!montado) return
        setProducto(res.producto)
        setOffline(Boolean(res.offline))
        setNotFound(Boolean(res.notFound || !res.producto))
      })
      .catch((err) => {
        if (!montado) return
        console.warn('Error cargando detalle de producto:', err)
        setNotFound(true)
      })
      .finally(() => {
        if (montado) setLoading(false)
      })

    return () => {
      montado = false
    }
  }, [codigo])

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-2 text-muted">Cargando ficha del instrumento...</p>
      </div>
    )
  }

  if (notFound || !producto) {
    return (
      <div className="py-5 text-center">
        <Card className="border-0 shadow-sm mx-auto p-4" style={{ maxWidth: '520px' }}>
          <div style={{ fontSize: '3rem' }}>🎸</div>
          <h1 className="h4 fw-bold mt-2">Producto no encontrado</h1>
          <p className="text-muted">
            No encontramos un instrumento con el código <code>{codigo}</code> en el catálogo.
          </p>
          <div className="d-flex justify-content-center gap-2 mt-2">
            <Link to="/productos" className="btn btn-primary">
              Volver al Catálogo
            </Link>
            <Link to="/" className="btn btn-outline-secondary">
              Ir al Inicio
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const srcImagen = obtenerRutaImagen(producto)
  const disponible = producto.estado === 'ACTIVO' && Number(producto.stock) > 0
  const stockCritico = Number(producto.stock) > 0 && Number(producto.stock) <= (producto.stockCritico ?? 3)
  const maxCantidad = Math.max(1, Number(producto.stock) || 1)
  const resenas = Array.isArray(producto.resenas) ? producto.resenas : []
  const promedioCalificacion = resenas.length
    ? (resenas.reduce((acc, r) => acc + Number(r.calificacion || 0), 0) / resenas.length).toFixed(1)
    : null

  const especificacionesTabla = [
    ['Código SKU', producto.codigo],
    ['Categoría', producto.categoria],
    ...(producto.subcategoria && producto.subcategoria !== producto.categoria
      ? [['Subcategoría', producto.subcategoria]]
      : []),
    ['Marca', producto.marca || 'Sonido Vivo'],
    ...(producto.modelo ? [['Modelo', producto.modelo]] : []),
    ...Object.entries(producto.especificaciones || {})
      .filter(
        ([k, v]) =>
          !CLAVES_OCULTAS_ESPEC.has(k) &&
          !['marca', 'modelo', 'subcategoria', 'tipo'].includes(k) &&
          v !== null &&
          v !== undefined &&
          String(v).trim() !== ''
      )
      .map(([k, v]) => [formatearClaveEspecificacion(k), String(v)]),
  ]

  const handleAgregarAlCarro = () => {
    if (!disponible) return
    const qty = Math.max(1, Math.min(Number(cantidad) || 1, maxCantidad))
    addToCart(producto, qty)
    setMensajeCarrito(
      `Se agregó ${qty} unidad${qty > 1 ? 'es' : ''} de "${producto.nombre}" al carrito.`
    )
  }

  const handleEnviarResena = async (e) => {
    e.preventDefault()
    setErrorResena('')
    setExitoResena('')

    const nombreCliente = clienteResena.trim()
    if (nombreCliente.length < 2) {
      setErrorResena('Ingresa un nombre válido (mínimo 2 caracteres).')
      return
    }
    if (comentario.trim().length > 500) {
      setErrorResena('El comentario no puede superar los 500 caracteres.')
      return
    }

    setEnviandoResena(true)
    try {
      const actualizado = await agregarResenaProducto(producto.codigo, {
        cliente: nombreCliente,
        calificacion,
        comentario: comentario.trim(),
      })
      setProducto(actualizado)
      setComentario('')
      setCalificacion(5)
      setExitoResena('¡Gracias! Tu reseña fue publicada en el catálogo.')
    } catch (err) {
      setErrorResena(err.message || 'No se pudo publicar la reseña.')
    } finally {
      setEnviandoResena(false)
    }
  }

  return (
    <div className="product-detail-page py-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <Breadcrumb className="mb-0 small">
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/' }}>
            Inicio
          </Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/productos' }}>
            Catálogo
          </Breadcrumb.Item>
          <Breadcrumb.Item active>{producto.nombre}</Breadcrumb.Item>
        </Breadcrumb>

        {offline ? (
          <span className="badge badge-critical p-2">⚠️ Modo Offline (Catálogo Local)</span>
        ) : (
          <span className="badge badge-ok p-2">🟢 En Línea con Backend Spring Boot</span>
        )}
      </div>

      {mensajeCarrito && (
        <Alert
          variant="success"
          dismissible
          onClose={() => setMensajeCarrito('')}
          className="d-flex justify-content-between align-items-center flex-wrap gap-2"
        >
          <span>{mensajeCarrito}</span>
          <Link to="/carrito" className="btn btn-sm btn-success">
            Ir al Carrito
          </Link>
        </Alert>
      )}

      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-4">
          <Row className="g-4 align-items-start">
            <Col xs={12} md={5}>
              <div
                className="rounded border bg-light d-flex align-items-center justify-content-center overflow-hidden position-relative"
                style={{ minHeight: '320px' }}
              >
                {!imgError && srcImagen ? (
                  <img
                    src={srcImagen}
                    alt={`${producto.nombre} (${producto.marca || ''} ${producto.modelo || ''})`.trim()}
                    className="img-fluid"
                    style={{ maxHeight: '380px', objectFit: 'contain' }}
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div style={{ fontSize: '4.5rem' }}>{producto.icono || '🎵'}</div>
                )}
              </div>
              <div className="d-flex flex-wrap gap-2 mt-3">
                <Badge bg="dark" className="font-monospace">
                  SKU: {producto.codigo}
                </Badge>
                {producto.codigoLegacy && producto.codigoLegacy !== producto.codigo && (
                  <Badge bg="secondary" className="font-monospace">
                    Ref: {producto.codigoLegacy}
                  </Badge>
                )}
                <Badge
                  bg={
                    producto.estado === 'ACTIVO'
                      ? 'success'
                      : producto.estado === 'AGOTADO'
                        ? 'warning'
                        : 'danger'
                  }
                  text={producto.estado === 'AGOTADO' ? 'dark' : 'white'}
                >
                  {producto.estado}
                </Badge>
              </div>
            </Col>

            <Col xs={12} md={7}>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <Badge bg="light" text="dark" className="border">
                  {producto.categoria}
                </Badge>
                {producto.subcategoria && producto.subcategoria !== producto.categoria && (
                  <Badge bg="light" text="secondary" className="border">
                    {producto.subcategoria}
                  </Badge>
                )}
                <span className="text-muted small text-uppercase fw-semibold">
                  {producto.marca}
                  {producto.modelo ? ` · ${producto.modelo}` : ''}
                </span>
              </div>

              <h1 className="h2 fw-bold mb-2">{producto.nombre}</h1>

              {promedioCalificacion && (
                <div className="mb-3 small text-muted">
                  <span style={{ color: 'var(--color-accent)', letterSpacing: '2px' }}>
                    {renderEstrellas(promedioCalificacion)}
                  </span>{' '}
                  <strong>{promedioCalificacion}</strong> ({resenas.length}{' '}
                  {resenas.length === 1 ? 'reseña' : 'reseñas'})
                </div>
              )}

              <div className="fs-2 fw-bold text-primary mb-3 tabular-nums">
                {formatearPrecioCLP(producto.precio)}
              </div>

              <p className="text-muted mb-4">
                {producto.descripcion ||
                  'Instrumento profesional certificado y calibrado por el equipo técnico de Sonido Vivo.'}
              </p>

              <div className="p-3 bg-light rounded border mb-4">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span className="fw-semibold">Disponibilidad en Bodega:</span>
                  {disponible ? (
                    <span className={stockCritico ? 'text-warning fw-bold' : 'text-success fw-bold'}>
                      {producto.stock} {producto.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}
                      {stockCritico ? ' (Últimas unidades)' : ''}
                    </span>
                  ) : (
                    <span className="text-danger fw-bold">
                      {producto.estado === 'DESCONTINUADO' ? 'Producto descontinuado' : 'Sin stock disponible'}
                    </span>
                  )}
                </div>
              </div>

              {disponible && (
                <Row className="g-2 align-items-end mb-3">
                  <Col xs={5} sm={4} md={3}>
                    <Form.Group controlId="detalleCantidad">
                      <Form.Label className="small fw-semibold mb-1">Cantidad</Form.Label>
                      <Form.Control
                        type="number"
                        min={1}
                        max={maxCantidad}
                        value={cantidad}
                        onChange={(e) => {
                          const parsed = Number.parseInt(e.target.value, 10)
                          if (Number.isNaN(parsed)) {
                            setCantidad(1)
                          } else {
                            setCantidad(Math.max(1, Math.min(parsed, maxCantidad)))
                          }
                        }}
                      />
                    </Form.Group>
                  </Col>
                  <Col xs={7} sm={8} md={9}>
                    <div className="d-flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        className="flex-grow-1"
                        onClick={handleAgregarAlCarro}
                      >
                        Añadir al Carro
                      </Button>
                      <Link to="/carrito" className="btn btn-outline-secondary">
                        Ver Carrito
                      </Link>
                    </div>
                  </Col>
                </Row>
              )}

              {!disponible && (
                <div className="mb-3">
                  <Button variant="secondary" disabled className="me-2">
                    No disponible para compra
                  </Button>
                  <Link to="/productos" className="btn btn-outline-primary">
                    Explorar otros instrumentos
                  </Link>
                </div>
              )}

              {producto.tags?.length > 0 && (
                <div className="mt-3 pt-3 border-top">
                  <span className="small text-muted me-2">Etiquetas:</span>
                  <div className="d-inline-flex flex-wrap gap-1">
                    {producto.tags.map((tag) => (
                      <Badge key={tag} bg="light" text="dark" className="border fw-normal">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Row className="g-4">
        <Col xs={12} lg={5}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Header className="bg-white py-3">
              <h2 className="h5 mb-0 fw-bold">Especificaciones Técnicas</h2>
            </Card.Header>
            <Card.Body className="p-0">
              <Table striped hover responsive className="mb-0 small">
                <tbody>
                  {especificacionesTabla.map(([etiqueta, valor]) => (
                    <tr key={etiqueta}>
                      <th scope="row" className="ps-3 text-muted" style={{ width: '42%' }}>
                        {etiqueta}
                      </th>
                      <td className="pe-3 fw-medium">{valor}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>

        <Col xs={12} lg={7}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <h2 className="h5 mb-0 fw-bold">Reseñas de Clientes ({resenas.length})</h2>
              {promedioCalificacion && (
                <Badge bg="warning" text="dark">
                  ★ {promedioCalificacion} / 5
                </Badge>
              )}
            </Card.Header>
            <Card.Body className="p-4">
              {resenas.length === 0 ? (
                <p className="text-muted small mb-4">
                  Aún no hay reseñas para este instrumento. ¡Sé el primero en compartir tu opinión!
                </p>
              ) : (
                <div className="d-flex flex-column gap-3 mb-4">
                  {resenas.map((resena, index) => (
                    <div
                      key={`${resena.cliente}-${resena.fecha || index}`}
                      className="p-3 bg-light rounded border"
                    >
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong>{resena.cliente}</strong>
                        <span style={{ color: 'var(--color-accent)' }}>
                          {renderEstrellas(resena.calificacion)}
                        </span>
                      </div>
                      {resena.comentario && <p className="mb-1 small">{resena.comentario}</p>}
                      {resena.fecha && (
                        <small className="text-muted">
                          {new Date(resena.fecha).toLocaleDateString('es-CL')}
                        </small>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-top">
                <h3 className="h6 fw-bold mb-3">Escribir una reseña</h3>
                {!isAuthenticated ? (
                  <Alert variant="light" className="border mb-0 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <span className="small text-muted">
                      Inicia sesión para publicar tu valoración sobre este producto.
                    </span>
                    <Link
                      to="/login"
                      state={{ from: location }}
                      className="btn btn-sm btn-primary"
                    >
                      Iniciar Sesión
                    </Link>
                  </Alert>
                ) : offline ? (
                  <Alert variant="warning" className="small mb-0">
                    Las reseñas requieren conexión activa con el backend Spring Boot.
                  </Alert>
                ) : (
                  <Form onSubmit={handleEnviarResena}>
                    {errorResena && (
                      <Alert variant="danger" dismissible onClose={() => setErrorResena('')}>
                        {errorResena}
                      </Alert>
                    )}
                    {exitoResena && (
                      <Alert variant="success" dismissible onClose={() => setExitoResena('')}>
                        {exitoResena}
                      </Alert>
                    )}
                    <Row className="g-3">
                      <Col xs={12} sm={7}>
                        <Form.Group controlId="resenaCliente">
                          <Form.Label className="small fw-semibold">Tu nombre</Form.Label>
                          <Form.Control
                            type="text"
                            value={clienteResena}
                            onChange={(e) => setClienteResena(e.target.value)}
                            maxLength={100}
                            required
                          />
                        </Form.Group>
                      </Col>
                      <Col xs={12} sm={5}>
                        <Form.Group controlId="resenaCalificacion">
                          <Form.Label className="small fw-semibold">Calificación</Form.Label>
                          <Form.Select
                            value={calificacion}
                            onChange={(e) => setCalificacion(Number(e.target.value))}
                          >
                            <option value={5}>5 estrellas — Excelente</option>
                            <option value={4}>4 estrellas — Muy bueno</option>
                            <option value={3}>3 estrellas — Bueno</option>
                            <option value={2}>2 estrellas — Regular</option>
                            <option value={1}>1 estrella — Mejorable</option>
                          </Form.Select>
                        </Form.Group>
                      </Col>
                      <Col xs={12}>
                        <Form.Group controlId="resenaComentario">
                          <div className="d-flex justify-content-between">
                            <Form.Label className="small fw-semibold">Comentario</Form.Label>
                            <small className="text-muted tabular-nums">
                              {comentario.length}/500
                            </small>
                          </div>
                          <Form.Control
                            as="textarea"
                            rows={3}
                            maxLength={500}
                            placeholder="Cuéntanos sobre el sonido, calidad de construcción o terminaciones..."
                            value={comentario}
                            onChange={(e) => setComentario(e.target.value)}
                          />
                        </Form.Group>
                      </Col>
                    </Row>
                    <div className="mt-3">
                      <Button type="submit" variant="primary" size="sm" disabled={enviandoResena}>
                        {enviandoResena ? (
                          <>
                            <Spinner animation="border" size="sm" className="me-2" />
                            Publicando...
                          </>
                        ) : (
                          'Publicar Reseña'
                        )}
                      </Button>
                    </div>
                  </Form>
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <div className="mt-4">
        <Link to="/productos" className="btn btn-outline-secondary btn-sm">
          ← Volver al Catálogo Completo
        </Link>
      </div>
    </div>
  )
}

export default ProductoDetalle
