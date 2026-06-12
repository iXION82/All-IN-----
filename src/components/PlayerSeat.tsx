"use client";

import { PublicPlayer, Card as CardType } from '../types/game';
import { Card } from './Card';

interface PlayerSeatProps {
  player: PublicPlayer;
  isMe: boolean;
  isCurrentTurn: boolean;
  myHand?: CardType[];
  position: 'bottom' | 'top' | 'left' | 'right' | 'top-left' | 'top-right';
}

export function PlayerSeat({ player, isMe, isCurrentTurn, myHand, position }: PlayerSeatProps) {
  // Determine layout based on table position
  const isVertical = position === 'left' || position === 'right';
  const isTop = position.startsWith('top');
  
  return (
    <div className={`relative flex ${isVertical ? 'flex-col' : 'flex-col'} items-center gap-4 transition-all duration-300 ${isCurrentTurn ? 'scale-105' : 'scale-100 opacity-80'}`}>
      
      {/* Turn Indicator Glow */}
      {isCurrentTurn && (
        <div className="absolute inset-0 -m-8 bg-[radial-gradient(circle,_var(--tw-gradient-stops))] from-amber-500/20 to-transparent rounded-full blur-xl -z-10 animate-pulse"></div>
      )}

      {/* Cards Area */}
      <div className={`flex -space-x-12 ${isTop ? 'order-last mt-4' : 'mb-4'}`}>
        {isMe && myHand ? (
          myHand.map((card, idx) => (
            <div key={`${card.rank}-${card.suit}-${idx}`} className="hover:-translate-y-4 transition-transform duration-200">
              <Card card={card} dealDelay={idx * 120} />
            </div>
          ))
        ) : (
          Array.from({ length: player.cardCount }).map((_, idx) => (
            <Card key={idx} faceDown dealDelay={idx * 100} className="scale-75 origin-bottom" />
          ))
        )}
      </div>

      {/* Info Plate */}
      <div className={`relative bg-neutral-900/80 backdrop-blur-md border ${isCurrentTurn ? 'border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]' : 'border-neutral-800'} rounded-xl p-3 min-w-[140px] text-center`}>
        
        {/* Status Badges */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1 whitespace-nowrap">
          {player.folded && <span className="bg-neutral-800 text-neutral-400 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border border-neutral-700">Folded</span>}
          {player.allIn && <span className="bg-rose-900 text-rose-200 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border border-rose-700">All-In</span>}
        </div>

        <div className="font-bold text-neutral-200 truncate">{player.name} {isMe && '(You)'}</div>
        
        <div className="mt-1 font-mono text-emerald-400 bg-emerald-950/30 rounded py-1 border border-emerald-900/30 flex items-center justify-center gap-1">
          <span className="text-emerald-600">$</span>
          {player.chipTotal}
        </div>

        {/* Current Round Bet */}
        {player.roundBet > 0 && (
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-neutral-800/90 border border-amber-900/50 text-amber-400 font-mono text-sm px-3 py-1 rounded-full shadow-lg whitespace-nowrap">
            Bet: {player.roundBet}
          </div>
        )}
      </div>

    </div>
  );
}
