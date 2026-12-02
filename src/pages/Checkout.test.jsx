import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import { makeJwt } from '../test/jwtHelper'
import Checkout from './Checkout'

function renderCheckout() {
  return render(
    <MemoryRouter initialEntries={['/checkout']}>
      <AuthProvider>
        <CartProvider>
          <Checkout />
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Checkout page', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('requires authentication when user is anonymous', () => {
    renderCheckout()
    expect(screen.getByText('Identificación Requerida')).toBeInTheDocument()
  })

  it('uses named Oracle customer selector for client without manual ID entry and submits sale', async () => {
    const user = userEvent.setup()
    const token = makeJwt({
      sub: 'usuario',
      roles: ['ROLE_CLIENTE'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', token)
    localStorage.setItem(
      'usuario',
      JSON.stringify({ username: 'usuario', roles: ['ROLE_CLIENTE'] })
    )
    localStorage.setItem(
      'cart',
      JSON.stringify([
        {
          codigo: 'G-FND-STRAT-01',
          nombre: 'Fender Player Stratocaster',
          precio: 849990,
          quantity: 1,
          stock: 5,
        },
      ])
    )

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        saleReference: 'BOL-5001',
        grossTotalClp: 849990,
        discountClp: 0,
        netTotalClp: 849990,
        registeredAt: '2026-11-29T03:00:00Z',
      }),
    })

    renderCheckout()

    const select = screen.getByLabelText(/Perfil de Facturación/i)
    expect(select.tagName).toBe('SELECT')
    expect(select.options).toHaveLength(5)

    await user.selectOptions(select, '2')
    await user.click(screen.getByRole('button', { name: /Confirmar y Pagar/i }))

    await waitFor(() => {
      expect(screen.getByText('¡Compra Procesada con Éxito!')).toBeInTheDocument()
    })

    expect(screen.getByText('BOL-5001')).toBeInTheDocument()
    expect(screen.getByText(/Valentina Morales Soto/i)).toBeInTheDocument()

    const [calledUrl, callOptions] = globalThis.fetch.mock.calls[0]
    expect(calledUrl).toContain('/store/sales')
    expect(JSON.parse(callOptions.body)).toEqual({
      customerId: '2',
      productCode: 'G-FND-STRAT-01',
      quantity: 1,
      unitPriceClp: 849990,
    })
  })

  it('locks linked clienteId automatically when present in authenticated user session', () => {
    const token = makeJwt({
      sub: 'valentina',
      roles: ['ROLE_CLIENTE'],
      clienteId: 2,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', token)
    localStorage.setItem(
      'usuario',
      JSON.stringify({ username: 'valentina', roles: ['ROLE_CLIENTE'], clienteId: 2 })
    )
    localStorage.setItem(
      'cart',
      JSON.stringify([
        {
          codigo: 'G-FND-STRAT-01',
          nombre: 'Fender Player Stratocaster',
          precio: 849990,
          quantity: 1,
          stock: 5,
        },
      ])
    )

    renderCheckout()

    const field = screen.getByLabelText(/Perfil de Facturación/i)
    expect(field.tagName).toBe('INPUT')
    expect(field).toBeDisabled()
    expect(field.value).toContain('Valentina Morales Soto')
  })
})
