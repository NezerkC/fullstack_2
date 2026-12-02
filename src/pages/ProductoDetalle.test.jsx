import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import { CartProvider } from '../context/CartContext'
import { makeJwt } from '../test/jwtHelper'
import ProductoDetalle from './ProductoDetalle'

function renderDetalle(initialPath) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path="/producto/:codigo" element={<ProductoDetalle />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('ProductoDetalle page', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('renders specs, adds quantity to cart, and submits review for authenticated user', async () => {
    const user = userEvent.setup()
    const validToken = makeJwt({
      sub: 'usuario',
      roles: ['ROLE_CLIENTE'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    localStorage.setItem('token', validToken)
    localStorage.setItem(
      'usuario',
      JSON.stringify({ username: 'usuario', roles: ['ROLE_CLIENTE'] })
    )

    const mockProduct = {
      codigo: 'G-FND-STRAT-01',
      nombre: 'Fender Player Stratocaster',
      categoria: 'Cuerdas',
      precio_clp: 849990,
      stock_disponible: 5,
      estado: 'ACTIVO',
      especificaciones: {
        marca: 'Fender',
        modelo: 'Player',
        cuerpo: 'Aliso',
      },
      tags: ['fender', 'electrica'],
      resenas: [],
    }

    globalThis.fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockProduct,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ...mockProduct,
          resenas: [
            {
              cliente: 'usuario',
              calificacion: 5,
              comentario: 'Excelente sustain y calibración.',
              fecha: '2026-11-29T00:00:00Z',
            },
          ],
        }),
      })

    renderDetalle('/producto/G-FND-STRAT-01')

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Fender Player Stratocaster' })).toBeInTheDocument()
    })

    expect(screen.getByText('Aliso')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Añadir al Carro' }))
    expect(screen.getByText(/Se agregó 1 unidad/i)).toBeInTheDocument()

    await user.type(
      screen.getByLabelText('Comentario'),
      'Excelente sustain y calibración.'
    )
    await user.click(screen.getByRole('button', { name: 'Publicar Reseña' }))

    await waitFor(() => {
      expect(screen.getByText('Excelente sustain y calibración.')).toBeInTheDocument()
    })
  })

  it('renders not-found state when backend returns 404', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ message: 'Not found' }),
    })

    renderDetalle('/producto/G-XXX-MISS-99')

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Producto no encontrado' })).toBeInTheDocument()
    })
  })
})
