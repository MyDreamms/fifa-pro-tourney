import React, { useState, useEffect } from 'react';
import { authService } from '../services/mockBackend';
import { User } from '../types';

const AVATAR_SEEDS = [
    'Jack', 'Felix', 'Aneka', 'Jocelyn', 'Leo', 'Cristiano', 
    'Neymar', 'Ref', 'Coach', 'Fan', 'Goalie', 'Striker',
    'Midnight', 'Destiny', 'Liam', 'Sarah'
];

export const Profile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const u = authService.getCurrentUser();
    if(u) {
        setUser(u);
        setUsername(u.username);
    }
  }, []);

  const handleUpdate = async () => {
      if(!user) return;
      setSaving(true);
      try {
          await authService.updateProfile(user.id, { username });
          setMessage('Profil başarıyla güncellendi!');
          setTimeout(() => setMessage(''), 3000);
      } catch (e) {
          setMessage('Hata oluştu.');
      } finally {
          setSaving(false);
      }
  };

  const changeAvatar = async (seed: string) => {
      if(!user) return;
      const url = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
      setUser({...user, avatar: url});
      await authService.updateProfile(user.id, { avatar: url });
  };

  if(!user) return <div>Yükleniyor...</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
        <h2 className="text-3xl font-display font-bold text-white">Profil Düzenle</h2>
        
        {message && (
            <div className="bg-green-500/10 text-green-400 p-3 rounded border border-green-500/20 text-center animate-pulse">
                {message}
            </div>
        )}

        <div className="bg-fifa-card p-6 rounded-xl border border-gray-700">
            <div className="flex flex-col items-center mb-6">
                <img src={user.avatar} className="w-24 h-24 rounded-full border-4 border-fifa-accent shadow-lg mb-4 bg-gray-800" />
                <h3 className="text-xl font-bold">{user.username}</h3>
                <p className="text-gray-400 text-sm">{user.email}</p>
            </div>

            <div className="space-y-4">
                <div>
                    <label className="block text-gray-400 text-xs uppercase font-bold mb-1">Kullanıcı Adı</label>
                    <input 
                        type="text" 
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full bg-fifa-dark border border-gray-600 rounded p-3 text-white focus:border-fifa-accent outline-none"
                    />
                </div>

                <div className="pt-4">
                    <label className="block text-gray-400 text-xs uppercase font-bold mb-3">Avatar Seç</label>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                        {AVATAR_SEEDS.map(seed => {
                            const url = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
                            return (
                                <div 
                                    key={seed} 
                                    onClick={() => changeAvatar(seed)}
                                    className={`cursor-pointer rounded-full overflow-hidden border-2 transition hover:scale-110 ${user.avatar === url ? 'border-fifa-accent ring-2 ring-fifa-accent/30' : 'border-gray-700 hover:border-white'}`}
                                >
                                    <img src={url} className="w-full h-full bg-gray-800" />
                                </div>
                            )
                        })}
                    </div>
                </div>

                <button 
                    onClick={handleUpdate}
                    disabled={saving}
                    className="w-full bg-fifa-accent hover:bg-sky-400 text-fifa-dark font-bold py-3 rounded mt-4 transition"
                >
                    {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
            </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
            <StatBox label="Toplam Galibiyet" value={user.stats.wins} color="text-green-400" />
            <StatBox label="Toplam Mağlubiyet" value={user.stats.losses} color="text-red-400" />
            <StatBox label="Turnuva Şampiyonluğu" value={user.stats.tournamentsWon} color="text-yellow-400" />
        </div>
    </div>
  );
};

const StatBox = ({ label, value, color }: any) => (
    <div className="bg-fifa-card p-4 rounded-lg border border-gray-700 text-center">
        <div className={`text-2xl font-display font-bold ${color}`}>{value}</div>
        <div className="text-[10px] text-gray-400 uppercase tracking-wider">{label}</div>
    </div>
);