import React, { useEffect, useState } from 'react';
import { teamService, eventBus } from '../services/mockBackend';
import { Team } from '../types';

interface Props {
  targetTeamId: number | undefined;
  isSpinning: boolean;
  onComplete: () => void;
}

const SpinWheel: React.FC<Props> = ({ targetTeamId, isSpinning, onComplete }) => {
  // Height of one item in pixels
  const ITEM_HEIGHT = 80; 
  const BUFFER_COUNT = 40; 
  
  const [teams, setTeams] = useState<Team[]>([]);
  const [strip, setStrip] = useState<Team[]>([]);
  const [translateY, setTranslateY] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showResultImmediately, setShowResultImmediately] = useState(false);

  useEffect(() => {
    setTeams(teamService.getTeamsSync());
    const handler = () => setTeams(teamService.getTeamsSync());
    eventBus.addEventListener('teams', handler);
    return () => eventBus.removeEventListener('teams', handler);
  }, []);

  // Sync Logic: If team is set but we are not spinning (another user triggered it), show immediately
  useEffect(() => {
    if (targetTeamId && !isSpinning) {
      setShowResultImmediately(true);
      setIsFinished(true);
    }
  }, [targetTeamId, isSpinning]);

  // Spin Start Logic
  useEffect(() => {
    if (isSpinning && !targetTeamId && teams.length > 0) {
       setIsFinished(false);
       setShowResultImmediately(false);
       setTranslateY(0);
       // Create random strip
       setStrip(Array.from({length: BUFFER_COUNT}).map(() => teams[Math.floor(Math.random() * teams.length)]));
       
       const interval = setInterval(() => {
           setTranslateY(prev => (prev - 4) % (BUFFER_COUNT * ITEM_HEIGHT));
       }, 16);
       return () => clearInterval(interval);
    }
  }, [isSpinning, targetTeamId, teams]);

  // Stop Logic
  useEffect(() => {
    if (isSpinning && targetTeamId && !isFinished && teams.length > 0) {
        const target = teams.find(t => t.id === targetTeamId);
        if (target) {
            // Rebuild strip
            const finalStrip = Array.from({length: BUFFER_COUNT}).map(() => teams[Math.floor(Math.random() * teams.length)]);
            finalStrip.push(target); 
            // Buffer below target
            if(teams.length > 3) {
                 finalStrip.push(teams[0]); 
                 finalStrip.push(teams[1]); 
                 finalStrip.push(teams[2]);
            }
            
            setStrip(finalStrip);
            
            // Calculate final position
            const targetIndex = BUFFER_COUNT; 
            const finalPos = (targetIndex * ITEM_HEIGHT) - (48 - 40); // Centering logic
            
            requestAnimationFrame(() => {
                setTimeout(() => {
                    setTranslateY(-finalPos);
                }, 50);
            });

            setTimeout(() => {
                setIsFinished(true);
                onComplete();
            }, 3500); 
        }
    }
  }, [isSpinning, targetTeamId, teams]);

  // --- RENDER: RESULT CARD (Flexbox Layout for Stability) ---
  if ((isFinished || showResultImmediately) && targetTeamId) {
      const team = teams.find(t => t.id === targetTeamId);
      if (!team) return <div className="text-red-500 text-[8px]">Hata</div>;
      
      const overall = Math.round((team.att + team.mid + team.def) / 3);

      return (
        <div className="w-full h-full bg-gradient-to-b from-gray-800 via-gray-900 to-black rounded-lg border border-gray-600 shadow-lg overflow-hidden flex flex-col animate-in zoom-in duration-300">
            {/* Top Right Overall Badge (Absolute overlay) */}
            <div className={`absolute top-1 right-1 z-20 text-[9px] font-bold px-1.5 py-0.5 rounded-sm shadow-sm ${overall >= 82 ? 'bg-yellow-500 text-yellow-900' : 'bg-gray-600 text-white'}`}>
                {overall}
            </div>

            {/* 1. Logo Section (Flexible Height) */}
            <div className="flex-1 flex items-center justify-center relative p-1">
                {/* Glow */}
                <div className="absolute inset-0 bg-fifa-accent/5 blur-xl rounded-full"></div>
                <img src={team.logo} alt="Team" className="relative z-10 w-10 h-10 object-contain filter drop-shadow-lg transform hover:scale-110 transition-transform duration-300" />
            </div>
            
            {/* 2. Team Name Section (Fixed Height) */}
            <div className="bg-gray-800/80 border-t border-gray-700 py-0.5 px-1 flex items-center justify-center">
                 <h3 className="text-[9px] font-bold font-display text-white text-center leading-none truncate w-full">
                    {team.name}
                 </h3>
            </div>

            {/* 3. Stats Section (Fixed Height) */}
            <div className="flex border-t border-gray-700 bg-black/40">
                <div className="flex-1 flex flex-col items-center justify-center py-0.5 border-r border-gray-700/50">
                    <span className="text-[5px] text-gray-500 uppercase">ATT</span>
                    <span className="text-[8px] font-bold text-green-400 leading-none">{team.att}</span>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center py-0.5 border-r border-gray-700/50">
                    <span className="text-[5px] text-gray-500 uppercase">MID</span>
                    <span className="text-[8px] font-bold text-blue-400 leading-none">{team.mid}</span>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center py-0.5">
                    <span className="text-[5px] text-gray-500 uppercase">DEF</span>
                    <span className="text-[8px] font-bold text-orange-400 leading-none">{team.def}</span>
                </div>
            </div>
        </div>
      );
  }

  // --- RENDER: EMPTY ---
  if (!isSpinning && !targetTeamId && !isFinished) {
      return (
          <div className="w-full h-24 bg-gray-900/50 rounded-lg border border-gray-700 border-dashed flex items-center justify-center group hover:bg-gray-800/50 transition-colors">
              <span className="text-gray-600 text-xs font-bold group-hover:text-gray-400">?</span>
          </div>
      );
  }

  // --- RENDER: ANIMATION ---
  return (
    <div className="relative w-full h-24 bg-gray-900 rounded-lg overflow-hidden border-2 border-fifa-accent shadow-[0_0_15px_rgba(56,189,248,0.2)]">
        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-red-500/80 z-20 shadow-[0_0_8px_rgba(239,68,68,1)]"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-gray-900 via-transparent to-gray-900 z-10 pointer-events-none"></div>

        <div 
            className="w-full flex flex-col items-center"
            style={{ 
                transform: `translateY(${translateY}px)`,
                transition: targetTeamId ? 'transform 3.5s cubic-bezier(0.15, 0.9, 0.3, 1)' : 'none'
            }}
        >
            {strip.map((t, i) => (
                <div key={i} style={{ height: ITEM_HEIGHT }} className="w-full flex items-center justify-center flex-shrink-0 border-b border-white/5 relative">
                    <img src={t.logo} className="w-10 h-10 object-contain opacity-70 grayscale-[20%]" />
                    <span className="absolute bottom-1 text-[8px] text-gray-500 font-mono opacity-50 truncate w-20 text-center">{t.name}</span>
                </div>
            ))}
        </div>
    </div>
  );
};

export default SpinWheel;