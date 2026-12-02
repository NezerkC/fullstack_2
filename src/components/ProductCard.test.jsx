import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ProductCard from './ProductCard'

const PRODUCT = {
  codigo: 'G-FND-STRAT-01',
  nombre: 'Fender Player Stratocaster',
  marca: 'Fender',
  modelo: 'Player',
  categoria: 'Cuerdas',
  precio: 849990,
  stock: 5,
  imagen: 'GE001.jpg',
  descripcion: 'Cuerpo de aliso con tres cápsulas single-coil.',
  icono: '🎸',
}

describe('ProductCard', () => {
  it('renders product metadata, detail link, and triggers add-to-cart callback', async () => {
    const user = userEvent.setup()
    const onAddToCart = vi.fn()

    render(
      <MemoryRouter>
        <ProductCard producto={PRODUCT} onAddToCart={onAddToCart} />
      </MemoryRouter>
    )

    expect(screen.getByText('Fender Player Stratocaster')).toBeInTheDocument()
    expect(screen.getByText('CÓD: G-FND-STRAT-01')).toBeInTheDocument()
    expect(screen.getByText('$849.990')).toBeInTheDocument()

    const detailLink = screen.getByRole('link', { name: 'Ver Detalle' })
    expect(detailLink).toHaveAttribute('href', '/producto/G-FND-STRAT-01')

    await user.click(screen.getByRole('button', { name: 'Añadir al Carro' }))
    expect(onAddToCart).toHaveBeenCalledWith(PRODUCT)
  })

  it('renders emoji fallback icon when product image fails to load', () => {
    render(
      <MemoryRouter>
        <ProductCard producto={PRODUCT} />
      </MemoryRouter>
    )

    const img = screen.getByRole('img')
    fireEvent.error(img)
    expect(screen.getByText('🎸')).toBeInTheDocument()
  })
})
