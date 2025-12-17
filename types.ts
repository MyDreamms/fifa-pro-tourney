export interface User {
  id: string;
  username: string;
  email: string;
  avatar: string;
  stats: {
    wins: number;
    draws: number;
    losses: number;
    tournamentsWon: number;
    goalsFor: number;
    goalsAgainst: number;
  };
}

export interface Team {
  id: number;
  name: string;
  league: string;
  logo: string;
  att: number;
  mid: number;
  def: number;
  // Computed property helper can be done in code, but we keep data structure clean
}

export interface Match {
  id: string;
  week: number;
  homePlayerId: string;
  awayPlayerId: string;
  homeTeamId?: number;
  awayTeamId?: number;
  homeScore?: number;
  awayScore?: number;
  isPlayed: boolean;
  platform: 'PS5' | 'PS4';
}

export interface Tournament {
  id: string;
  name: string;
  status: 'draft' | 'active' | 'completed';
  selectionMode: 'spin' | 'manual'; // NEW PROPERTY
  participantIds: string[]; // Must be 5 IDs
  currentWeek: number;
  matches: Match[];
  teamHistory: Record<string, number[]>; // map playerId -> [teamId, teamId...] used
  championId?: string;
  createdAt: string;
}

// For the spin animation state
export interface SpinState {
  isSpinning: boolean;
  targetTeamId?: number;
  playerId?: string;
}

export interface StandingsRow {
  playerId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  avgRating: number;
}