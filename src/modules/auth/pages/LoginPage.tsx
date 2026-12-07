import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { loginApi } from '../api/auth-api';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { GoogleButton } from '../components/GoogleButton';
import { 
  ArrowLeft, 
  Eye, 
  EyeOff, 
  X, 
  AlertCircle, 
  ArrowUpRight
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [activeTab, setActiveTab] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { handleGoogleLogin, isGoogleLoading } = useGoogleAuth(setErrorMessage);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const account = activeTab === 'phone' ? phone.trim() : email.trim();
    if (!account) {
      setErrorMessage(
        activeTab === 'phone'
          ? 'Vui lòng nhập số điện thoại của bạn'
          : 'Vui lòng nhập địa chỉ email của bạn'
      );
      return;
    }

    if (!password) {
      setErrorMessage('Vui lòng nhập mật khẩu (*)');
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginApi({
        account,
        email: activeTab === 'email' ? email : undefined,
        phone: activeTab === 'phone' ? phone : undefined,
        password,
      });
      setAuth(res.user, res.token);
      navigate('/');
    } catch (err: any) {
      setErrorMessage(err.message || 'Tài khoản hoặc mật khẩu không chính xác.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#111111] flex flex-col font-sans selection:bg-[#111111] selection:text-[#fbfbfb]">
      
      {/* 1. TOP NAVBAR (Cảm hứng STEEL Editorial) */}
      <header className="h-20 w-full border-b border-neutral-200 bg-[#fbfbfb]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
          
          <button
            onClick={() => navigate('/')}
            className="font-mono text-xs uppercase tracking-wider text-neutral-600 hover:text-black flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>[ VỀ TRANG CHỦ ]</span>
          </button>

          <Link to="/" className="font-extrabold text-xs sm:text-sm tracking-tight uppercase">
            HOUSE OF STEEL <span className="font-light text-neutral-400">______</span> PICKLEBALL
          </Link>

          <span className="font-mono text-[10px] tracking-widest uppercase text-neutral-400 hidden sm:inline">
            TP. HỒ CHÍ MINH
          </span>

        </div>
      </header>

      {/* 2. BODY CONTENT (Tối giản chuẩn STEEL) */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 sm:py-16">
        
        <div className="w-full max-w-[420px] space-y-6">
          
          {/* Section Kicker */}
          <div className="text-center space-y-1">
            <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block">
              MEMBER ACCESS
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-neutral-900">
              ĐĂNG NHẬP HỘI VIÊN
            </h2>
          </div>

          {/* MAIN WHITE CARD */}
          <div className="bg-white border border-neutral-200 overflow-hidden shadow-xs">
            
            {/* TABS: SỐ ĐIỆN THOẠI / EMAIL (Monospace tabs) */}
            <div className="grid grid-cols-2 border-b border-neutral-200 font-mono text-xs uppercase tracking-wider">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('phone');
                  setErrorMessage(null);
                }}
                className={`py-3.5 text-center transition-all cursor-pointer ${
                  activeTab === 'phone'
                    ? 'bg-neutral-900 text-white font-bold'
                    : 'bg-neutral-50 text-neutral-500 hover:text-neutral-900'
                }`}
              >
                [ SỐ ĐIỆN THOẠI ]
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('email');
                  setErrorMessage(null);
                }}
                className={`py-3.5 text-center transition-all cursor-pointer ${
                  activeTab === 'email'
                    ? 'bg-neutral-900 text-white font-bold'
                    : 'bg-neutral-50 text-neutral-500 hover:text-neutral-900'
                }`}
              >
                [ EMAIL ]
              </button>
            </div>

            {/* FORM BODY */}
            <form onSubmit={handleLogin} className="p-6 sm:p-8 space-y-5">
              
              {/* Alert error */}
              {errorMessage && (
                <div className="p-3 border border-rose-200 bg-rose-50 text-rose-800 font-mono text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* INPUT: SỐ ĐIỆN THOẠI hoặc EMAIL */}
              {activeTab === 'phone' ? (
                <div>
                  <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-2">
                    SỐ ĐIỆN THOẠI CỦA BẠN?
                  </label>
                  <div className="flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                    <div className="px-3 py-3 border-r border-neutral-200 font-mono text-xs font-semibold text-neutral-700 bg-neutral-100 select-none">
                      +84
                    </div>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0901234567"
                      className="flex-1 px-3.5 py-3 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                    />
                    {phone && (
                      <button
                        type="button"
                        onClick={() => setPhone('')}
                        className="p-2 text-neutral-400 hover:text-neutral-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500 mb-2">
                    ĐỊA CHỈ EMAIL CỦA BẠN?
                  </label>
                  <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tenban@steelsaigon.com"
                      className="w-full px-3.5 py-3 pr-10 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                    />
                    {email && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        className="absolute right-3 p-1 text-neutral-400 hover:text-neutral-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* INPUT: MẬT KHẨU */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block font-mono text-xs uppercase tracking-wider text-neutral-500">
                    MẬT KHẨU (*)
                  </label>
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      alert('Liên hệ Ban quản lý STEEL qua hotline 1900 8888 hoặc quầy tiếp tân để cấp lại mật khẩu.');
                    }}
                    className="font-mono text-[11px] text-neutral-500 hover:text-black underline underline-offset-2"
                  >
                    Quên mật khẩu?
                  </a>
                </div>
                <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-3 pr-11 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 p-1 text-neutral-400 hover:text-neutral-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* SUBMIT BUTTON */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-4 bg-[#111111] hover:bg-neutral-800 active:bg-black text-white font-mono text-xs uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? (
                  <span>[ ĐANG XÁC THỰC... ]</span>
                ) : (
                  <>
                    <span>[ ĐĂNG NHẬP NGAY ]</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </>
                )}
              </button>

            </form>
          </div>

          {/* DƯỚI CARD: GOOGLE & ĐĂNG KÝ */}
          <div className="space-y-3 font-mono text-xs">
            
            <p className="text-center text-neutral-500">
              Chưa có tài khoản hội viên?{' '}
              <Link to="/register" className="font-bold text-neutral-900 hover:underline underline-offset-2">
                Đăng ký ngay
              </Link>
            </p>

            <GoogleButton
              onClick={handleGoogleLogin}
              isLoading={isGoogleLoading}
              disabled={isLoading}
            />

          </div>

        </div>

      </main>

    </div>
  );
};
