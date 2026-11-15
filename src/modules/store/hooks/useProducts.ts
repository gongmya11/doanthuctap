import { useQuery } from '@tanstack/react-query';
import { listProducts, getProductById } from '../api/product-api';

export function useProducts(category?: string, search?: string, brand?: string) {
  return useQuery({
    queryKey: ['products', category, search, brand],
    queryFn: () => listProducts(category, search, brand),
  });
}

export function useProduct(id: number) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => getProductById(id),
    enabled: !!id,
  });
}

