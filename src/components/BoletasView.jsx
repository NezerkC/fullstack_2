import { useCallback, useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap'
import { obtenerBoletaDetalle, obtenerBoletas } from '../services/api'

const PAGE_SIZE = 20
const ESTADOS = ['PENDIENTE', 'LIQUIDADA', 'ANULADA']

const ESTADO_BG = {
  PENDIENTE: 'warning',
  LIQUIDADA: 'success',
  ANULADA: 'secondary',
}

export function formatearMontoBoleta(valor) {
  return `$${Number(valor || 0).toLocaleString('es-CL')}`
}

export function formatearFechaBoleta(valor) {
  if (!valor) return '—'
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return String(valor)
  return fecha.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

/**
 * Lista y detalle de boletas, reutilizable por ADMIN, VENDEDOR y CLIENTE.
 * El backend decide el alcance: ADMIN/VENDEDOR ven todas y CLIENTE solo las propias.
 */
function BoletasView({ titulo = 'Boletas y Órdenes', mostrarCliente = true }) {
  const [boletas, setBoletas] = useState([])
  const [page, setPage] = useState(0)
  const [estado, setEstado] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const [detalle, setDetalle] = useState(null)
  const [detalleLoading, setDetalleLoading] = useState(false)
  const [detalleError, setDetalleError] = useState('')

  const cargar = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const data = await obtenerBoletas({ page, size: PAGE_SIZE, estado: estado || undefined })
      setBoletas(data)
    } catch (err) {
      setBoletas([])
      setErrorMsg(err.message || 'No se pudieron cargar las boletas.')
    } finally {
      setLoading(false)
    }
  }, [page, estado])

  useEffect(() => {
    cargar()
  }, [cargar])

  const abrirDetalle = async (boleta) => {
    setDetalle({ ...boleta, lines: [] })
    setDetalleError('')
    setDetalleLoading(true)
    try {
      const data = await obtenerBoletaDetalle(boleta.id)
      setDetalle(data)
    } catch (err) {
      setDetalleError(err.message || 'No se pudo cargar el detalle de la boleta.')
    } finally {
      setDetalleLoading(false)
    }
  }

  const cerrarDetalle = () => {
    setDetalle(null)
    setDetalleError('')
  }

  const columnas = mostrarCliente ? 6 : 5

  return (
    <Card className="border-0 shadow-sm boletas-view">
      <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h5 className="mb-0 fw-bold">{titulo}</h5>
        <div className="d-flex align-items-center gap-2">
          <Form.Select
            size="sm"
            aria-label="Filtrar boletas por estado"
            value={estado}
            onChange={(e) => {
              setPage(0)
              setEstado(e.target.value)
            }}
          >
            <option value="">Todos los estados</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </Form.Select>
          <Button variant="outline-secondary" size="sm" onClick={cargar} disabled={loading}>
            Actualizar
          </Button>
        </div>
      </Card.Header>

      {errorMsg && (
        <Alert variant="danger" className="m-3 mb-0">
          {errorMsg}
        </Alert>
      )}

      <Card.Body className="p-0">
        <Table responsive hover className="mb-0 align-middle">
          <thead className="table-light">
            <tr>
              <th>N° Boleta</th>
              <th>Fecha</th>
              {mostrarCliente && <th>Cliente</th>}
              <th className="text-center">Estado</th>
              <th className="text-end">Total</th>
              <th className="text-center">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={columnas} className="text-center py-4">
                  <Spinner animation="border" size="sm" className="me-2" />
                  Cargando boletas...
                </td>
              </tr>
            )}
            {!loading &&
              boletas.map((b) => (
                <tr key={b.id}>
                  <td>
                    <code className="fw-bold">{b.reference || b.receiptNumber}</code>
                  </td>
                  <td>{formatearFechaBoleta(b.issuedAt)}</td>
                  {mostrarCliente && (
                    <td>
                      {b.customerName}
                      <div className="small text-muted">{b.customerRut}</div>
                    </td>
                  )}
                  <td className="text-center">
                    <Badge bg={ESTADO_BG[b.status] || 'secondary'}>{b.status}</Badge>
                  </td>
                  <td className="text-end fw-semibold">{formatearMontoBoleta(b.totalClp)}</td>
                  <td className="text-center">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      aria-label={`Ver detalle de la boleta ${b.reference || b.receiptNumber}`}
                      onClick={() => abrirDetalle(b)}
                    >
                      Ver detalle
                    </Button>
                  </td>
                </tr>
              ))}
            {!loading && !errorMsg && boletas.length === 0 && (
              <tr>
                <td colSpan={columnas} className="text-center py-4 text-muted">
                  No hay boletas para mostrar.
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </Card.Body>

      <Card.Footer className="bg-white d-flex justify-content-between align-items-center">
        <Button
          variant="outline-secondary"
          size="sm"
          disabled={loading || page === 0}
          onClick={() => setPage((p) => Math.max(0, p - 1))}
        >
          Anterior
        </Button>
        <span className="small text-muted">Página {page + 1}</span>
        <Button
          variant="outline-secondary"
          size="sm"
          disabled={loading || boletas.length < PAGE_SIZE}
          onClick={() => setPage((p) => p + 1)}
        >
          Siguiente
        </Button>
      </Card.Footer>

      <Modal show={detalle !== null} onHide={cerrarDetalle} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="h5">
            Boleta {detalle?.reference || detalle?.receiptNumber}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detalleError && <Alert variant="danger">{detalleError}</Alert>}
          {detalle && (
            <>
              <dl className="row mb-3">
                <dt className="col-sm-3">Fecha</dt>
                <dd className="col-sm-9">{formatearFechaBoleta(detalle.issuedAt)}</dd>
                <dt className="col-sm-3">Estado</dt>
                <dd className="col-sm-9">
                  <Badge bg={ESTADO_BG[detalle.status] || 'secondary'}>{detalle.status}</Badge>
                </dd>
                <dt className="col-sm-3">Cliente</dt>
                <dd className="col-sm-9">
                  {detalle.customerName} ({detalle.customerRut})
                </dd>
              </dl>

              {detalleLoading ? (
                <div className="text-center py-3">
                  <Spinner animation="border" size="sm" className="me-2" />
                  Cargando detalle...
                </div>
              ) : (
                <Table size="sm" responsive className="mb-3">
                  <thead className="table-light">
                    <tr>
                      <th>Producto</th>
                      <th className="text-center">Cantidad</th>
                      <th className="text-end">Precio unitario</th>
                      <th className="text-end">Total línea</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detalle.lines || []).map((l, i) => (
                      <tr key={`${l.productCode}-${i}`}>
                        <td>
                          <code>{l.productCode}</code>
                        </td>
                        <td className="text-center">{l.quantity}</td>
                        <td className="text-end">{formatearMontoBoleta(l.unitPriceClp)}</td>
                        <td className="text-end">{formatearMontoBoleta(l.lineTotalClp)}</td>
                      </tr>
                    ))}
                    {(detalle.lines || []).length === 0 && !detalleError && (
                      <tr>
                        <td colSpan={4} className="text-center text-muted">
                          Sin líneas de detalle.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}

              <div className="text-end">
                <div>Subtotal: {formatearMontoBoleta(detalle.subtotalClp)}</div>
                <div>Descuento: {formatearMontoBoleta(detalle.discountClp)}</div>
                <div className="fw-bold fs-5">Total: {formatearMontoBoleta(detalle.totalClp)}</div>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={cerrarDetalle}>
            Cerrar
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
  )
}

export default BoletasView
