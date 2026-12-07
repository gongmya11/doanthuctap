import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { registerApi } from '../api/auth-api';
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

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { handleGoogleLogin, isGoogleLoading } = useGoogleAuth(setErrorMessage);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!phone.trim()) {
      setErrorMessage('Vui lòng nhập số điện thoại');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ email');
      return;
    }
    if (!fullName.trim()) {
      setErrorMessage('Vui lòng nhập tên đầy đủ');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Mật khẩu phải có độ dài ít nhất 6 ký tự');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không trùng khớp');
      return;
    }

    setIsLoading(true);
    try {
      const res = await registerApi({
        phone,
        email,
        full_name: fullName,
        password,
        confirmPassword,
      });

      setAuth(res.user, res.token);
      navigate('/');
    } catch (err: any) {
      setErrorMessage(err.message || 'Đăng ký không thành công. Email hoặc Số điện thoại có thể đã tồn tại.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#111111] flex flex-col font-sans selection:bg-[#111111] selection:text-[#fbfbfb]">
      
      {/* 1. TOP NAVBAR */}
      <header className="h-20 w-full border-b border-neutral-200 bg-[#fbfbfb]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
          
          <button
            onClick={() => navigate('/login')}
            className="font-mono text-xs uppercase tracking-wider text-neutral-600 hover:text-black flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>[ VỀ ĐĂNG NHẬP ]</span>
          </button>

          <Link to="/" className="font-extrabold text-xs sm:text-sm tracking-tight uppercase">
            HOUSE OF STEEL <span className="font-light text-neutral-400">______</span> PICKLEBALL
          </Link>

          <span className="font-mono text-[10px] tracking-widest uppercase text-neutral-400 hidden sm:inline">
            TP. HỒ CHÍ MINH
          </span>

        </div>
      </header>

      {/* 2. BODY CONTENT */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 sm:py-16">
        
        <div className="w-full max-w-[440px] space-y-6">
          
          <div className="text-center space-y-1">
            <span className="font-mono text-xs uppercase tracking-widest text-neutral-400 block">
              NEW MEMBERSHIP
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-neutral-900">
              ĐĂNG KÝ HỘI VIÊN MỚI
            </h2>
          </div>

          <div className="bg-white border border-neutral-200 overflow-hidden shadow-xs">
            
            <form onSubmit={handleRegister} className="p-6 sm:p-8 space-y-4 font-mono text-xs">
              
              {errorMessage && (
                <div className="p-3 border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* SỐ ĐIỆN THOẠI */}
              <div>
                <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                  SỐ ĐIỆN THOẠI (*)
                </label>
                <div className="flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <div className="px-3 py-2.5 border-r border-neutral-200 font-semibold text-neutral-700 bg-neutral-100 select-none">
                    +84
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    required
                    className="flex-1 px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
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

              {/* EMAIL */}
              <div>
                <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                  ĐỊA CHỈ EMAIL (*)
                </label>
                <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tenban@steelsaigon.com"
                    required
                    className="w-full px-3.5 py-2.5 pr-10 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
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

              {/* HỌ VÀ TÊN */}
              <div>
                <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                  HỌ VÀ TÊN ĐẦY ĐỦ (*)
                </label>
                <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    required
                    className="w-full px-3.5 py-2.5 pr-10 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                  />
                  {fullName && (
                    <button
                      type="button"
                      onClick={() => setFullName('')}
                      className="absolute right-3 p-1 text-neutral-400 hover:text-neutral-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* MẬT KHẨU */}
              <div>
                <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                  MẬT KHẨU (*)
                </label>
                <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    required
                    className="w-full px-3.5 py-2.5 pr-11 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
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

              {/* NHẬP LẠI MẬT KHẨU */}
              <div>
                <label className="block uppercase tracking-wider text-neutral-500 mb-1.5">
                  XÁC NHẬN MẬT KHẨU (*)
                </label>
                <div className="relative flex items-center border border-neutral-300 focus-within:border-black transition-all bg-neutral-50/40">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    required
                    className="w-full px-3.5 py-2.5 pr-11 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 p-1 text-neutral-400 hover:text-neutral-800 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* BUTTON SUBMIT */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-3 py-3.5 px-4 bg-[#111111] hover:bg-neutral-800 active:bg-black text-white font-mono text-xs uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? (
                  <span>[ ĐANG TẠO TÀI KHOẢN... ]</span>
                ) : (
                  <>
                    <span>[ HOÀN TẤT ĐĂNG KÝ ]</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </>
                )}
              </button>

            </form>
          </div>

          <div className="space-y-3">
            <p className="text-center font-mono text-xs text-neutral-500">
              Bạn đã có tài khoản hội viên?{' '}
              <Link to="/login" className="font-bold text-neutral-900 hover:underline underline-offset-2">
                Đăng nhập ngay
              </Link>
            </p>

            <GoogleButton
              onClick={handleGoogleLogin}
              isLoading={isGoogleLoading}
              disabled={isLoading}
              label="ĐĂNG KÝ NHANH VỚI GOOGLE"
            />
          </div>

        </div>

      </main>

    </div>
  );
};
