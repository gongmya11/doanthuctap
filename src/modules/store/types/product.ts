import { z } from 'zod';

export const productSchema = z.object({
  id: z.number(),
  name: z.string(),
  brand: z.string(),
  category: z.enum(['paddles', 'balls', 'shoes_bags', 'bags', 'accessories']),
  price: z.number(),
  original_price: z.number().nullable().optional(),
  stock: z.number().default(0),
  description: z.string().nullable().optional(),
  specs: z.string().nullable().optional(),
  image_alt: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  status: z.enum(['active', 'out_of_stock']).default('active'),
});

export type Product = z.infer<typeof productSchema>;

export interface CartItem {
  product: Product;
  quantity: number;
}

