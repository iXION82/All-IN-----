"use client";

import { Pot } from '../types/game';

interface PotDisplayProps {
  pots: Pot[];
  currentBet: number;
}

export function PotDisplay({ pots, currentBet }: PotDisplayProps) {
  const totalPot = pots.reduce((sum, pot) => sum + pot.amount, 0);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="bg-neutral-950/80 backdrop-blur border border-amber-500/30 rounded-xl px-6 py-3 shadow-[0_0_20px_rgba(245,158,11,0.1)] flex flex-col items-center">
        <span className="text-amber-500/70 text-xs font-bold uppercase tracking-widest mb-1">Total Pot</span>
        <span className="text-3xl font-mono font-bold text-amber-400">${totalPot}</span>
      </div>

      {pots.length > 1 && (
        <div className="flex gap-2 text-xs">
          {pots.map((pot, idx) => (
            <div key={idx} className="bg-neutral-800 px-2 py-1 rounded border border-neutral-700 text-neutral-400">
              {idx === 0 ? 'Main: ' : `Side ${idx}: `}
              <span className="font-mono text-neutral-300">${pot.amount}</span>
            </div>
          ))}
        </div>
      )}

      {currentBet > 0 && (
        <div className="mt-2 text-sm text-neutral-500 bg-neutral-900 px-3 py-1 rounded-full border border-neutral-800">
          Current Bet: <span className="font-mono text-neutral-300">${currentBet}</span>
        </div>
      )}
    </div>
  );
}
