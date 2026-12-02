import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CartProvider, useCart } from './CartContext'

const SAMPLE_GUITAR = {
  codigo: 'G-FND-STRAT-01',
  nombre: 'Fender Stratocaster',
  precio: 850000,
  stock: 3,
}

function CartProbe() {
  const {
    cartItems,
    totalItems,
    totalAmount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  return (
    <div>
      <span data-testid="cart-count">{totalItems}</span>
      <span data-testid="cart-total">{totalAmount}</span>
      <span data-testid="cart-lines">{cartItems.length}</span>
      <button type="button" onClick={() => addToCart(SAMPLE_GUITAR, 2)}>
        AddTwo
      </button>
      <button type="button" onClick={() => updateQuantity(SAMPLE_GUITAR.codigo, 10)}>
        SetTen
      </button>
      <button type="button" onClick={() => updateQuantity(SAMPLE_GUITAR.codigo, 0)}>
        SetZero
      </button>
      <button type="button" onClick={() => removeFromCart(SAMPLE_GUITAR.codigo)}>
        Remove
      </button>
      <button type="button" onClick={() => clearCart()}>
        Clear
      </button>
    </div>
  )
}

describe('CartContext', () => {
  it('adds items, caps quantity at available stock, calculates totals, and clears cart', async () => {
    const user = userEvent.setup()

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    )

    expect(screen.getByTestId('cart-count')).toHaveTextContent('0')

    await user.click(screen.getByText('AddTwo'))
    expect(screen.getByTestId('cart-count')).toHaveTextContent('2')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('1700000')

    // Adding two more caps at stock = 3
    await user.click(screen.getByText('AddTwo'))
    expect(screen.getByTestId('cart-count')).toHaveTextContent('3')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('2550000')

    // Updating beyond stock remains capped at 3
    await user.click(screen.getByText('SetTen'))
    expect(screen.getByTestId('cart-count')).toHaveTextContent('3')

    // Updating to 0 removes the item
    await user.click(screen.getByText('SetZero'))
    expect(screen.getByTestId('cart-lines')).toHaveTextContent('0')
    expect(screen.getByTestId('cart-total')).toHaveTextContent('0')

    // Add and clear persists empty cart
    await user.click(screen.getByText('AddTwo'))
    expect(JSON.parse(localStorage.getItem('cart'))).toHaveLength(1)
    await user.click(screen.getByText('Clear'))
    expect(screen.getByTestId('cart-count')).toHaveTextContent('0')
  })
})
