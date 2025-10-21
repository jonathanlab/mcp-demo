export interface Product {
    id: number;
    name: string;
    price: number;
    description: string;
    emoji: string;
}

export interface CartItem {
    product: Product;
    quantity: number;
}
