"use client";

import { useState } from 'react';
import { ChipStack as ChipStackType, AvailableAction, CHIP_VALUES } from '../types/game';

interface BettingControlsProps {
  myChips: ChipStackType | null;
  actions: AvailableAction[];
  onBet: (amount: number, chips: Partial<ChipStackType>) => void;
  onFold: () => void;
  onForceShowdown: (chips: Partial<ChipStackType>) => void;
  onDrawCard: () => void;
  onSkipDraw: () => void;
}

const CHIP_COLORS = {
  green: { bg: '#059669', border: '#34d399', text: '#d1fae5' },
  blue: { bg: '#2563eb', border: '#60a5fa', text: '#dbeafe' },
  red: { bg: '#e11d48', border: '#fb7185', text: '#ffe4e6' },
  black: { bg: '#171717', border: '#525252', text: '#d4d4d4' },
} as const;

export function BettingControls({ 
  myChips, 
  actions, 
  onBet, 
  onFold, 
  onForceShowdown, 
  onDrawCard, 
  onSkipDraw 
}: BettingControlsProps) {
  const [selectedChips, setSelectedChips] = useState<Partial<ChipStackType>>({ green: 0, blue: 0, red: 0, black: 0 });
  
  if (!myChips || actions.length === 0) return null;

  const currentSelectionValue = 
    (selectedChips.green || 0) * CHIP_VALUES.green +
    (selectedChips.blue || 0) * CHIP_VALUES.blue +
    (selectedChips.red || 0) * CHIP_VALUES.red +
    (selectedChips.black || 0) * CHIP_VALUES.black;

  const handleAddChip = (color: keyof ChipStackType) => {
    if (myChips[color] > (selectedChips[color] || 0)) {
      setSelectedChips(prev => ({ ...prev, [color]: (prev[color] || 0) + 1 }));
    }
  };

  const handleRemoveChip = (color: keyof ChipStackType) => {
    if ((selectedChips[color] || 0) > 0) {
      setSelectedChips(prev => ({ ...prev, [color]: (prev[color] || 0) - 1 }));
    }
  };

  const resetSelection = () => {
    setSelectedChips({ green: 0, blue: 0, red: 0, black: 0 });
  };

  // Find specific actions available
  const betAction = actions.find(a => a.type === 'bet') as Extract<AvailableAction, { type: 'bet' }> | undefined;
  const foldAction = actions.find(a => a.type === 'fold');
  const forceShowdownAction = actions.find(a => a.type === 'force_showdown') as Extract<AvailableAction, { type: 'force_showdown' }> | undefined;
  const drawAction = actions.find(a => a.type === 'draw_card');
  const skipDrawAction = actions.find(a => a.type === 'skip_draw');

  const isValidBet = betAction && currentSelectionValue >= betAction.minAmount && currentSelectionValue <= betAction.maxAmount;
  const isAllIn = currentSelectionValue === (myChips.green*10 + myChips.blue*25 + myChips.red*50 + myChips.black*100);
  const canSubmitBet = currentSelectionValue > 0 && (isValidBet || isAllIn);
  
  const isValidForceShowdown = forceShowdownAction && currentSelectionValue === forceShowdownAction.exactAmount;

  const handleBet = () => {
    onBet(currentSelectionValue, selectedChips);
    resetSelection();
  };

  const handleForceShowdown = () => {
    onForceShowdown(selectedChips);
    resetSelection();
  };

  return (
    <div className="bg-neutral-900 border-t border-neutral-800 p-4 sticky bottom-0 left-0 right-0 z-50">
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-6 items-center justify-between">
        
        {/* Draw Phase Controls */}
        {(drawAction || skipDrawAction) ? (
          <div className="flex flex-col gap-3 w-full">
            <div className="text-center text-sm text-neutral-400">
              Build your hand before betting begins
            </div>
            <div className="flex gap-4 w-full">
              {drawAction && (
                <button 
                  onClick={onDrawCard}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-4 rounded-xl font-bold text-lg transition-colors shadow-[0_0_15px_rgba(5,150,105,0.3)]"
                >
                  Draw Card
                </button>
              )}
              {skipDrawAction && (
                <button 
                  onClick={onSkipDraw}
                  className="flex-1 bg-amber-600 hover:bg-amber-500 text-white py-4 rounded-xl font-bold text-lg transition-colors"
                >
                  {drawAction ? 'Done Drawing' : 'Done (Max Cards)'}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Betting Phase Controls */
          <>
            {/* Chip Selector */}
            <div className="flex gap-4 p-4 bg-neutral-950 rounded-2xl border border-neutral-800/50">
              {(['green', 'blue', 'red', 'black'] as const).map(color => (
                <div key={color} className="flex flex-col items-center gap-2">
                  <button 
                    onClick={() => handleAddChip(color)}
                    disabled={myChips[color] === (selectedChips[color] || 0)}
                    className="w-12 h-12 rounded-full shadow-lg border-2 flex items-center justify-center font-bold transition-transform active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: CHIP_COLORS[color].bg,
                      borderColor: CHIP_COLORS[color].border,
                      color: CHIP_COLORS[color].text,
                    }}
                  >
                    {CHIP_VALUES[color]}
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-neutral-500">{myChips[color] - (selectedChips[color]||0)} left</span>
                  </div>
                  {(selectedChips[color] || 0) > 0 && (
                    <button 
                      onClick={() => handleRemoveChip(color)}
                      className="text-[10px] bg-neutral-800 text-neutral-400 px-2 py-1 rounded hover:bg-neutral-700"
                    >
                      Undo
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex flex-col flex-1 w-full gap-2">
              <div className="flex justify-between items-center bg-neutral-950 px-4 py-2 rounded-lg border border-neutral-800">
                <span className="text-neutral-400 text-sm">Selected Amount:</span>
                <span className="text-2xl font-mono text-emerald-400 font-bold">${currentSelectionValue}</span>
              </div>
              
              <div className="flex gap-2">
                {foldAction && (
                  <button 
                    onClick={onFold}
                    className="bg-neutral-800 hover:bg-neutral-700 text-neutral-300 px-6 py-3 rounded-lg font-bold transition-colors"
                  >
                    Fold
                  </button>
                )}
                
                <button 
                  onClick={handleBet}
                  disabled={!canSubmitBet}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {currentSelectionValue === 0 
                    ? `Call (${betAction?.minAmount || 0})` 
                    : betAction?.minAmount === 0 ? 'Bet' : 'Raise'}
                </button>

                {forceShowdownAction && (
                  <button 
                    onClick={handleForceShowdown}
                    disabled={!isValidForceShowdown}
                    className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-3 rounded-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
                    title={`Requires exactly $${forceShowdownAction.exactAmount}`}
                  >
                    Force Showdown
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
