import { initializeApp } from "firebase/app";
import { 
  getFirestore, collection, getDocs, doc, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, getDoc, writeBatch
} from "firebase/firestore";
import { User, Tournament, Match, Team } from '../types';
import { TEAMS as INITIAL_TEAMS } from '../constants';

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyCoktJHW3Wi9BI07ZSNunR8mbmmcb5QlSw",
  authDomain: "fifaturnuva-a7541.firebaseapp.com",
  projectId: "fifaturnuva-a7541",
  storageBucket: "fifaturnuva-a7541.firebasestorage.app",
  messagingSenderId: "994820479436",
  appId: "1:994820479436:web:561a066623ac9644676569"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Local Helper for Session ---
const CURRENT_USER_KEY = 'fifa_current_user_id';

// --- Event Bus ---
export const eventBus = new EventTarget();
export const emitUpdate = (type: string) => {
  eventBus.dispatchEvent(new Event(type));
};

// --- Real-time Listeners ---
let unsubscribeTournaments: (() => void) | null = null;
let unsubscribeTeams: (() => void) | null = null;
let cachedTournaments: Tournament[] = [];
let cachedUsers: User[] = [];
let cachedTeams: Team[] = [];
let usersInitialized = false; // Flag to track if initial load is done

const setupListeners = () => {
  if (unsubscribeTournaments) return;

  // Users Listener
  const qUsers = query(collection(db, "users"));
  onSnapshot(qUsers, (snapshot) => {
    cachedUsers = snapshot.docs.map(doc => doc.data() as User);
    usersInitialized = true; // Mark as initialized
    emitUpdate('users');
  });

  // Tournaments Listener
  const qTournaments = query(collection(db, "tournaments"));
  unsubscribeTournaments = onSnapshot(qTournaments, (snapshot) => {
    cachedTournaments = snapshot.docs.map(doc => doc.data() as Tournament);
    emitUpdate('tournaments');
  });

  // Teams Listener
  const qTeams = query(collection(db, "teams"));
  unsubscribeTeams = onSnapshot(qTeams, async (snapshot) => {
      if (snapshot.empty) {
          // SEED TEAMS IF EMPTY
          console.log("Seeding teams...");
          const batch = writeBatch(db);
          INITIAL_TEAMS.forEach(team => {
              const ref = doc(db, "teams", team.id.toString());
              batch.set(ref, team);
          });
          await batch.commit();
      } else {
          cachedTeams = snapshot.docs.map(doc => doc.data() as Team).sort((a,b) => a.name.localeCompare(b.name));
          emitUpdate('teams');
      }
  });
};

setupListeners();

// --- Auth Services ---
export const authService = {
  login: async (email: string) => {
    const q = query(collection(db, "users"), where("email", "==", email));
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const user = querySnapshot.docs[0].data() as User;
      localStorage.setItem(CURRENT_USER_KEY, user.id);
      return user;
    }
    throw new Error('Kullanıcı bulunamadı. Lütfen kayıt olun.');
  },

  register: async (username: string, email: string) => {
    const q = query(collection(db, "users"), where("email", "==", email));
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) throw new Error('Bu e-posta adresi zaten kayıtlı.');

    const newUser: User = {
      id: 'user_' + Date.now() + Math.floor(Math.random() * 1000),
      username,
      email,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
      stats: { wins: 0, draws: 0, losses: 0, tournamentsWon: 0, goalsFor: 0, goalsAgainst: 0 }
    };

    await setDoc(doc(db, "users", newUser.id), newUser);
    localStorage.setItem(CURRENT_USER_KEY, newUser.id);
    return newUser;
  },

  getCurrentUser: () => {
    const id = localStorage.getItem(CURRENT_USER_KEY);
    if (!id) return null;
    return cachedUsers.find(u => u.id === id) || null;
  },

  // NEW: Wait for Firebase to load users before deciding if logged in
  restoreSession: async (): Promise<boolean> => {
      const id = localStorage.getItem(CURRENT_USER_KEY);
      if (!id) return false; // No stored session

      // Wait loop until users are loaded from Firebase
      return new Promise((resolve) => {
          const check = () => {
              if (usersInitialized) {
                  const user = cachedUsers.find(u => u.id === id);
                  resolve(!!user);
              } else {
                  setTimeout(check, 100);
              }
          };
          check();
      });
  },

  updateProfile: async (userId: string, data: Partial<User>) => {
      const ref = doc(db, "users", userId);
      await updateDoc(ref, data);
  },

  logout: () => {
    localStorage.removeItem(CURRENT_USER_KEY);
  },

  getAllUsers: () => cachedUsers
};

// --- Team Management Services ---
export const teamService = {
    getTeamsSync: () => cachedTeams,
    
    addTeam: async (team: Omit<Team, 'id'>) => {
        const newId = Date.now(); // Simple ID generation
        await setDoc(doc(db, "teams", newId.toString()), { ...team, id: newId });
    },

    updateTeam: async (teamId: number, data: Partial<Team>) => {
        await updateDoc(doc(db, "teams", teamId.toString()), data);
    },

    deleteTeam: async (teamId: number) => {
        await deleteDoc(doc(db, "teams", teamId.toString()));
    }
};

// --- Tournament Logic Services ---
export const tournamentService = {
  create: async (name: string, participantIds: string[], firstWeekByeId?: string, selectionMode: 'spin' | 'manual' = 'spin') => {
    if (participantIds.length !== 5) throw new Error('Tam olarak 5 oyuncu seçilmelidir.');
    
    let ids = [...participantIds];

    if (firstWeekByeId) {
        // If a specific bye player is selected, move them to the end (index 4)
        // Because the schedule generation logic for Week 1 (see below) uses indices 0,1,2,3 for matches.
        const byeIndex = ids.indexOf(firstWeekByeId);
        if (byeIndex !== -1) {
            ids.splice(byeIndex, 1);
            ids.push(firstWeekByeId);
        }
    } else {
        // If no bye player is selected, shuffle the array to ensure randomness
        ids = ids.sort(() => Math.random() - 0.5);
    }
    
    const matches: Match[] = [];

    // Hafta 1 (Uses 0, 1, 2, 3 -> 4 is Bye)
    matches.push({ id: `m_1_1`, week: 1, homePlayerId: ids[0], awayPlayerId: ids[1], isPlayed: false, platform: 'PS4' });
    matches.push({ id: `m_1_2`, week: 1, homePlayerId: ids[2], awayPlayerId: ids[3], isPlayed: false, platform: 'PS5' }); 
    
    // Hafta 2 (Uses 0, 2, 1, 4 -> 3 is Bye)
    matches.push({ id: `m_2_1`, week: 2, homePlayerId: ids[0], awayPlayerId: ids[2], isPlayed: false, platform: 'PS4' });
    matches.push({ id: `m_2_2`, week: 2, homePlayerId: ids[1], awayPlayerId: ids[4], isPlayed: false, platform: 'PS5' }); 
    
    // Hafta 3 (Uses 0, 3, 2, 4 -> 1 is Bye)
    matches.push({ id: `m_3_1`, week: 3, homePlayerId: ids[0], awayPlayerId: ids[3], isPlayed: false, platform: 'PS4' });
    matches.push({ id: `m_3_2`, week: 3, homePlayerId: ids[2], awayPlayerId: ids[4], isPlayed: false, platform: 'PS5' }); 
    
    // Hafta 4 (Uses 0, 4, 1, 3 -> 2 is Bye)
    matches.push({ id: `m_4_1`, week: 4, homePlayerId: ids[0], awayPlayerId: ids[4], isPlayed: false, platform: 'PS4' });
    matches.push({ id: `m_4_2`, week: 4, homePlayerId: ids[1], awayPlayerId: ids[3], isPlayed: false, platform: 'PS5' }); 
    
    // Hafta 5 (Uses 1, 2, 3, 4 -> 0 is Bye)
    matches.push({ id: `m_5_1`, week: 5, homePlayerId: ids[1], awayPlayerId: ids[2], isPlayed: false, platform: 'PS4' });
    matches.push({ id: `m_5_2`, week: 5, homePlayerId: ids[3], awayPlayerId: ids[4], isPlayed: false, platform: 'PS5' }); 

    // Hafta 6-10 (Rövanş ve Platform Değişimi)
    const firstHalf = [...matches];
    firstHalf.forEach(m => {
      matches.push({
        id: m.id.replace('m_', 'm_r_'),
        week: m.week + 5,
        homePlayerId: m.awayPlayerId,
        awayPlayerId: m.homePlayerId,
        isPlayed: false,
        platform: m.platform === 'PS4' ? 'PS5' : 'PS4' 
      });
    });

    const newTournament: Tournament = {
      id: 'tourney_' + Date.now(),
      name,
      status: 'active',
      selectionMode,
      participantIds: ids, // Store the shuffled/ordered IDs
      currentWeek: 1,
      matches,
      teamHistory: ids.reduce((acc, pid) => ({...acc, [pid]: []}), {}),
      createdAt: new Date().toISOString()
    };

    await setDoc(doc(db, "tournaments", newTournament.id), newTournament);
    return newTournament;
  },

  getTournamentsSync: () => {
    return cachedTournaments;
  },

  // Manual Team Selection
  updateMatchTeam: async (tournamentId: string, matchId: string, side: 'home' | 'away', teamId: number) => {
    const tRef = doc(db, "tournaments", tournamentId);
    const tSnap = await getDoc(tRef);
    if (!tSnap.exists()) return;

    const t = tSnap.data() as Tournament;
    const matches = [...t.matches];
    const matchIndex = matches.findIndex(m => m.id === matchId);
    if (matchIndex === -1) return;

    const match = matches[matchIndex];
    const playerId = side === 'home' ? match.homePlayerId : match.awayPlayerId;
    const oldTeamId = side === 'home' ? match.homeTeamId : match.awayTeamId;

    // Update Match
    if (side === 'home') match.homeTeamId = teamId;
    else match.awayTeamId = teamId;

    // Update History
    const teamHistory = { ...t.teamHistory };
    if (!teamHistory[playerId]) teamHistory[playerId] = [];
    
    // Remove old team if exists (in case user changed mind)
    if (oldTeamId) {
        teamHistory[playerId] = teamHistory[playerId].filter(id => id !== oldTeamId);
    }
    // Add new team
    teamHistory[playerId].push(teamId);

    await updateDoc(tRef, { matches, teamHistory });
  },

  performDraw: async (tournamentId: string, week: number) => {
    const tRef = doc(db, "tournaments", tournamentId);
    const tSnap = await getDoc(tRef);
    if (!tSnap.exists()) return;
    
    const t = tSnap.data() as Tournament;
    const weeklyMatches = t.matches.filter(m => m.week === week);
    
    const teamHistory = { ...t.teamHistory };
    const matches = [...t.matches];
    let updated = false;

    // Use Dynamic Cached Teams
    const teamsPool = cachedTeams;

    const isTeamUsedGlobal = (teamId: number, currentRoundTeams: number[]) => {
      for (const pid of t.participantIds) {
        if (teamHistory[pid]?.includes(teamId)) return true;
      }
      if (currentRoundTeams.includes(teamId)) return true;
      return false;
    };

    const currentRoundSelectedTeams: number[] = [];

    weeklyMatches.forEach(match => {
      if (match.homeTeamId && match.awayTeamId) return;

      updated = true;

      // Ev Sahibi Kura
      const availableHome = teamsPool.filter(tm => !isTeamUsedGlobal(tm.id, currentRoundSelectedTeams));
      if (availableHome.length === 0) return;
      
      const homeTeam = availableHome[Math.floor(Math.random() * availableHome.length)];
      currentRoundSelectedTeams.push(homeTeam.id);

      // Deplasman Kura - ARTIK RASTGELE (NO RATING RESTRICTION)
      // Sadece kullanılmamış olması yeterli
      const availableAway = teamsPool.filter(tm => !isTeamUsedGlobal(tm.id, currentRoundSelectedTeams));
      
      if (availableAway.length === 0) return; // Should not happen given enough teams

      const awayTeam = availableAway[Math.floor(Math.random() * availableAway.length)];
      currentRoundSelectedTeams.push(awayTeam.id);

      const matchIndex = matches.findIndex(m => m.id === match.id);
      if (matchIndex >= 0) {
          matches[matchIndex].homeTeamId = homeTeam.id;
          matches[matchIndex].awayTeamId = awayTeam.id;
      }

      if (!teamHistory[match.homePlayerId]) teamHistory[match.homePlayerId] = [];
      if (!teamHistory[match.awayPlayerId]) teamHistory[match.awayPlayerId] = [];
      teamHistory[match.homePlayerId].push(homeTeam.id);
      teamHistory[match.awayPlayerId].push(awayTeam.id);
    });

    if (updated) {
      await updateDoc(tRef, { matches: matches, teamHistory: teamHistory });
    }
  },

  updateMatch: async (tournamentId: string, matchId: string, homeScore: number, awayScore: number) => {
    const tRef = doc(db, "tournaments", tournamentId);
    const tSnap = await getDoc(tRef);
    if (!tSnap.exists()) return;
    
    const t = tSnap.data() as Tournament;
    const matches = [...t.matches];
    const matchIndex = matches.findIndex(m => m.id === matchId);
    
    if (matchIndex >= 0) {
      matches[matchIndex].homeScore = homeScore;
      matches[matchIndex].awayScore = awayScore;
      matches[matchIndex].isPlayed = true;
      
      await updateDoc(tRef, { matches });
    }
  },

  advanceWeek: async (tournamentId: string) => {
      const tRef = doc(db, "tournaments", tournamentId);
      const tSnap = await getDoc(tRef);
      if (!tSnap.exists()) return;
      const t = tSnap.data() as Tournament;
      
      if (t.currentWeek < 10) {
          await updateDoc(tRef, { currentWeek: t.currentWeek + 1 });
      }
  },

  finishTournament: async (tournamentId: string) => {
    const tRef = doc(db, "tournaments", tournamentId);
    const tSnap = await getDoc(tRef);
    if (!tSnap.exists()) return;
    const t = tSnap.data() as Tournament;
    
    // Şampiyon Belirleme
    const scores: Record<string, number> = {};
    t.participantIds.forEach(pid => scores[pid] = 0);
    
    t.matches.forEach(m => {
        if(m.isPlayed && m.homeScore !== undefined && m.awayScore !== undefined) {
             if(m.homeScore > m.awayScore) scores[m.homePlayerId] += 3;
             else if(m.awayScore > m.homeScore) scores[m.awayPlayerId] += 3;
             else { scores[m.homePlayerId] += 1; scores[m.awayPlayerId] += 1; }
        }
    });

    const sortedIds = Object.keys(scores).sort((a,b) => scores[b] - scores[a]);
    const championId = sortedIds[0];
    
    await updateDoc(tRef, { 
        status: 'completed',
        championId: championId
    });

    // İstatistik Güncelleme
    const users = cachedUsers;
    for (const pid of t.participantIds) {
        const userRef = doc(db, "users", pid);
        const userSnap = await getDoc(userRef);
        if(!userSnap.exists()) continue;
        
        const uData = userSnap.data() as User;
        const newStats = { ...uData.stats };

        t.matches.forEach(m => {
            if(!m.isPlayed || m.homeScore === undefined || m.awayScore === undefined) return;
            
            const isHome = m.homePlayerId === pid;
            const isAway = m.awayPlayerId === pid;
            
            if (!isHome && !isAway) return;

            const myScore = isHome ? m.homeScore : m.awayScore;
            const oppScore = isHome ? m.awayScore : m.homeScore;

            newStats.goalsFor += myScore;
            newStats.goalsAgainst += oppScore;

            if (myScore > oppScore) newStats.wins++;
            else if (myScore === oppScore) newStats.draws++;
            else newStats.losses++;
        });

        if (pid === championId) {
            newStats.tournamentsWon++;
        }

        await updateDoc(userRef, { stats: newStats });
    }
  },

  deleteTournament: async (tournamentId: string) => {
    await deleteDoc(doc(db, "tournaments", tournamentId));
  }
};