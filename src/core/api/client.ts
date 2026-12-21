import axios from 'axios';

// Khởi tạo axios instance kết nối tới Backend (Local server hoặc API cloud)
export const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    timeout: 60000, // 60s để chịu được cold-start trên Render Free
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request Interceptor: Tự động đính kèm Token xác thực vào Header của mỗi request
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('auth_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response Interceptor: Xử lý phản hồi và bắt lỗi chung toàn hệ thống
apiClient.interceptors.response.use(
    (response) => {
        // Trả về thẳng dữ liệu data từ axios response để tiện sử dụng
        return response.data;
    },
    (error) => {
        const message = error.response?.data?.message || error.message || 'Đã có lỗi xảy ra từ máy chủ.';

        // Xử lý nhanh trường hợp lỗi 401 Unauthorized (Hết phiên đăng nhập)
        if (error.response?.status === 401) {
            localStorage.removeItem('auth_token');
            // Có thể điều hướng về trang login ở đây nếu cần
        }

        return Promise.reject(new Error(message));
    }
);