import type { CartItem as CartItemType } from "../types";
import { CartItem } from "./CartItem";

interface CartProps {
    cart: CartItemType[];
    isOpen: boolean;
    totalPrice: string;
    onClose: () => void;
    onRemoveItem: (productId: number) => void;
    onCheckout: () => void;
}

export function Cart({ cart, isOpen, totalPrice, onClose, onRemoveItem, onCheckout }: CartProps) {
    if (!isOpen) return null;

    return (
        <div className="cart-overlay" onClick={onClose}>
            <div className="cart" onClick={(e) => e.stopPropagation()}>
                <h3>Shopping Basket</h3>
                {cart.length === 0 ? (
                    <p>Your basket is empty</p>
                ) : (
                    <>
                        <div className="cart-items">
                            {cart.map(item => (
                                <CartItem
                                    key={item.product.id}
                                    item={item}
                                    onRemove={onRemoveItem}
                                />
                            ))}
                        </div>
                        <div className="cart-total">
                            <strong>Total: ${totalPrice}</strong>
                        </div>
                        <button
                            type="button"
                            className="checkout-btn"
                            onClick={onCheckout}
                        >
                            Proceed to Checkout
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
