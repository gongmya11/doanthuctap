import { apiClient } from '@/core/api/client';
import type { Product } from '../types/product';

export async function listProducts(category?: string, search?: string, brand?: string): Promise<Product[]> {
  const params: Record<string, string> = {};
  if (category && category !== 'all') params.category = category;
  if (brand && brand !== 'all') params.brand = brand;
  if (search) params.search = search;

  const response = await apiClient.get('/products', { params });
  return response as unknown as Product[];
}

export async function getProductById(id: number): Promise<Product> {
  const response = await apiClient.get(`/products/${id}`);
  return response as unknown as Product;
}
