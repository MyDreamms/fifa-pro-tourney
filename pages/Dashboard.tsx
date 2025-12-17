import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { tournamentService, authService, teamService, eventBus } from '../services/mockBackend';
import { Tournament, User, Match, Team } from '../types';

export const Dashboard = () => {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedUserStat, setSelectedUserStat] = useState<string | null>(null);

  const navigate = useNavigate();

  const loadData = () => {
    setTournaments(tournamentService.getTournamentsSync());
    setUsers(authService.getAllUsers());
    setTeams(teamService.getTeamsSync());
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    eventBus.addEventListener('tournaments', handler);
    eventBus.addEventListener('users', handler);
    eventBus.addEventListener('teams', handler);
    return () => {
        eventBus.removeEventListener('tournaments', handler);
        eventBus.removeEventListener('users', handler);
        eventBus.removeEventListener('teams', handler);
    };
  }, []);

  const handleDeleteTournament = async (e: React.MouseEvent, tId: string) => {
      e.preventDefault();
      e.stopPropagation(); 
      
      if(window.confirm("Bu turnuvayı ve tüm verilerini kalıcı olarak silmek istediğinize emin misiniz?")) {
          try {
              await tournamentService.deleteTournament(tId);
          } catch (error) {
              console.error(error);
              alert("Silme işlemi sırasında bir hata oluştu.");
          }
      }
  };

  const statsData = useMemo(() => {
    if (users.length === 0) return null;

    const generalTable: Record<string, { 
        played: number, won: number, drawn: number, lost: number, 
        gf: number, ga: number, gd: number, pts: number, totalRating: number, ratingCount: number 
    }> = {};

    users.forEach(u => {
        generalTable[u.id] = { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, pts: 0, totalRating: 0, ratingCount: 0 };
    });

    const matrix: Record<string, Record<string, { played: number, wins: number, draws: number, losses: number }>> = {};
    users.forEach(u1 => {
        matrix[u1.id] = {};
        users.forEach(u2 => { if(u1.id !== u2.id) matrix[u1.id][u2.id] = { played: 0, wins: 0, draws: 0, losses: 0 }; });
    });

    let allMatches: Match[] = [];
    tournaments.forEach(t => {
        t.matches.forEach(m => {
            if(m.isPlayed && m.homeScore !== undefined && m.awayScore !== undefined) {
                allMatches.push(m);
                
                const home = generalTable[m.homePlayerId];
                const away = generalTable[m.awayPlayerId];
                
                const homeScore = Number(m.homeScore);
                const awayScore = Number(m.awayScore);

                // Rating Calculation logic
                const homeTeam = teams.find(tm => tm.id === m.homeTeamId);
                const awayTeam = teams.find(tm => tm.id === m.awayTeamId);

                if (home && away) {
                    home.played++; away.played++;
                    home.gf += homeScore; home.ga += awayScore; home.gd = home.gf - home.ga;
                    away.gf += awayScore; away.ga += homeScore; away.gd = away.gf - away.ga;

                    if(homeTeam) {
                        home.totalRating += Math.round((homeTeam.att + homeTeam.mid + homeTeam.def)/3);
                        home.ratingCount++;
                    }
                    if(awayTeam) {
                        away.totalRating += Math.round((awayTeam.att + awayTeam.mid + awayTeam.def)/3);
                        away.ratingCount++;
                    }

                    if (homeScore > awayScore) {
                        home.won++; home.pts += 3;
                        away.lost++;
                    } else if (awayScore > homeScore) {
                        away.won++; away.pts += 3;
                        home.lost++;
                    } else {
                        home.drawn++; home.pts += 1;
                        away.drawn++; away.pts += 1;
                    }
                }

                const homeStats = matrix[m.homePlayerId]?.[m.awayPlayerId];
                const awayStats = matrix[m.awayPlayerId]?.[m.homePlayerId];
                if(homeStats && awayStats) {
                    homeStats.played++; awayStats.played++;
                    if(homeScore > awayScore) { homeStats.wins++; awayStats.losses++; }
                    else if(awayScore > homeScore) { awayStats.wins++; homeStats.losses++; }
                    else { homeStats.draws++; awayStats.draws++; }
                }
            }
        });
    });

    const sortedTable = Object.entries(generalTable)
        .map(([id, stats]) => ({ 
            id, 
            ...stats, 
            avgRating: stats.ratingCount > 0 ? (stats.totalRating / stats.ratingCount).toFixed(1) : '-' 
        }))
        .sort((a, b) => {
             // Strict numeric sort Descending
             if (Number(b.pts) !== Number(a.pts)) return Number(b.pts) - Number(a.pts);
             if (Number(b.gd) !== Number(a.gd)) return Number(b.gd) - Number(a.gd);
             return Number(b.gf) - Number(a.gf);
        });

    // Ezici Üstünlük (Top 3 Pairs)
    const dominanceList: { winner: string, loser: string, rate: number, wins: number, total: number }[] = [];
    Object.keys(matrix).forEach(p1 => {
        Object.keys(matrix[p1]).forEach(p2 => {
            const data = matrix[p1][p2];
            if (data.played >= 3 && data.wins > 0) {
                const rate = (data.wins / data.played) * 100;
                dominanceList.push({ winner: p1, loser: p2, rate, wins: data.wins, total: data.played });
            }
        });
    });
    // Sort by rate desc, then total games desc
    const topDominance = dominanceList.sort((a,b) => b.rate - a.rate || b.total - a.total).slice(0, 3);

    // Eğlenceli İstatistikler (Awards)
    const awards = {
        topScorer: sortedTable.length > 0 ? [...sortedTable].sort((a,b) => b.gf - a.gf)[0] : null,
        bestDefense: sortedTable.length > 0 ? [...sortedTable].sort((a,b) => a.ga - b.ga)[0] : null,
    };

    return { matrix, topDominance, generalTable: sortedTable, totalMatches: allMatches.length, awards };
  }, [tournaments, users, teams]);

  const getUser = (id: string) => users.find(u => u.id === id);

  return (
    <div className="space-y-8 pb-20">
      
      {/* 1. ÖNE ÇIKAN İSTATİSTİKLER (Grid) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          
          {/* Ezici Üstünlük Kartı */}
          <div className="bg-gradient-to-br from-red-900/50 to-fifa-card border border-red-500/30 p-4 rounded-xl shadow-lg relative overflow-hidden group">
               <div className="absolute top-0 right-0 p-2 opacity-10 text-6xl group-hover:scale-110 transition">🔥</div>
               <h3 className="text-red-400 font-bold text-xs uppercase mb-2 border-b border-red-500/30 pb-1">Ezici Üstünlükler</h3>
               {statsData && statsData.topDominance.length > 0 ? (
                   <div className="space-y-2">
                       {statsData.topDominance.map((d, i) => (
                           <div key={i} className="flex justify-between items-center text-xs">
                               <div className="flex items-center">
                                   <span className="font-bold text-white">{getUser(d.winner)?.username}</span>
                                   <span className="text-gray-500 mx-1">vs</span>
                                   <span className="text-gray-400">{getUser(d.loser)?.username}</span>
                               </div>
                               <span className="font-bold text-red-500 bg-red-900/20 px-1 rounded">%{d.rate.toFixed(0)}</span>
                           </div>
                       ))}
                   </div>
               ) : (
                   <div className="text-gray-500 text-xs italic mt-2">Veri yok</div>
               )}
          </div>

          {/* Gol Makinesi */}
          {statsData && statsData.awards.topScorer && (
              <div className="bg-gradient-to-br from-blue-900/50 to-fifa-card border border-blue-500/30 p-4 rounded-xl shadow-lg relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-6xl group-hover:scale-110 transition">⚽</div>
                  <h3 className="text-blue-400 font-bold text-xs uppercase mb-1">Gol Makinesi</h3>
                  <div className="flex items-end justify-between">
                     <div className="text-white font-bold text-lg">{getUser(statsData.awards.topScorer.id)?.username}</div>
                     <div className="text-3xl font-display font-bold text-blue-500">{statsData.awards.topScorer.gf} <span className="text-sm">Gol</span></div>
                  </div>
              </div>
          )}

          {/* Duvar (Defans) */}
          {statsData && statsData.awards.bestDefense && (
              <div className="bg-gradient-to-br from-green-900/50 to-fifa-card border border-green-500/30 p-4 rounded-xl shadow-lg relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-6xl group-hover:scale-110 transition">🛡️</div>
                  <h3 className="text-green-400 font-bold text-xs uppercase mb-1">Duvar</h3>
                  <div className="flex items-end justify-between">
                     <div className="text-white font-bold text-lg">{getUser(statsData.awards.bestDefense.id)?.username}</div>
                     <div className="text-3xl font-display font-bold text-green-500">{statsData.awards.bestDefense.ga} <span className="text-sm">Yedi</span></div>
                  </div>
              </div>
          )}
          
           {/* Toplam Maç */}
           <div className="bg-fifa-card border border-gray-700 p-4 rounded-xl flex flex-col justify-center">
                <div className="text-gray-400 text-xs uppercase font-bold">Toplam Maç</div>
                <div className="text-3xl text-white font-display font-bold">{statsData?.totalMatches || 0}</div>
           </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* SOL: Genel Puan Durumu Tablosu */}
          <div className="lg:col-span-2 space-y-6">
              <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-display font-bold text-white">Genel Sıralama</h2>
              </div>

              {/* DESKTOP VIEW (Table) - Hidden on Mobile */}
              <div className="hidden md:block bg-fifa-card rounded-xl overflow-x-auto border border-gray-700 shadow-xl">
                  <table className="w-full text-sm min-w-[500px]">
                      <thead className="bg-fifa-dark text-gray-400 uppercase text-xs">
                          <tr>
                              <th className="p-3 text-left">Oyuncu</th>
                              <th className="p-3 text-center">O</th>
                              <th className="p-3 text-center text-green-400">G</th>
                              <th className="p-3 text-center text-gray-400">B</th>
                              <th className="p-3 text-center text-red-400">M</th>
                              <th className="p-3 text-center text-blue-400">A</th>
                              <th className="p-3 text-center text-orange-400">Y</th>
                              <th className="p-3 text-center">Av</th>
                              <th className="p-3 text-center text-yellow-500">Ort. Güç</th>
                              <th className="p-3 text-center text-fifa-accent font-bold text-sm">P</th>
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-700">
                          {statsData?.generalTable.map((row, idx) => {
                              const u = getUser(row.id);
                              return (
                                  <tr 
                                    key={row.id} 
                                    onClick={() => setSelectedUserStat(selectedUserStat === row.id ? null : row.id)}
                                    className={`hover:bg-gray-700/50 cursor-pointer transition ${selectedUserStat === row.id ? 'bg-white/5' : ''}`}
                                  >
                                      <td className="p-3 flex items-center space-x-3">
                                          <span className={`font-mono font-bold w-4 ${idx === 0 ? 'text-yellow-400' : 'text-gray-500'}`}>{idx + 1}</span>
                                          {u && <img src={u.avatar} className="w-8 h-8 rounded-full" />}
                                          <div className="flex flex-col">
                                            <span className="font-bold">{u?.username}</span>
                                            {u?.stats.tournamentsWon > 0 && <span className="text-[10px] text-yellow-500">🏆 x{u.stats.tournamentsWon}</span>}
                                          </div>
                                      </td>
                                      <td className="p-3 text-center text-gray-300 font-bold">{row.played}</td>
                                      <td className="p-3 text-center text-green-400/80">{row.won}</td>
                                      <td className="p-3 text-center text-gray-400/80">{row.drawn}</td>
                                      <td className="p-3 text-center text-red-400/80">{row.lost}</td>
                                      <td className="p-3 text-center font-bold text-blue-400/80">{row.gf}</td>
                                      <td className="p-3 text-center font-bold text-orange-400/80">{row.ga}</td>
                                      <td className="p-3 text-center font-mono">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                                      <td className="p-3 text-center font-bold text-yellow-500/80">{row.avgRating}</td>
                                      <td className="p-3 text-center font-bold text-lg text-fifa-accent bg-fifa-dark/30">{row.pts}</td>
                                  </tr>
                              );
                          })}
                      </tbody>
                  </table>
              </div>

              {/* MOBILE VIEW (Cards) - Visible only on Mobile */}
              <div className="md:hidden space-y-3">
                  {statsData?.generalTable.map((row, idx) => {
                      const u = getUser(row.id);
                      const isSelected = selectedUserStat === row.id;
                      return (
                        <div key={row.id} onClick={() => setSelectedUserStat(isSelected ? null : row.id)} className={`bg-fifa-card p-4 rounded-xl border ${isSelected ? 'border-fifa-accent' : 'border-gray-700'} shadow-lg`}>
                            <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center space-x-3">
                                    <div className={`font-mono font-bold text-lg w-6 ${idx === 0 ? 'text-yellow-400' : 'text-gray-500'}`}>#{idx + 1}</div>
                                    <div className="relative">
                                        {u && <img src={u.avatar} className="w-10 h-10 rounded-full border border-gray-600" />}
                                        {u?.stats.tournamentsWon > 0 && (
                                            <div className="absolute -top-1 -right-1 bg-yellow-500 text-yellow-900 text-[9px] px-1 rounded-full font-bold">
                                                🏆{u.stats.tournamentsWon}
                                            </div>
                                        )}
                                    </div>
                                    <div className="font-bold text-lg">{u?.username}</div>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-2xl font-display font-bold text-fifa-accent">{row.pts}</span>
                                    <span className="text-[10px] uppercase text-gray-400 font-bold">Puan</span>
                                </div>
                            </div>
                            
                            {/* Stats Grid - 4 Columns, 2 Rows */}
                            <div className="grid grid-cols-4 gap-2 bg-gray-900/50 p-2 rounded-lg text-center">
                                <div>
                                    <div className="text-[9px] text-gray-500">O</div>
                                    <div className="text-sm font-bold">{row.played}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">G</div>
                                    <div className="text-sm font-bold text-green-400">{row.won}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">B</div>
                                    <div className="text-sm font-bold text-gray-400">{row.drawn}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">M</div>
                                    <div className="text-sm font-bold text-red-400">{row.lost}</div>
                                </div>
                                {/* Row 2 */}
                                <div>
                                    <div className="text-[9px] text-gray-500">A</div>
                                    <div className="text-sm font-bold text-blue-400">{row.gf}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">Y</div>
                                    <div className="text-sm font-bold text-orange-400">{row.ga}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">Av</div>
                                    <div className="text-sm font-bold text-gray-300">{row.gd > 0 ? `+${row.gd}` : row.gd}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] text-gray-500">Güç</div>
                                    <div className="text-sm font-bold text-yellow-500">{row.avgRating}</div>
                                </div>
                            </div>
                            
                            <div className="mt-2 text-center text-xs text-gray-500">
                                {isSelected ? "Detayları gizlemek için dokun" : "Detaylı rekabet için dokun"}
                            </div>
                        </div>
                      )
                  })}
              </div>

              {/* Detaylı İstatistikler (Accordion) */}
              {selectedUserStat && (
                  <div className="bg-fifa-dark border border-gray-700 p-5 rounded-xl animate-in zoom-in-95 duration-200">
                      <h3 className="text-gray-400 uppercase text-xs font-bold mb-4 flex items-center">
                          <span className="w-2 h-2 bg-fifa-accent rounded-full mr-2"></span>
                          Detaylı Rekabet: <span className="text-white ml-1">{getUser(selectedUserStat)?.username}</span>
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {users.filter(u => u.id !== selectedUserStat).map(opponent => {
                              const stats = statsData?.matrix[selectedUserStat]?.[opponent.id];
                              if(!stats) return null;
                              const total = stats.played;
                              const winRate = total > 0 ? ((stats.wins / total) * 100).toFixed(0) : 0;
                              
                              return (
                                  <div key={opponent.id} className="bg-fifa-card p-3 rounded flex items-center justify-between border border-gray-700/50 hover:border-gray-500 transition">
                                      <div className="flex items-center space-x-3">
                                          <img src={opponent.avatar} className="w-8 h-8 rounded-full border border-gray-600 opacity-80" />
                                          <div>
                                            <div className="text-sm font-bold text-white">{opponent.username}</div>
                                            <div className="text-[10px] text-gray-400">{total} maç</div>
                                          </div>
                                      </div>
                                      <div className="text-right">
                                          <div className="text-[10px] font-mono text-gray-300 mb-1">
                                            <span className="text-green-400">{stats.wins}G</span> - {stats.draws}B - <span className="text-red-400">{stats.losses}M</span>
                                          </div>
                                          <div className={`text-xs font-bold ${Number(winRate) > 50 ? 'text-green-400' : 'text-gray-400'}`}>
                                            %{winRate} Win
                                          </div>
                                      </div>
                                  </div>
                              );
                          })}
                      </div>
                  </div>
              )}
          </div>

          {/* SAĞ: Aksiyon ve Listeler */}
          <div className="space-y-6">
              <div className="bg-gradient-to-br from-fifa-accent to-blue-600 rounded-xl p-6 text-white shadow-lg transform hover:scale-[1.02] transition-transform cursor-pointer" onClick={() => setShowCreate(true)}>
                  <div className="flex justify-between items-start">
                    <div>
                        <h3 className="font-display font-bold text-2xl mb-1">Yeni Sezon</h3>
                        <p className="text-blue-100 text-sm">Hemen yeni bir lig başlat.</p>
                    </div>
                    <span className="text-4xl">🏆</span>
                  </div>
              </div>

              <h3 className="text-lg font-bold font-display text-white border-b border-gray-700 pb-2">Devam Eden Sezonlar</h3>
              <div className="space-y-3">
                  {tournaments.filter(t => t.status === 'active').length === 0 && (
                      <div className="text-center p-4 border border-dashed border-gray-700 rounded-lg">
                          <p className="text-gray-500 text-xs">Aktif turnuva yok.</p>
                      </div>
                  )}
                  {tournaments.filter(t => t.status === 'active').map(t => (
                      <div key={t.id} onClick={() => navigate(`/tournament/${t.id}`)} className="bg-fifa-card p-3 rounded-lg border border-gray-700 cursor-pointer hover:border-fifa-accent transition group shadow-md relative">
                          <button 
                              onClick={(e) => handleDeleteTournament(e, t.id)}
                              className="absolute top-2 right-2 bg-gray-800 hover:bg-red-600 text-gray-400 hover:text-white p-1.5 rounded-full transition z-20 shadow-sm"
                              title="Turnuvayı Sil"
                          >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                          </button>

                          <div className="flex justify-between items-center mb-1 pr-8">
                              <span className="font-bold text-white text-sm group-hover:text-fifa-accent transition">{t.name}</span>
                              <span className="text-[10px] uppercase font-bold bg-green-900/50 text-green-300 px-2 py-0.5 rounded border border-green-500/30">{t.currentWeek}. Hafta</span>
                          </div>
                          <div className="h-1 w-full bg-gray-700 rounded-full overflow-hidden mt-2">
                              <div className="h-full bg-fifa-accent transition-all duration-500" style={{width: `${(t.currentWeek / 10) * 100}%`}}></div>
                          </div>
                      </div>
                  ))}
              </div>

               <h3 className="text-lg font-bold font-display text-white pt-4 border-b border-gray-700 pb-2">Şampiyonlar Müzesi</h3>
               <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                  {tournaments.filter(t => t.status === 'completed').length === 0 && <p className="text-gray-600 text-xs italic">Müze boş.</p>}
                  {tournaments.filter(t => t.status === 'completed').map(t => (
                      <div key={t.id} onClick={() => navigate(`/tournament/${t.id}`)} className="bg-fifa-card p-2 rounded border border-gray-700 flex justify-between items-center opacity-70 hover:opacity-100 cursor-pointer transition relative group">
                          <span className="text-xs text-gray-300 truncate w-32">{t.name}</span>
                          <div className="flex items-center space-x-2">
                               <div className="flex items-center text-yellow-500 text-[10px] font-bold bg-yellow-900/10 px-2 py-1 rounded">
                                  <span className="mr-1">🥇</span> {getUser(t.championId || '')?.username || '?'}
                               </div>
                               <button 
                                      onClick={(e) => handleDeleteTournament(e, t.id)}
                                      className="text-gray-600 hover:text-red-400 p-1 rounded hover:bg-red-900/20 transition z-20"
                                      title="Turnuvayı Sil"
                                  >
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                      </svg>
                               </button>
                          </div>
                      </div>
                  ))}
               </div>
          </div>
      </div>

      {showCreate && <CreateModal onClose={() => setShowCreate(false)} tournamentCount={tournaments.length} />}
    </div>
  );
};

const CreateModal = ({ onClose, tournamentCount }: { onClose: () => void, tournamentCount: number }) => {
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [byePlayerId, setByePlayerId] = useState<string>("");
  const [selectionMode, setSelectionMode] = useState<'spin' | 'manual'>('spin'); // NEW STATE
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAvailableUsers(authService.getAllUsers());
    const me = authService.getCurrentUser();
    if(me) setSelectedUsers([me.id]);
  }, []);

  const toggleUser = (id: string) => {
    if (selectedUsers.includes(id)) {
      setSelectedUsers(selectedUsers.filter(u => u !== id));
      if(byePlayerId === id) setByePlayerId(""); // Reset if removed
    } else {
      if (selectedUsers.length < 5) {
        setSelectedUsers([...selectedUsers, id]);
      }
    }
  };

  const handleCreate = async () => {
    if (selectedUsers.length !== 5) return alert('Tam olarak 5 oyuncu seçmelisiniz.');
    setLoading(true);
    // Auto-name: "1. Sezon", "2. Sezon" vs.
    const autoName = `${tournamentCount + 1}. Sezon`;
    
    try {
      await tournamentService.create(autoName, selectedUsers, byePlayerId || undefined, selectionMode);
      onClose();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  const selectedUserObjects = availableUsers.filter(u => selectedUsers.includes(u.id));

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-fifa-card w-full max-w-lg rounded-2xl border border-gray-600 shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-6 border-b border-gray-700">
          <h3 className="text-2xl font-display font-bold">Turnuva Oluştur</h3>
          <p className="text-sm text-gray-400">Otomatik İsim: <span className="text-fifa-accent font-bold">{tournamentCount + 1}. Sezon</span></p>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-gray-400 text-sm mb-2">5 Oyuncu Seç ({selectedUsers.length}/5)</label>
            <div className="max-h-40 overflow-y-auto space-y-2 border border-gray-700 p-2 rounded bg-fifa-dark">
              {availableUsers.map(u => (
                <div 
                  key={u.id} 
                  onClick={() => toggleUser(u.id)}
                  className={`flex items-center p-3 rounded cursor-pointer transition ${selectedUsers.includes(u.id) ? 'bg-fifa-accent text-fifa-dark font-bold' : 'hover:bg-gray-700'}`}
                >
                  <img src={u.avatar} className="w-8 h-8 rounded-full mr-3" />
                  <span>{u.username}</span>
                  {selectedUsers.includes(u.id) && <span className="ml-auto">✓</span>}
                </div>
              ))}
            </div>
            {availableUsers.length < 5 && <p className="text-red-400 text-xs mt-2 bg-red-900/20 p-2 rounded">Yeterli kullanıcı yok. Farklı tarayıcılardan kayıt olun.</p>}
          </div>

          {/* Selection Mode Toggle */}
          <div>
              <label className="block text-gray-400 text-xs uppercase font-bold mb-2">Kura Yöntemi</label>
              <div className="grid grid-cols-2 gap-2">
                  <button 
                      onClick={() => setSelectionMode('spin')}
                      className={`p-2 rounded border text-sm font-bold transition ${selectionMode === 'spin' ? 'bg-purple-600 border-purple-400 text-white' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                  >
                      🎰 Otomatik (Spin)
                  </button>
                  <button 
                      onClick={() => setSelectionMode('manual')}
                      className={`p-2 rounded border text-sm font-bold transition ${selectionMode === 'manual' ? 'bg-blue-600 border-blue-400 text-white' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                  >
                      ✍️ Manuel Seçim
                  </button>
              </div>
          </div>

          {/* Bay Geçme Opsiyonu */}
          {selectedUsers.length === 5 && (
              <div className="animate-in slide-in-from-top-2">
                  <label className="block text-gray-400 text-xs uppercase font-bold mb-2">1. Hafta Bay Geçecek Kişi (Opsiyonel)</label>
                  <select 
                    value={byePlayerId} 
                    onChange={(e) => setByePlayerId(e.target.value)}
                    className="w-full bg-fifa-dark border border-gray-600 rounded p-3 text-white focus:border-fifa-accent outline-none"
                  >
                      <option value="">Rastgele Seçilsin</option>
                      {selectedUserObjects.map(u => (
                          <option key={u.id} value={u.id}>{u.username}</option>
                      ))}
                  </select>
              </div>
          )}
        </div>
        <div className="p-6 border-t border-gray-700 flex justify-end space-x-3 bg-fifa-dark/30">
          <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white transition">İptal</button>
          <button onClick={handleCreate} disabled={selectedUsers.length !== 5 || loading} className="px-6 py-2 bg-fifa-accent hover:bg-sky-400 text-fifa-dark font-bold rounded shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center">
            {loading ? <span className="animate-spin mr-2">⏳</span> : null}
            Oluştur
          </button>
        </div>
      </div>
    </div>
  );
};