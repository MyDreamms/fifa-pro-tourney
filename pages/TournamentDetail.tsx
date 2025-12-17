import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Tournament, Match, User, StandingsRow, Team } from '../types';
import { tournamentService, authService, teamService, eventBus } from '../services/mockBackend';
import SpinWheel from '../components/SpinWheel';

// --- Match Card Component ---
const MatchCard = ({ match, tournamentId, homeUser, awayUser, homeTeam, awayTeam, isDrawDone, spinState, isCurrentWeek, readOnlyMode = false, tournamentStatus, selectionMode, allTeams }: any) => {
    const [homeScore, setHomeScore] = useState(match.homeScore ?? 0);
    const [awayScore, setAwayScore] = useState(match.awayScore ?? 0);
    const [isModified, setIsModified] = useState(false);

    useEffect(() => {
        setHomeScore(match.homeScore ?? 0);
        setAwayScore(match.awayScore ?? 0);
        setIsModified(false);
    }, [match]);

    const handleSave = () => {
        if (homeScore < 0 || awayScore < 0) return;
        tournamentService.updateMatch(tournamentId, match.id, homeScore, awayScore);
        setIsModified(false);
    };

    const handleManualTeamSelect = async (side: 'home' | 'away', teamIdStr: string) => {
        const teamId = parseInt(teamIdStr);
        if(!isNaN(teamId)) {
            await tournamentService.updateMatchTeam(tournamentId, match.id, side, teamId);
        }
    };

    // Determine if editing is allowed: 
    // Tournament must be active, and if readOnlyMode is forced (e.g. completed tournament), we block it.
    // If it is active, we allow editing regardless of the week.
    const canEdit = tournamentStatus === 'active' && !readOnlyMode;

    const handleScoreChange = (type: 'home' | 'away', delta: number) => {
        if (!canEdit) return;
        
        if(type === 'home') {
            const newVal = Math.max(0, homeScore + delta);
            setHomeScore(newVal);
        } else {
            const newVal = Math.max(0, awayScore + delta);
            setAwayScore(newVal);
        }
        setIsModified(true);
    };

    // Helper to render the Team part (SpinWheel or Dropdown)
    const renderTeamSection = (player: User | undefined, team: Team | undefined, side: 'home' | 'away') => {
        const isSpinning = spinState[side === 'home' ? match.homePlayerId : match.awayPlayerId];
        const isAutoSpinMode = selectionMode === 'spin';
        const teamId = team?.id;

        // Visual for "Team Selected" (Reuse SpinWheel Result Card Look)
        if (teamId) {
             // In manual mode, allow clicking to re-select (change team)
             const canChange = selectionMode === 'manual' && canEdit && !match.isPlayed;
             
             return (
                 <div className="w-full h-24 flex items-center justify-center relative group/team">
                    <SpinWheel 
                        isSpinning={false} 
                        targetTeamId={teamId} 
                        onComplete={() => {}} 
                    />
                    {canChange && (
                         <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover/team:opacity-100 transition cursor-pointer" onClick={() => handleManualTeamSelect(side, '0')}>
                             <span className="text-xs font-bold text-white bg-gray-800 px-2 py-1 rounded border border-gray-600">Değiştir</span>
                         </div>
                    )}
                 </div>
             )
        }

        // Logic for "No Team Selected"
        if (isAutoSpinMode) {
             return (
                <div className="w-full h-24 flex items-center justify-center">
                    <SpinWheel 
                        isSpinning={isSpinning || (!teamId && !isDrawDone && isCurrentWeek && !readOnlyMode)} 
                        targetTeamId={teamId} 
                        onComplete={() => {}} 
                    />
                </div>
             );
        } else {
             // Manual Mode: Show Dropdown
             if (!canEdit) return <div className="text-gray-500 text-xs mt-4">Seçilmedi</div>;

             return (
                 <div className="w-full h-24 flex items-center justify-center">
                     <select 
                        className="bg-fifa-dark border border-gray-600 rounded p-2 text-xs w-full max-w-[120px] text-white focus:border-fifa-accent outline-none"
                        onChange={(e) => handleManualTeamSelect(side, e.target.value)}
                        value=""
                     >
                         <option value="" disabled>Takım Seç ▼</option>
                         {allTeams && allTeams.map((t: Team) => (
                             <option key={t.id} value={t.id}>{t.name}</option>
                         ))}
                     </select>
                 </div>
             )
        }
    };

    return (
        <div className="bg-fifa-card p-3 rounded-lg border border-gray-700 flex flex-col items-stretch relative overflow-hidden group shadow-md hover:border-gray-600 transition-colors">
            {/* Platform Badge */}
            <div className="flex justify-center mb-2">
                 <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${match.platform === 'PS5' ? 'bg-blue-900/40 text-blue-300 border-blue-500/20' : 'bg-indigo-900/40 text-indigo-300 border-indigo-500/20'}`}>
                    {match.platform}
                </span>
            </div>

            <div className="flex items-start justify-between space-x-2">
                {/* Home Player */}
                <div className="flex-1 flex flex-col items-center text-center">
                    <div className="flex items-center space-x-2 mb-2">
                         <span className="font-bold text-xs truncate max-w-[70px]">{homeUser?.username}</span>
                         <img src={homeUser?.avatar} className="w-8 h-8 rounded-full border border-fifa-accent shadow-sm object-cover" />
                    </div>
                    {renderTeamSection(homeUser, homeTeam, 'home')}
                </div>

                {/* Score Controls */}
                <div className="flex flex-col items-center justify-center px-1 pt-4 min-w-[80px]">
                     {/* Show scores IF teams are selected OR if it's played */}
                     {(match.homeTeamId && match.awayTeamId) ? (
                        <div className="flex flex-col items-center space-y-2 w-full">
                             <div className="flex items-center justify-center space-x-2 w-full">
                                {/* Home Score Block */}
                                <div className="flex flex-col items-center">
                                    {canEdit && (
                                        <button onClick={() => handleScoreChange('home', 1)} className="text-gray-400 hover:text-white pb-1">▲</button>
                                    )}
                                    <input 
                                        type="number"
                                        value={homeScore}
                                        readOnly={!canEdit}
                                        onChange={(e) => { if(canEdit) { setHomeScore(Number(e.target.value)); setIsModified(true); } }}
                                        className={`w-10 h-10 bg-fifa-dark border border-gray-600 rounded text-center text-xl font-display font-bold outline-none ${canEdit ? 'focus:border-fifa-accent focus:bg-fifa-accent/10' : ''}`}
                                    />
                                    {canEdit && (
                                        <button onClick={() => handleScoreChange('home', -1)} className="text-gray-400 hover:text-white pt-1">▼</button>
                                    )}
                                </div>
                                
                                <span className="font-display text-gray-500 font-bold text-xl">-</span>

                                {/* Away Score Block */}
                                <div className="flex flex-col items-center">
                                    {canEdit && (
                                        <button onClick={() => handleScoreChange('away', 1)} className="text-gray-400 hover:text-white pb-1">▲</button>
                                    )}
                                    <input 
                                        type="number"
                                        value={awayScore}
                                        readOnly={!canEdit}
                                        onChange={(e) => { if(canEdit) { setAwayScore(Number(e.target.value)); setIsModified(true); } }}
                                        className={`w-10 h-10 bg-fifa-dark border border-gray-600 rounded text-center text-xl font-display font-bold outline-none ${canEdit ? 'focus:border-fifa-accent focus:bg-fifa-accent/10' : ''}`}
                                    />
                                    {canEdit && (
                                        <button onClick={() => handleScoreChange('away', -1)} className="text-gray-400 hover:text-white pt-1">▼</button>
                                    )}
                                </div>
                             </div>

                             {/* Update/Save Button - Always show if modified, or if correcting existing score */}
                             {(isModified || (canEdit && !match.isPlayed)) && (
                                <button 
                                    onClick={handleSave}
                                    className="bg-fifa-success hover:bg-green-400 text-fifa-dark text-xs font-bold px-3 py-1 rounded shadow transition-all w-full animate-pulse"
                                >
                                    {match.isPlayed ? 'Güncelle' : 'Kaydet'}
                                </button>
                             )}

                             {/* If played but user modifies, hide the "Saved" tick and show button above */}
                             {match.isPlayed && !isModified && (
                                 <div className="flex flex-col items-center">
                                      <div className="text-green-500 text-[10px] font-bold flex items-center animate-in zoom-in mb-1">
                                          <span className="mr-1">✓</span> Kayıtlı
                                      </div>
                                      {canEdit && (
                                          <button onClick={() => setIsModified(true)} className="text-[9px] text-gray-500 hover:text-gray-300 underline decoration-dotted">
                                              Düzelt
                                          </button>
                                      )}
                                 </div>
                             )}
                        </div>
                     ) : (
                        <div className="text-lg font-display font-bold text-gray-600 mt-6">VS</div>
                     )}
                </div>

                {/* Away Player */}
                <div className="flex-1 flex flex-col items-center text-center">
                    <div className="flex items-center space-x-2 mb-2 flex-row-reverse">
                         <span className="font-bold text-xs truncate max-w-[70px] mr-2">{awayUser?.username}</span>
                         <img src={awayUser?.avatar} className="w-8 h-8 rounded-full border border-red-500 shadow-sm ml-0 object-cover" />
                    </div>
                    {renderTeamSection(awayUser, awayTeam, 'away')}
                </div>
            </div>
        </div>
    );
};

// --- Main Page ---
export const TournamentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [spinState, setSpinState] = useState<Record<string, boolean>>({});
  
  // TABS: 'arena' (Matches + Standings side-by-side) or 'fixtures' (All weeks)
  const [activeTab, setActiveTab] = useState<'arena' | 'fixtures'>('arena');

  const refresh = () => {
    const list = tournamentService.getTournamentsSync();
    const t = list.find((x: Tournament) => x.id === id);
    if (t) setTournament(t);
    setUsers(authService.getAllUsers());
    setTeams(teamService.getTeamsSync());
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    eventBus.addEventListener('tournaments', handler);
    eventBus.addEventListener('users', handler);
    eventBus.addEventListener('teams', handler);
    return () => {
        eventBus.removeEventListener('tournaments', handler);
        eventBus.removeEventListener('users', handler);
        eventBus.removeEventListener('teams', handler);
    };
  }, [id]);

  const standings: StandingsRow[] = useMemo(() => {
    if (!tournament) return [];
    const rows: Record<string, StandingsRow> = {};
    tournament.participantIds.forEach(pid => {
      rows[pid] = { playerId: pid, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, avgRating: 0 };
    });
    tournament.matches.forEach(m => {
      if (m.isPlayed && m.homeScore !== undefined && m.awayScore !== undefined) {
        const h = rows[m.homePlayerId];
        const a = rows[m.awayPlayerId];
        h.played++; a.played++;
        h.gf += m.homeScore; h.ga += m.awayScore; h.gd = h.gf - h.ga;
        a.gf += m.awayScore; a.ga += m.homeScore; a.gd = a.gf - a.ga;
        if (m.homeScore > m.awayScore) { h.won++; h.points += 3; a.lost++; } 
        else if (m.awayScore > m.homeScore) { a.won++; a.points += 3; h.lost++; } 
        else { h.drawn++; h.points += 1; a.drawn++; a.points += 1; }
      }
    });
    Object.keys(rows).forEach(pid => {
       const teamIds = tournament.teamHistory[pid] || [];
       if(teamIds.length > 0) {
           const total = teamIds.reduce((sum, tid) => {
               const team = teams.find(t => t.id === tid);
               const rating = team ? Math.round((team.att + team.mid + team.def) / 3) : 0;
               return sum + rating;
           }, 0);
           rows[pid].avgRating = parseFloat((total / teamIds.length).toFixed(1));
       }
    });
    return Object.values(rows).sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf;
    });
  }, [tournament, teams]);

  const handleDraw = async () => {
    if (!tournament) return;
    const involvedPlayers = new Set<string>();
    const activeMatches = tournament.matches.filter(m => m.week === tournament.currentWeek);
    activeMatches.forEach(m => {
        involvedPlayers.add(m.homePlayerId);
        involvedPlayers.add(m.awayPlayerId);
    });
    const newSpinState: Record<string, boolean> = {};
    involvedPlayers.forEach(id => newSpinState[id] = true);
    setSpinState(newSpinState);

    try {
        await tournamentService.performDraw(tournament.id, tournament.currentWeek);
    } catch (e) {
        alert(e);
        setSpinState({});
    }
  };

  const getTeam = (id?: number) => teams.find(t => t.id === id);
  const getUser = (id: string) => users.find(u => u.id === id);

  if (!tournament) {
    return <div className="p-20 text-center text-gray-400 font-display text-xl animate-pulse">Arena Yükleniyor...</div>;
  }

  const currentWeekMatches = tournament.matches.filter(m => m.week === tournament.currentWeek);
  const isCurrentWeekComplete = currentWeekMatches.every(m => m.isPlayed);
  const isCurrentWeekDrawDone = currentWeekMatches.every(m => m.homeTeamId && m.awayTeamId);

  const advanceWeek = async () => {
    if (!tournament) return;
    if (tournament.currentWeek < 10) {
      await tournamentService.advanceWeek(tournament.id);
    } else {
      await tournamentService.finishTournament(tournament.id);
      navigate('/dashboard');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-fifa-card p-4 md:p-6 rounded-xl border border-gray-700 shadow-xl">
        <div className="text-center md:text-left mb-4 md:mb-0">
          <h1 className="text-2xl md:text-4xl font-display font-bold text-white mb-2 leading-none">{tournament.name}</h1>
          <div className="flex justify-center md:justify-start space-x-2 text-xs md:text-sm text-gray-400 items-center">
            <span className="bg-fifa-dark px-2 py-1 rounded border border-gray-700 uppercase">{tournament.status === 'active' ? 'Devam Ediyor' : 'Tamamlandı'}</span>
            <span className="text-gray-500">|</span>
            <span className="text-fifa-accent font-bold text-lg">{tournament.currentWeek}. Hafta</span>
            <span className="text-gray-500">|</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded border ${tournament.selectionMode === 'manual' ? 'bg-blue-900/50 text-blue-300 border-blue-500/30' : 'bg-purple-900/50 text-purple-300 border-purple-500/30'}`}>
                {tournament.selectionMode === 'manual' ? 'Manuel Seçim' : 'Otomatik Kura'}
            </span>
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 justify-center md:justify-end">
          {/* HIDE DRAW BUTTON IF MANUAL MODE */}
          {!isCurrentWeekDrawDone && tournament.status === 'active' && activeTab === 'arena' && tournament.selectionMode !== 'manual' && (
             <button onClick={handleDraw} className="bg-fifa-purple hover:bg-purple-500 text-white font-bold px-4 py-2 md:px-6 md:py-3 rounded shadow-lg shadow-purple-500/30 animate-pulse text-sm md:text-base flex items-center">
                <span className="text-xl mr-2">🎰</span> Kura Çek
             </button>
          )}
          {isCurrentWeekComplete && isCurrentWeekDrawDone && tournament.status === 'active' && activeTab === 'arena' && (
             <button onClick={advanceWeek} className="bg-fifa-success hover:bg-green-500 text-fifa-dark font-bold px-4 py-2 md:px-6 md:py-3 rounded shadow-lg shadow-green-500/30 text-sm md:text-base">
               {tournament.currentWeek === 10 ? 'Sezonu Bitir' : 'Sonraki Hafta →'}
             </button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex space-x-1 border-b border-gray-700">
          <button onClick={() => setActiveTab('arena')} className={`px-4 py-3 font-bold text-sm transition-all border-b-2 ${activeTab === 'arena' ? 'border-fifa-accent text-white' : 'border-transparent text-gray-400 hover:text-gray-200'}`}>
              Arena (Maçlar & Puan Durumu)
          </button>
          <button onClick={() => setActiveTab('fixtures')} className={`px-4 py-3 font-bold text-sm transition-all border-b-2 ${activeTab === 'fixtures' ? 'border-purple-500 text-white' : 'border-transparent text-gray-400 hover:text-gray-200'}`}>
              Fikstür
          </button>
      </div>

      {/* --- TAB CONTENT --- */}
      
      {/* 1. ARENA TAB (Combined Matches and Standings) */}
      {activeTab === 'arena' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in slide-in-from-left duration-300">
            {/* LEFT: Matches (2 Cols) */}
            <div className="lg:col-span-2 space-y-4">
                 <div className="flex justify-between items-center mb-2">
                    <h3 className="font-display font-bold text-white text-lg">Haftanın Maçları</h3>
                 </div>
                 <div className="grid grid-cols-1 gap-4">
                    {currentWeekMatches.map(match => (
                        <MatchCard 
                            key={match.id}
                            match={match}
                            tournamentId={tournament.id}
                            homeUser={getUser(match.homePlayerId)}
                            awayUser={getUser(match.awayPlayerId)}
                            homeTeam={getTeam(match.homeTeamId)}
                            awayTeam={getTeam(match.awayTeamId)}
                            isDrawDone={isCurrentWeekDrawDone}
                            spinState={spinState}
                            isCurrentWeek={true}
                            tournamentStatus={tournament.status}
                            selectionMode={tournament.selectionMode}
                            allTeams={teams}
                        />
                    ))}
                    {currentWeekMatches.length === 0 && <div className="p-8 text-center text-gray-500">Bu hafta maç yok.</div>}
                 </div>
            </div>

            {/* RIGHT: Standings (1 Col - Sticky on Large screens) */}
            <div className="lg:col-span-1">
                <div className="sticky top-4">
                    <h3 className="font-display font-bold text-white text-lg mb-4">Canlı Puan Durumu</h3>
                    <div className="bg-fifa-card rounded-lg border border-gray-700 overflow-x-auto shadow-lg">
                        <table className="w-full text-xs min-w-[300px]">
                        <thead className="bg-fifa-dark text-gray-400 text-[10px] uppercase">
                            <tr>
                            <th className="p-2 text-left">#</th>
                            <th className="p-2 text-left">Oyuncu</th>
                            <th className="p-2 text-center">O</th>
                            <th className="p-2 text-center">G</th>
                            <th className="p-2 text-center">B</th>
                            <th className="p-2 text-center">M</th>
                            <th className="p-2 text-center text-blue-400">A</th>
                            <th className="p-2 text-center text-orange-400">Y</th>
                            <th className="p-2 text-center">Av</th>
                            <th className="p-2 text-center text-yellow-500">Ort. Güç</th>
                            <th className="p-2 text-center text-white bg-white/5">P</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-700">
                            {standings.map((row, idx) => {
                            const u = getUser(row.playerId);
                            return (
                                <tr key={row.playerId} className={`hover:bg-gray-700/30 transition ${idx === 0 ? 'bg-yellow-500/5' : ''}`}>
                                <td className="p-2 text-gray-500 font-mono font-bold">{idx + 1}</td>
                                <td className="p-2 flex items-center">
                                    <span className="font-bold truncate max-w-[80px]">{u?.username}</span>
                                </td>
                                <td className="p-2 text-center text-gray-300">{row.played}</td>
                                <td className="p-2 text-center text-green-400">{row.won}</td>
                                <td className="p-2 text-center text-gray-400">{row.drawn}</td>
                                <td className="p-2 text-center text-red-400">{row.lost}</td>
                                <td className="p-2 text-center font-bold text-blue-400/80">{row.gf}</td>
                                <td className="p-2 text-center font-bold text-orange-400/80">{row.ga}</td>
                                <td className="p-2 text-center font-mono">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                                <td className="p-2 text-center font-bold text-yellow-500/80">{row.avgRating}</td>
                                <td className="p-2 text-center font-bold text-fifa-accent text-base bg-white/5">{row.points}</td>
                                </tr>
                            );
                            })}
                        </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* 2. FIXTURES TAB */}
      {activeTab === 'fixtures' && (
          <div className="space-y-8 animate-in zoom-in-95 duration-300">
             {Array.from({length: 10}).map((_, i) => {
                 const weekNum = i + 1;
                 const weekMatches = tournament.matches.filter(m => m.week === weekNum);
                 if(weekMatches.length === 0) return null;
                 
                 const isCurrent = tournament.currentWeek === weekNum;
                 
                 return (
                     <div key={weekNum} className={`border rounded-xl overflow-hidden ${isCurrent ? 'border-fifa-accent bg-fifa-accent/5' : 'border-gray-700 bg-fifa-card/50'}`}>
                         <div className={`px-4 py-2 font-display font-bold text-lg flex justify-between items-center ${isCurrent ? 'bg-fifa-accent/20 text-white' : 'bg-gray-800 text-gray-400'}`}>
                             <span>{weekNum}. Hafta</span>
                             {isCurrent && <span className="text-xs bg-fifa-accent text-fifa-dark px-2 py-0.5 rounded uppercase font-bold">Oynanıyor</span>}
                         </div>
                         <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                            {weekMatches.map(m => (
                                <MatchCard 
                                    key={m.id}
                                    match={m}
                                    tournamentId={tournament.id}
                                    homeUser={getUser(m.homePlayerId)}
                                    awayUser={getUser(m.awayPlayerId)}
                                    homeTeam={getTeam(m.homeTeamId)}
                                    awayTeam={getTeam(m.awayTeamId)}
                                    isDrawDone={true} 
                                    spinState={{}}
                                    isCurrentWeek={isCurrent}
                                    readOnlyMode={tournament.status === 'completed'} // Only read-only if tournament is over
                                    tournamentStatus={tournament.status}
                                    selectionMode={tournament.selectionMode}
                                    allTeams={teams}
                                />
                            ))}
                         </div>
                     </div>
                 )
             })}
          </div>
      )}
    </div>
  );
};