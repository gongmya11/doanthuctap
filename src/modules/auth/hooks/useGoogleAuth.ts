import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { googleLoginApi } from '../api/auth-api';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string }) => void;
          }) => {
            requestAccessToken: () => void;
          };
        };
      };
    };
  }
}

export function useGoogleAuth(onError: (msg: string | null) => void) {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleGoogleLogin = () => {
    onError(null);
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

    if (!clientId) {
      onError(
        'Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong file .env. Vui lòng tạo OAuth Client ID trên Google Cloud Console và điền vào .env.'
      );
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      onError('Không thể tải Google Sign-In SDK. Vui lòng kiểm tra kết nối mạng và tải lại trang.');
      return;
    }

    setIsGoogleLoading(true);
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (tokenResponse.error || !tokenResponse.access_token) {
            setIsGoogleLoading(false);
            onError('Đăng nhập Google đã bị hủy hoặc không thành công.');
            return;
          }

          try {
            const res = await googleLoginApi(tokenResponse.access_token);
            setAuth(res.user, res.token);
            navigate('/');
          } catch (err: any) {
            onError(err.message || 'Xác thực tài khoản Google thất bại.');
          } finally {
            setIsGoogleLoading(false);
          }
        },
      });

      tokenClient.requestAccessToken();
    } catch {
      setIsGoogleLoading(false);
      onError('Không thể khởi tạo cửa sổ đăng nhập Google.');
    }
  };

  return { handleGoogleLogin, isGoogleLoading };
}
