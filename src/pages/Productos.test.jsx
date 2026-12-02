import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CartProvider } from '../context/CartContext'
import Productos from './Productos'

function renderProductos() {
  return render(
    <MemoryRouter>
      <CartProvider>
        <Productos />
      </CartProvider>
    </MemoryRouter>
  )
}

describe('Productos page', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('shows active online products and excludes discontinued ones', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [
        {
          codigo: 'G-FND-STRAT-01',
          nombre: 'Fender Stratocaster Player',
          categoria: 'Cuerdas',
          precio_clp: 849990,
          stock_disponible: 5,
          estado: 'ACTIVO',
          especificaciones: { marca: 'Fender', modelo: 'Player' },
        },
        {
          codigo: 'G-OLD-DISC-99',
          nombre: 'Producto Descontinuado',
          categoria: 'Cuerdas',
          precio_clp: 120000,
          stock_disponible: 0,
          estado: 'DESCONTINUADO',
        },
      ],
    })

    renderProductos()

    await waitFor(() => {
      expect(screen.getByText(/En Línea con Backend Spring Boot/i)).toBeInTheDocument()
    })

    expect(screen.getByText('Fender Stratocaster Player')).toBeInTheDocument()
    expect(screen.queryByText('Producto Descontinuado')).not.toBeInTheDocument()
  })

  it('filters homologated categories and search input cleanly in offline mode', async () => {
    const user = userEvent.setup()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    globalThis.fetch.mockRejectedValue(new Error('Offline'))

    renderProductos()

    await waitFor(() => {
      expect(screen.getByText(/Modo Offline/i)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Cuerdas' }))
    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(13)
    })

    await user.type(screen.getByLabelText('Buscar productos'), 'Yamaha')
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('article').every((card) => card.textContent.toLowerCase().includes('yamaha'))
    ).toBe(true)

    await user.clear(screen.getByLabelText('Buscar productos'))
    await user.click(screen.getByRole('button', { name: 'Vientos' }))
    await waitFor(() => {
      expect(screen.getByText('No se encontraron productos')).toBeInTheDocument()
    })
  })
})
