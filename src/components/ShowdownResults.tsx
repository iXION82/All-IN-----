"use client";

import { ShowdownResult, Card as CardType } from '../types/game';
import { Card } from './Card';
import { useRouter } from 'next/navigation';

interface ShowdownResultsProps {
  results: ShowdownResult;
  onClose: () => void;
  onNextMatch: () => void;
}

export function ShowdownResults({ results, onClose, onNextMatch }: ShowdownResultsProps) {
  const router = useRouter();

  // Find overall winner (rank 1)
  const winner = results.rankings[0];

  return (
    <div className="fixed inset-0 z-[100] bg-neutral-950/90 backdrop-blur-lg flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-4xl w-full p-8 shadow-2xl relative animate-in fade-in zoom-in duration-500">
        
        {/* Glow behind winner */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-64 bg-amber-500/20 rounded-full blur-[100px] pointer-events-none"></div>

        <div className="text-center mb-8 relative z-10">
          <h2 className="text-4xl font-black text-amber-500 mb-2 drop-shadow-[0_0_15px_rgba(245,158,11,0.5)] uppercase tracking-widest">
            Showdown
          </h2>
          <p className="text-neutral-400">
            Winner: <span className="text-white font-bold text-xl">{winner.playerName}</span>
          </p>
        </div>

        {/* Pots Breakdown */}
        <div className="flex justify-center gap-4 mb-8 flex-wrap">
          {results.potAwards.map((award, idx) => (
            <div key={idx} className="bg-neutral-950 border border-emerald-900/50 rounded-xl p-4 text-center min-w-[150px]">
              <div className="text-emerald-500/70 text-xs font-bold uppercase tracking-widest mb-1">
                {idx === 0 ? 'Main Pot' : `Side Pot ${idx}`}
              </div>
              <div className="text-2xl font-mono font-bold text-emerald-400 mb-2">${award.potAmount}</div>
              <div className="text-sm text-neutral-300">Won by {award.winnerName}</div>
            </div>
          ))}
        </div>

        {/* Rankings Breakdown */}
        <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
          {results.rankings.map((playerScore, idx) => (
            <div 
              key={playerScore.playerId} 
              className={`bg-neutral-950 border ${idx === 0 ? 'border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : 'border-neutral-800'} rounded-2xl p-6 flex flex-col md:flex-row gap-6 items-center`}
            >
              <div className="flex flex-col items-center min-w-[100px]">
                <div className={`text-4xl font-black ${idx === 0 ? 'text-amber-500' : 'text-neutral-600'}`}>
                  #{playerScore.rank}
                </div>
                <div className="font-bold text-lg text-white mt-1">{playerScore.playerName}</div>
              </div>

              <div className="flex-1 flex gap-4 overflow-x-auto pb-2 items-center justify-center">
                {playerScore.hand.map((card, i) => (
                  <div key={i} className="scale-75 origin-center">
                    <Card card={card} />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2 min-w-[200px]">
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-400">Raw Score:</span>
                  <span className="font-mono text-white">{playerScore.rawScore}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-neutral-400">Reduction:</span>
                  <span className="font-mono text-emerald-400">-{playerScore.reduction}</span>
                </div>
                <div className="h-px bg-neutral-800 my-1"></div>
                <div className="flex justify-between font-bold">
                  <span className="text-neutral-300">Final:</span>
                  <span className={`font-mono ${idx === 0 ? 'text-amber-400 text-xl' : 'text-white'}`}>
                    {playerScore.finalScore}
                  </span>
                </div>
                <div className="text-xs text-neutral-500 text-right">
                  Distance: {playerScore.distanceFrom11} | Eff. Cards: {playerScore.effectiveCardCount}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center gap-4">
          <button 
            onClick={() => router.push('/')}
            className="px-8 py-3 bg-neutral-800 hover:bg-neutral-700 text-white font-bold rounded-xl transition-colors"
          >
            Leave Room
          </button>
          <button 
            onClick={onClose}
            className="px-8 py-3 bg-neutral-700 hover:bg-neutral-600 text-white font-bold rounded-xl transition-colors"
          >
            View Board
          </button>
          <button 
            onClick={onNextMatch}
            className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors shadow-[0_0_15px_rgba(5,150,105,0.3)]"
          >
            Next Match →
          </button>
        </div>
      </div>
    </div>
  );
}
