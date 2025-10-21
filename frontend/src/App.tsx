import { useState } from "react";
import "./App.css";
import { useCart } from "./hooks/useCart";
import { PRODUCTS } from "./constants/products";
import { ProductCard } from "./components/ProductCard";
import { Cart } from "./components/Cart";

function App() {
    const [showCart, setShowCart] = useState(false);
    const { cart, addToCart, removeFromCart, getTotalPrice, getTotalItems } = useCart();

    const handleCheckout = () => {
        const orderData = {
            items: cart.map(item => ({
                name: item.product.name,
                price: item.product.price,
                quantity: item.quantity,
            })),
            total: getTotalPrice(),
            timestamp: new Date().toISOString()
        };

        console.log('Processing order:', orderData);
        alert('Order processed successfully!');
    };

    return (
        <div className="app">
            <header className="header">
                <div className="header-content">
                    <h1>🥑 The Avocado Shop</h1>
                    <button className="cart-toggle" onClick={() => setShowCart(!showCart)}>
                        🛒 Cart ({getTotalItems()})
                    </button>
                </div>
            </header>

            <main className="main-content">
                <section className="hero">
                    <h2>Premium Avocados Delivered Fresh</h2>
                    <p>From farm to your table in 24 hours</p>
                </section>

                <section className="products">
                    <h3>Our Products</h3>
                    <div className="product-grid">
                        {PRODUCTS.map(product => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                onAddToCart={addToCart}
                            />
                        ))}
                    </div>
                </section>

                <Cart
                    cart={cart}
                    isOpen={showCart}
                    totalPrice={getTotalPrice()}
                    onClose={() => setShowCart(false)}
                    onRemoveItem={removeFromCart}
                    onCheckout={handleCheckout}
                />
            </main>

            <footer className="footer">
                <p>© 2024 The Avocado Shop - Fresh. Organic. Delicious.</p>
            </footer>
        </div>
    );
}

export default App;
