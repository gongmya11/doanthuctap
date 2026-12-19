import { z } from 'zod';

// Schema kiểm tra dữ liệu sân từ API trả về
export const courtSchema = z.object({
    id: z.number(),
    name: z.string(),
    type: z.string(), // 'Indoor' hoặc 'Outdoor'
    price_per_hour: z.number(),
    status: z.enum(['active', 'maintenance']),
    address: z.string().nullable().optional(),
    district: z.string().nullable().optional(),
    area: z.string().nullable().optional(),
    amenities: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    scale_hours: z.string().nullable().optional(),
    price_range: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    image_url: z.string().nullable().optional(),
});

export type Court = z.infer<typeof courtSchema>;

// Schema cho đơn đặt lịch (Booking)
export const bookingSchema = z.object({
    id: z.number().optional(),
    booking_code: z.string().optional(),
    user_id: z.number().optional(), // Backend lấy từ JWT token, frontend không cần gửi
    court_id: z.number(),
    booking_date: z.string(), // Định dạng YYYY-MM-DD
    slots: z.array(z.string()).optional(),
    start_time: z.string().optional(),   // Định dạng HH:MM:SS
    end_time: z.string().optional(),     // Định dạng HH:MM:SS
    total_price: z.number().optional(),
    note: z.string().nullable().optional(),
    payment_method: z.enum(['pay_at_court', 'vietqr', 'vnpay']).optional(),
    status: z.enum(['pending', 'confirmed', 'cancelled']).optional(),
});

export type BookingInput = z.infer<typeof bookingSchema>;