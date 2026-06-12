"use client";

import { Card as CardType } from '../types/game';
import { Card } from './Card';

interface CommunityCardsProps {
  cards: CardType[];
}

export function CommunityCards({ cards }: CommunityCardsProps) {
  // Always render 5 slots to keep layout stable
  const slots = Array.from({ length: 5 });

  return (
    <div className="bg-neutral-900/40 backdrop-blur-sm border border-neutral-800/50 rounded-2xl p-6 flex gap-4 shadow-2xl relative">
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-neutral-800 text-neutral-400 text-xs font-bold uppercase tracking-widest px-4 py-1 rounded-full border border-neutral-700">
        Community Cards
      </div>
      
      {slots.map((_, idx) => {
        const card = cards[idx];
        return (
          <div key={idx} className="relative">
            {/* Empty slot placeholder */}
            <div className="absolute inset-0 border-2 border-dashed border-neutral-700 rounded-xl bg-neutral-800/20"></div>
            
            {/* Card if present */}
            {card ? (
              <div className="animate-in fade-in zoom-in duration-500 hover:-translate-y-2 transition-transform cursor-pointer">
                <Card card={card} />
              </div>
            ) : (
              <div className="w-24 h-36"></div> // Spacer
            )}
          </div>
        );
      })}
    </div>
  );
}
