import React, { useEffect, useState } from 'react';
import { tournamentService, authService, teamService, eventBus } from '../services/mockBackend';
import { Match, Team, Tournament, User } from '../types';

export const History = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    setUser(authService.getCurrentUser());
    setTeams(teamService.getTeamsSync());
    loadHistory();

    const handler = () => {
        setTeams(teamService.getTeamsSync());
        loadHistory();
    };
    eventBus.addEventListener('teams', handler);
    eventBus.addEventListener('tournaments', handler);
    return () => {
        eventBus.removeEventListener('teams', handler);
        eventBus.removeEventListener('tournaments', handler);
    };
  }, []);

  const loadHistory = () => {
      const currentUser = authService.getCurrentUser();
      if(!currentUser) return;

      const allTournaments = tournamentService.getTournamentsSync();
      const myMatches: any[] = [];

      allTournaments.forEach(t => {
          t.matches.forEach(m => {
              if(m.isPlayed && (m.homePlayerId === currentUser.id || m.awayPlayerId === currentUser.id)) {
                  myMatches.push({
                      ...m,
                      tournamentName: t.name,
                      isHome: m.homePlayerId === currentUser.id
                  });
              }
          });
      });

      // Sort by latest
      setHistory(myMatches.reverse());
  };

  const getTeam = (id?: number) => teams.find(t => t.id === id);
  const getOpponentName = (match: any) => {
      const oppId = match.isHome ? match.awayPlayerId : match.homePlayerId;
      const users = authService.getAllUsers();
      return users.find(u => u.id === oppId)?.username || 'Rakip';
  };

  const getResultColor = (match: any) => {
      const myScore = match.isHome ? match.homeScore : match.awayScore;
      const oppScore = match.isHome ? match.awayScore : match.homeScore;
      if(myScore > oppScore) return 'bg-green-500/10 border-green-500/30';
      if(myScore < oppScore) return 'bg-red-500/10 border-red-500/30';
      return 'bg-gray-500/10 border-gray-500/30';
  };

  const getResultText = (match: any) => {
      const myScore = match.isHome ? match.homeScore : match.awayScore;
      const oppScore = match.isHome ? match.awayScore : match.homeScore;
      if(myScore > oppScore) return <span className="text-green-400 font-bold">G</span>;
      if(myScore < oppScore) return <span className="text-red-400 font-bold">M</span>;
      return <span className="text-gray-400 font-bold">B</span>;
  }

  if(!user) return <div>Yükleniyor...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
        <h2 className="text-3xl font-display font-bold text-white">Kariyer Geçmişi</h2>
        
        {history.length === 0 ? (
            <div className="p-10 text-center text-gray-500 border border-dashed border-gray-700 rounded-xl">
                Henüz oynanmış bir maçınız yok.
            </div>
        ) : (
            <div className="grid grid-cols-1 gap-4">
                {history.map((match, i) => {
                    const myTeam = getTeam(match.isHome ? match.homeTeamId : match.awayTeamId);
                    const oppTeam = getTeam(match.isHome ? match.awayTeamId : match.homeTeamId);
                    const myRating = myTeam ? Math.round((myTeam.att + myTeam.mid + myTeam.def) / 3) : 0;

                    return (
                        <div key={i} className={`p-4 rounded-lg border flex items-center justify-between transition hover:scale-[1.01] ${getResultColor(match)}`}>
                             
                             {/* Sol: Takımım */}
                             <div className="flex items-center space-x-4 w-1/3">
                                 {myTeam ? (
                                     <div className="relative">
                                        <img src={myTeam.logo} className="w-12 h-12 object-contain" />
                                        <div className="absolute -top-1 -right-1 bg-gray-800 text-[10px] px-1 rounded text-white border border-gray-600">{myRating}</div>
                                     </div>
                                 ) : <div className="w-12 h-12 bg-gray-800 rounded-full"></div>}
                                 <div>
                                     <div className="text-xs text-gray-400 uppercase font-bold">Takımım</div>
                                     <div className="font-bold">{myTeam?.name || '?'}</div>
                                 </div>
                             </div>

                             {/* Orta: Skor */}
                             <div className="flex flex-col items-center justify-center w-1/3">
                                 <div className="text-xs text-gray-500 mb-1">{match.tournamentName}</div>
                                 <div className="text-2xl font-display font-bold bg-gray-900 px-4 py-1 rounded border border-gray-700">
                                     {match.homeScore} - {match.awayScore}
                                 </div>
                                 <div className="mt-1 text-xs">{getResultText(match)}</div>
                             </div>

                             {/* Sağ: Rakip */}
                             <div className="flex items-center justify-end space-x-4 w-1/3 text-right">
                                 <div>
                                     <div className="text-xs text-gray-400 uppercase font-bold">Rakip</div>
                                     <div className="font-bold">{getOpponentName(match)}</div>
                                 </div>
                                 {oppTeam ? (
                                      <img src={oppTeam.logo} className="w-10 h-10 object-contain opacity-70" />
                                 ) : <div className="w-10 h-10 bg-gray-800 rounded-full"></div>}
                             </div>

                        </div>
                    );
                })}
            </div>
        )}
    </div>
  );
};