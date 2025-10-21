import type { CartItem as CartItemType } from "../types";

interface CartItemProps {
    item: CartItemType;
    onRemove: (productId: number) => void;
}

export function CartItem({ item, onRemove }: CartItemProps) {
    return (
        <div className="cart-item">
            <span>{item.product.emoji} {item.product.name}</span>
            <span>x{item.quantity}</span>
            <span>${(item.product.price * item.quantity).toFixed(2)}</span>
            <button type="button" onClick={() => onRemove(item.product.id)}>
                ❌
            </button>
        </div>
    );
}
