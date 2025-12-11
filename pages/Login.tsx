import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/mockBackend';

export const Login = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const navigate = useNavigate();
  const [error, setError] = useState('');

  // Auto-redirect if already logged in
  useEffect(() => {
    if (authService.getCurrentUser()) {
      navigate('/dashboard');
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        await authService.register(username, email);
      } else {
        await authService.login(email);
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Bir hata oluştu');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[url('https://images.unsplash.com/photo-1518091043644-c1d4457512c6?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80')] bg-cover bg-center">
      <div className="absolute inset-0 bg-fifa-dark/90"></div>
      
      <div className="relative z-10 w-full max-w-md bg-fifa-card p-8 rounded-2xl border border-gray-700 shadow-2xl backdrop-blur-sm">
        <h2 className="text-3xl font-display font-bold text-center mb-2">{isRegister ? 'Lige Katıl' : 'Hoş Geldiniz'}</h2>
        <p className="text-center text-gray-400 mb-8 text-sm">Şampiyonların arenasına giriş yapın</p>

        {error && <div className="bg-red-500/10 text-red-400 p-3 rounded mb-4 text-sm text-center border border-red-500/20">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
             <div>
              <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Kullanıcı Adı</label>
              <input 
                type="text" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-fifa-dark border border-gray-600 rounded p-3 focus:border-fifa-accent focus:outline-none transition"
                placeholder="ProOyuncu123"
                required
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">E-Posta Adresi</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-fifa-dark border border-gray-600 rounded p-3 focus:border-fifa-accent focus:outline-none transition"
              placeholder="sen@ornek.com"
              required
            />
          </div>

          <button type="submit" className="w-full bg-fifa-accent hover:bg-sky-400 text-fifa-dark font-bold py-3 rounded shadow-lg shadow-sky-500/20 transition transform hover:scale-[1.02]">
            {isRegister ? 'Hesap Oluştur' : 'Giriş Yap'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button onClick={() => setIsRegister(!isRegister)} className="text-sm text-gray-400 hover:text-white transition">
            {isRegister ? 'Zaten hesabın var mı? Giriş Yap' : "Hesabın yok mu? Kayıt Ol"}
          </button>
        </div>
      </div>
    </div>
  );
};