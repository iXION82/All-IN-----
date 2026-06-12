"use client";

import { Card as CardType } from '../types/game';

interface CardProps {
  card?: CardType;
  faceDown?: boolean;
  className?: string;
}

export function Card({ card, faceDown = false, className = '' }: CardProps) {
  const isRed = card?.suit === 'hearts' || card?.suit === 'diamonds';
  
  const getSuitSymbol = (suit?: string) => {
    switch (suit) {
      case 'hearts': return '♥';
      case 'diamonds': return '♦';
      case 'clubs': return '♣';
      case 'spades': return '♠';
      default: return '';
    }
  };

  return (
    <div 
      className={`relative w-24 h-36 rounded-xl shadow-xl preserve-3d transition-transform duration-500 ${className} ${!faceDown ? 'rotate-y-0' : 'rotate-y-180'}`}
      style={{ perspective: '1000px' }}
    >
      {/* Front of card */}
      <div 
        className={`absolute inset-0 backface-hidden bg-white rounded-xl border-2 border-neutral-200 flex flex-col p-2 ${faceDown ? 'opacity-0' : 'opacity-100'} transition-opacity duration-500`}
      >
        {card && (
          <>
            <div className={`text-lg font-bold leading-none ${isRed ? 'text-red-600' : 'text-neutral-900'}`}>
              {card.rank}
              <div className="text-xl -mt-1">{getSuitSymbol(card.suit)}</div>
            </div>
            
            <div className={`flex-grow flex items-center justify-center text-4xl opacity-50 ${isRed ? 'text-red-600' : 'text-neutral-900'}`}>
              {getSuitSymbol(card.suit)}
            </div>
            
            <div className={`text-lg font-bold leading-none rotate-180 ${isRed ? 'text-red-600' : 'text-neutral-900'}`}>
              {card.rank}
              <div className="text-xl -mt-1">{getSuitSymbol(card.suit)}</div>
            </div>
          </>
        )}
      </div>

      {/* Back of card */}
      <div 
        className={`absolute inset-0 backface-hidden bg-neutral-900 rounded-xl border-2 border-neutral-700 flex items-center justify-center ${faceDown ? 'opacity-100' : 'opacity-0'} transition-opacity duration-500`}
      >
        <div className="absolute inset-1 rounded-lg border border-neutral-700/50 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-neutral-800 to-neutral-900 flex items-center justify-center overflow-hidden">
          {/* Casino-style back pattern */}
          <div className="text-neutral-700/30 font-black text-4xl rotate-45 scale-150 tracking-tighter">
            ALL<br/>IN
          </div>
        </div>
      </div>
    </div>
  );
}
