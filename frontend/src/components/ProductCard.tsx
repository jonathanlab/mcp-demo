import type { Product } from "../types";

interface ProductCardProps {
    product: Product;
    onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
    return (
        <div className="product-card">
            <div
                className="product-emoji"
                style={{
                    filter: `hue-rotate(${product.id * 10}deg) saturate(${100 + product.id * 10}%)`,
                    transform: `
                        scale(${0.8 + product.id * 0.1})
                        rotate(${product.id * 15}deg)
                        scaleX(${product.id % 2 === 0 ? 1 : -1})
                    `,
                    fontSize: `${2.5 + product.id * 0.3}rem`
                }}
            >
                {product.emoji}
            </div>
            <h4>{product.name}</h4>
            <p className="product-description">{product.description}</p>
            <p className="product-price">${product.price}</p>
            <button
                className="add-to-cart-btn"
                onClick={() => onAddToCart(product)}
            >
                Add to Basket
            </button>
        </div>
    );
}
