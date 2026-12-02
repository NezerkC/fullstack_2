import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { iniciarSesionComo, mockApi } from '../test/session'
import BoletasView from './BoletasView'

const BOLETAS = [
  {
    id: 1001,
    receiptNumber: 5001,
    reference: 'BOL-5001',
    issuedAt: '2026-11-30T10:15:00',
    status: 'PENDIENTE',
    customerId: '1',
    customerRut: '15.482.913-4',
    customerName: 'Carlos Valenzuela Pinto',
    subtotalClp: 849990,
    discountClp: 0,
    totalClp: 849990,
  },
]

const DETALLE = {
  ...BOLETAS[0],
  lines: [
    { productCode: 'G-FND-STRAT-01', quantity: 1, unitPriceClp: 849990, lineTotalClp: 849990 },
  ],
}

describe('BoletasView', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    iniciarSesionComo('VENDEDOR')
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('lists receipts and opens the detail with its lines and totals', async () => {
    const user = userEvent.setup()
    const llamadas = mockApi({
      'GET /boletas': BOLETAS,
      'GET /boletas/1001': DETALLE,
    })

    render(<BoletasView />)

    expect(await screen.findByText('BOL-5001')).toBeInTheDocument()
    expect(screen.getByText('Carlos Valenzuela Pinto')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('PENDIENTE')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ver detalle de la boleta BOL-5001' }))

    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('G-FND-STRAT-01')).toBeInTheDocument()
    expect(within(dialog).getByText(/Total: \$849\.990/)).toBeInTheDocument()
    expect(within(dialog).getByText('Descuento: $0')).toBeInTheDocument()
    expect(llamadas.some((c) => c.ruta === '/boletas/1001')).toBe(true)
  })

  it('sends the selected status as query parameter', async () => {
    const user = userEvent.setup()
    const llamadas = mockApi({ 'GET /boletas': [] })

    render(<BoletasView />)
    await screen.findByText('No hay boletas para mostrar.')

    await user.selectOptions(screen.getByLabelText('Filtrar boletas por estado'), 'LIQUIDADA')

    await waitFor(() => {
      expect(llamadas.some((c) => c.ruta.includes('estado=LIQUIDADA'))).toBe(true)
    })
  })

  it('hides the customer column for the personal history view', async () => {
    mockApi({ 'GET /boletas': BOLETAS })

    render(<BoletasView mostrarCliente={false} />)

    expect(await screen.findByText('BOL-5001')).toBeInTheDocument()
    expect(screen.queryByText('Carlos Valenzuela Pinto')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Cliente' })).not.toBeInTheDocument()
  })

  it('shows the API error message when the list cannot be loaded', async () => {
    mockApi({ 'GET /boletas': { status: 403, body: { message: 'Insufficient permissions' } } })

    render(<BoletasView />)

    expect(await screen.findByText('Insufficient permissions')).toBeInTheDocument()
  })
})
