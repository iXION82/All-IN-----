"use client";

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { getSocket } from '../lib/socket';
import { PublicPlayer, Card, ChipStack, Pot, AvailableAction, ShowdownResult, GamePhase } from '../types/game';

interface GameUIState {
  isConnected: boolean;
  gameId: string | null;
  phase: GamePhase;
  players: PublicPlayer[];
  communityCards: Card[];
  pots: Pot[];
  currentRound: number;
  currentBet: number;
  currentTurnId: string | null;
  myHand: Card[];
  myChips: ChipStack | null;
  availableActions: AvailableAction[];
  error: string | null;
  showdownResults: ShowdownResult | null;
  tieBreakNeeded: boolean;
}

const initialState: GameUIState = {
  isConnected: false,
  gameId: null,
  phase: 'lobby',
  players: [],
  communityCards: [],
  pots: [],
  currentRound: 0,
  currentBet: 0,
  currentTurnId: null,
  myHand: [],
  myChips: null,
  availableActions: [],
  error: null,
  showdownResults: null,
  tieBreakNeeded: false,
};

interface GameActions {
  createGame: (playerName: string) => void;
  joinGame: (gameId: string, playerName: string) => void;
  startGame: () => void;
  placeBet: (amount: number, chips: Partial<ChipStack>) => void;
  fold: () => void;
  forceShowdown: (chips: Partial<ChipStack>) => void;
  drawCard: () => void;
  skipDraw: () => void;
}

interface GameContextValue {
  state: GameUIState;
  actions: GameActions;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameUIState>(initialState);

  useEffect(() => {
    const socket = getSocket();

    if (socket.connected) {
      setState(s => ({ ...s, isConnected: true }));
    }

    const onConnect = () => setState(s => ({ ...s, isConnected: true }));
    const onDisconnect = () => setState(s => ({ ...s, isConnected: false }));

    const onGameCreated = ({ gameId }: { gameId: string }) => {
      setState(s => ({ ...s, gameId, phase: 'lobby', error: null }));
    };

    const onGameStateSync = (data: Partial<GameUIState>) => {
      setState(s => ({ ...s, ...data }));
    };

    const onPrivateStateSync = (data: Partial<GameUIState>) => {
      setState(s => ({ ...s, ...data }));
    };

    const onGameError = ({ message }: { message: string }) => {
      setState(s => ({ ...s, error: message }));
      setTimeout(() => setState(s => ({ ...s, error: null })), 5000);
    };

    const onShowdownResults = (results: ShowdownResult) => {
      setState(s => ({ ...s, phase: 'finished', showdownResults: results }));
    };
    
    const onTieBreakNeeded = () => {
      setState(s => ({ ...s, tieBreakNeeded: true, phase: 'tie_break' }));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('game_created', onGameCreated);
    socket.on('game_state_sync', onGameStateSync);
    socket.on('private_state_sync', onPrivateStateSync);
    socket.on('game_error', onGameError);
    socket.on('showdown_results', onShowdownResults);
    socket.on('tie_break_needed', onTieBreakNeeded);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('game_created', onGameCreated);
      socket.off('game_state_sync', onGameStateSync);
      socket.off('private_state_sync', onPrivateStateSync);
      socket.off('game_error', onGameError);
      socket.off('showdown_results', onShowdownResults);
      socket.off('tie_break_needed', onTieBreakNeeded);
    };
  }, []);

  // Actions
  const createGame = useCallback((playerName: string) => {
    getSocket().emit('create_game', { playerName });
  }, []);

  const joinGame = useCallback((gameId: string, playerName: string) => {
    setState(s => ({ ...s, gameId: gameId.toUpperCase() }));
    getSocket().emit('join_game', { gameId, playerName });
  }, []);

  const startGame = useCallback(() => {
    if (state.gameId) getSocket().emit('start_game', { gameId: state.gameId });
  }, [state.gameId]);

  const placeBet = useCallback((amount: number, chips: Partial<ChipStack>) => {
    if (state.gameId) getSocket().emit('place_bet', { gameId: state.gameId, amount, chips });
  }, [state.gameId]);

  const fold = useCallback(() => {
    if (state.gameId) getSocket().emit('fold', { gameId: state.gameId });
  }, [state.gameId]);

  const forceShowdown = useCallback((chips: Partial<ChipStack>) => {
    if (state.gameId) getSocket().emit('force_showdown', { gameId: state.gameId, chips });
  }, [state.gameId]);

  const drawCard = useCallback(() => {
    if (state.gameId) getSocket().emit('draw_card', { gameId: state.gameId });
  }, [state.gameId]);

  const skipDraw = useCallback(() => {
    if (state.gameId) getSocket().emit('skip_draw', { gameId: state.gameId });
  }, [state.gameId]);

  const value: GameContextValue = {
    state,
    actions: {
      createGame,
      joinGame,
      startGame,
      placeBet,
      fold,
      forceShowdown,
      drawCard,
      skipDraw,
    }
  };

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}
