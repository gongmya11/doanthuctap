import React from 'react';
import type { Product } from '../types/product';
import { useCartStore } from '../store/useCartStore';
import { ShoppingBag, Image as ImageIcon } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const addItem = useCartStore((state) => state.addItem);
  const [imageError, setImageError] = React.useState(false);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'paddles':
        return 'VỢT PICKLEBALL';
      case 'balls':
        return 'BÓNG THI ĐẤU';
      case 'shoes_bags':
        return 'GIÀY THỂ THAO';
      case 'bags':
        return 'BALO & TÚI';
      case 'accessories':
        return 'PHỤ KIỆN & BẢO HỘ';
      default:
        return 'DỤNG CỤ';
    }
  };

  return (
    <div className="bg-white border border-neutral-200 overflow-hidden flex flex-col group transition-all duration-300 hover:border-neutral-900">
      
      {/* 1. FRAME HÌNH ẢNH (Ảnh thật từ CSDL hoặc Placeholder) */}
      <div className="relative h-64 sm:h-72 w-full bg-white flex flex-col items-center justify-center p-4 text-center border-b border-neutral-200 select-none overflow-hidden">
        
        {product.image_url && !imageError ? (
          <img
            src={product.image_url}
            alt={product.image_alt || product.name}
            onError={() => setImageError(true)}
            loading="lazy"
            className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-6 bg-neutral-50 w-full h-full">
            <div className="w-12 h-12 rounded-full border border-neutral-300 bg-white flex items-center justify-center text-neutral-400 mb-3 group-hover:scale-105 transition-transform">
              <ImageIcon className="w-5 h-5 text-neutral-500" />
            </div>

            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 block whitespace-nowrap">
              [ {product.brand} ]
            </span>
            <p className="font-mono text-xs text-neutral-600 max-w-sm mt-1 px-4">
              alt="{product.image_alt || product.name}"
            </p>
          </div>
        )}

        {/* Brand Tag Monospace */}
        <div className="absolute top-4 left-4 z-10">
          <span className="font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 bg-white/95 backdrop-blur-xs border border-neutral-200 text-neutral-800 font-bold whitespace-nowrap shadow-2xs">
            {product.brand}
          </span>
        </div>

        {/* Category Pill */}
        <div className="absolute top-4 right-4 z-10">
          <span className="font-mono text-[10px] tracking-widest uppercase px-2.5 py-1 bg-neutral-900 text-white whitespace-nowrap shadow-2xs">
            {getCategoryLabel(product.category)}
          </span>
        </div>

      </div>

      {/* 2. BODY INFO */}
      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold uppercase tracking-tight text-neutral-900 line-clamp-2">
            {product.name}
          </h3>

          {product.specs && (
            <div className="mt-2.5 pt-2.5 border-t border-neutral-100 font-mono text-[11px] text-neutral-500">
              {product.specs}
            </div>
          )}

          {product.description && (
            <p className="mt-2 text-xs text-neutral-500 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        {/* 3. PRICE & ADD TO CART BUTTON (Tách tầng theo yêu cầu: Giá ở trên, nút bấm xuống 1 bậc) */}
        <div className="pt-4 border-t border-neutral-200 space-y-3">
          {/* Tầng 1: Giá bán & Giảm giá */}
          <div className="font-mono">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-neutral-400 uppercase tracking-widest block">
                GIÁ BÁN
              </span>
              {product.original_price && product.original_price > product.price && (
                <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-50 text-rose-700 border border-rose-200">
                  GIẢM {Math.round(((product.original_price - product.price) / product.original_price) * 100)}%
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-xl sm:text-2xl font-black text-neutral-950 font-sans tracking-tight whitespace-nowrap">
                {product.price > 0 ? formatCurrency(product.price) : 'LIÊN HỆ'}
              </span>
              {product.original_price && product.original_price > product.price && (
                <span className="text-xs text-neutral-400 line-through whitespace-nowrap">
                  {formatCurrency(product.original_price)}
                </span>
              )}
            </div>
          </div>

          {/* Tầng 2: Nút Thêm vào giỏ hàng (xuống 1 bậc, căn phải đúng theo hình vẽ) */}
          <div className="flex items-center justify-end pt-1">
            {product.price > 0 ? (
              <button
                onClick={() => addItem(product)}
                className="px-5 py-2.5 bg-[#111111] hover:bg-neutral-800 active:bg-black text-white font-mono text-xs uppercase tracking-wider transition-all cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs active:scale-98"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>[ THÊM VÀO GIỎ ]</span>
              </button>
            ) : (
              <span className="px-4 py-2.5 border border-neutral-300 text-neutral-500 font-mono text-[11px] uppercase tracking-wider">
                [ LIÊN HỆ BÁO GIÁ ]
              </span>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

