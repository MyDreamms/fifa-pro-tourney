import React, { useEffect, useState } from 'react';
import { teamService, eventBus } from '../services/mockBackend';
import { Team } from '../types';

export const TeamManager = () => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [editingTeam, setEditingTeam] = useState<Partial<Team> | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    setTeams(teamService.getTeamsSync());
    const handler = () => setTeams(teamService.getTeamsSync());
    eventBus.addEventListener('teams', handler);
    return () => eventBus.removeEventListener('teams', handler);
  }, []);

  const handleDelete = async (id: number) => {
    if(window.confirm('Bu takımı silmek istediğinize emin misiniz?')) {
        await teamService.deleteTeam(id);
    }
  };

  const handleEdit = (team: Team) => {
      setEditingTeam(team);
      setIsModalOpen(true);
  };

  const handleNew = () => {
      setEditingTeam({ name: '', league: '', att: 75, mid: 75, def: 75, logo: 'https://via.placeholder.com/150' });
      setIsModalOpen(true);
  };

  const saveTeam = async () => {
      if(!editingTeam || !editingTeam.name) return;
      
      if(editingTeam.id) {
          await teamService.updateTeam(editingTeam.id, editingTeam);
      } else {
          await teamService.addTeam(editingTeam as Team);
      }
      setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <h2 className="text-3xl font-display font-bold text-white">Takım Yönetimi</h2>
            <button onClick={handleNew} className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded font-bold transition shadow-lg">
                + Yeni Takım Ekle
            </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {teams.map(team => {
                 const overall = Math.round((team.att + team.mid + team.def) / 3);
                 return (
                    <div key={team.id} className="bg-fifa-card p-4 rounded-lg border border-gray-700 hover:border-gray-500 transition group relative">
                        <div className="absolute top-2 right-2 flex space-x-1 opacity-0 group-hover:opacity-100 transition">
                            <button onClick={() => handleEdit(team)} className="bg-blue-600 p-1 rounded text-xs">✏️</button>
                            <button onClick={() => handleDelete(team.id)} className="bg-red-600 p-1 rounded text-xs">🗑️</button>
                        </div>

                        <div className="flex items-center space-x-4 mb-3">
                            <img src={team.logo} className="w-12 h-12 object-contain" />
                            <div className="overflow-hidden">
                                <div className="font-bold truncate">{team.name}</div>
                                <div className="text-xs text-gray-400">{team.league}</div>
                            </div>
                        </div>
                        
                        <div className="flex justify-between items-center bg-gray-900 p-2 rounded">
                            <div className="text-center w-1/4 border-r border-gray-700">
                                <div className="text-[9px] text-gray-500">OVR</div>
                                <div className={`font-bold ${overall > 80 ? 'text-yellow-400' : 'text-white'}`}>{overall}</div>
                            </div>
                            <div className="text-center w-1/4">
                                <div className="text-[9px] text-gray-500">ATT</div>
                                <div className="text-green-400 font-bold text-xs">{team.att}</div>
                            </div>
                            <div className="text-center w-1/4">
                                <div className="text-[9px] text-gray-500">MID</div>
                                <div className="text-blue-400 font-bold text-xs">{team.mid}</div>
                            </div>
                            <div className="text-center w-1/4">
                                <div className="text-[9px] text-gray-500">DEF</div>
                                <div className="text-orange-400 font-bold text-xs">{team.def}</div>
                            </div>
                        </div>
                    </div>
                 )
            })}
        </div>

        {isModalOpen && editingTeam && (
            <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
                <div className="bg-fifa-card w-full max-w-md p-6 rounded-xl border border-gray-600 shadow-2xl">
                    <h3 className="text-xl font-bold mb-4">{editingTeam.id ? 'Takımı Düzenle' : 'Yeni Takım'}</h3>
                    <div className="space-y-3">
                        <input 
                            placeholder="Takım Adı" 
                            className="w-full bg-gray-800 p-2 rounded border border-gray-600"
                            value={editingTeam.name}
                            onChange={e => setEditingTeam({...editingTeam, name: e.target.value})}
                        />
                         <input 
                            placeholder="Lig" 
                            className="w-full bg-gray-800 p-2 rounded border border-gray-600"
                            value={editingTeam.league}
                            onChange={e => setEditingTeam({...editingTeam, league: e.target.value})}
                        />
                         <input 
                            placeholder="Logo URL" 
                            className="w-full bg-gray-800 p-2 rounded border border-gray-600"
                            value={editingTeam.logo}
                            onChange={e => setEditingTeam({...editingTeam, logo: e.target.value})}
                        />
                        <div className="grid grid-cols-3 gap-2">
                            <div>
                                <label className="text-xs text-gray-400">ATT</label>
                                <input type="number" className="w-full bg-gray-800 p-2 rounded border border-gray-600" value={editingTeam.att} onChange={e => setEditingTeam({...editingTeam, att: Number(e.target.value)})} />
                            </div>
                            <div>
                                <label className="text-xs text-gray-400">MID</label>
                                <input type="number" className="w-full bg-gray-800 p-2 rounded border border-gray-600" value={editingTeam.mid} onChange={e => setEditingTeam({...editingTeam, mid: Number(e.target.value)})} />
                            </div>
                            <div>
                                <label className="text-xs text-gray-400">DEF</label>
                                <input type="number" className="w-full bg-gray-800 p-2 rounded border border-gray-600" value={editingTeam.def} onChange={e => setEditingTeam({...editingTeam, def: Number(e.target.value)})} />
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-end space-x-2 mt-6">
                        <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-400 hover:text-white">İptal</button>
                        <button onClick={saveTeam} className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded font-bold">Kaydet</button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};