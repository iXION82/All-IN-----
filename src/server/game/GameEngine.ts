import {
  GameState as IGameState,
  GamePhase,
  Player,
  Card,
  ChipStack,
  INITIAL_CHIP_STACK,
  MAX_HAND_SIZE,
  AvailableAction
} from '../../types/game';
import { Deck } from './Deck';
import { ChipManager } from './ChipManager';

const MAX_ROUNDS = 6;
import { Scoring } from './Scoring';
import { PotManager } from './PotManager';

export class GameEngine {
  private state: IGameState;
  
  // Callback to emit events back to the socket layer
  private emitEvent: (event: string, payload: any) => void;

  // Track which players have finished drawing (clicked 'Done')
  private drawDone: Set<string> = new Set();

  constructor(gameId: string, emitEvent: (event: string, payload: any) => void) {
    this.emitEvent = emitEvent;
    this.state = {
      gameId,
      phase: 'lobby',
      hostId: '',
      players: [],
      deck: [],
      communityCards: [],
      pots: [],
      currentRound: 0,
      currentBetAmount: 0,
      currentTurnIndex: -1,
      turnOrder: [],
      forceShowdown: false,
      maxHandSize: MAX_HAND_SIZE,
      actionHistory: [],
    };
  }

  public getState(): IGameState {
    return this.state;
  }

  // --- LOBBY PHASE ---

  public joinGame(playerId: string, playerName: string) {
    if (this.state.phase !== 'lobby') {
      throw new Error('Game is already in progress');
    }
    if (this.state.players.find(p => p.id === playerId)) {
      throw new Error('Player already in game');
    }

    const newPlayer: Player = {
      id: playerId,
      name: playerName,
      hand: [],
      chips: { ...INITIAL_CHIP_STACK },
      totalBet: 0,
      roundBet: 0,
      folded: false,
      allIn: false,
      connected: true,
    };

    if (this.state.players.length === 0) {
      this.state.hostId = playerId;
    }

    this.state.players.push(newPlayer);
    return newPlayer;
  }

  public removePlayer(playerId: string) {
    if (this.state.phase === 'lobby') {
      this.state.players = this.state.players.filter(p => p.id !== playerId);
      if (this.state.hostId === playerId && this.state.players.length > 0) {
        this.state.hostId = this.state.players[0].id;
      }
    } else {
      // In-game disconnect
      const p = this.getPlayer(playerId);
      p.connected = false;
      // If it's their turn, auto-fold
      if (this.getCurrentTurnPlayer()?.id === playerId) {
        this.fold(playerId);
      }
    }
  }

  // --- GAME FLOW ---

  public startGame(hostId: string) {
    if (this.state.phase !== 'lobby') throw new Error('Game already started');
    if (this.state.hostId !== hostId) throw new Error('Only host can start the game');
    if (this.state.players.length < 2) throw new Error('Need at least 2 players');

    this.state.phase = 'dealing';
    this.state.deck = Deck.shuffle(Deck.create());
    
    // Determine initial turn order
    this.state.turnOrder = this.state.players.map(p => p.id);
    
    // Deal 1 private card to everyone
    for (const player of this.state.players) {
      const { drawn, remaining } = Deck.draw(this.state.deck, 1);
      player.hand = drawn;
      this.state.deck = remaining;
    }

    // Go to drawing phase first — players build their hand before any betting
    this.startDrawingPhase();
  }

  private startDrawingPhase() {
    this.state.phase = 'drawing';
    this.drawDone = new Set();

    // Auto-mark players who already have max cards
    for (const p of this.state.players) {
      if (p.hand.length >= this.state.maxHandSize) {
        this.drawDone.add(p.id);
      }
    }

    this.emitEvent('draw_phase', { round: 0 });
    this.checkDrawPhaseComplete();
  }

  private startBettingRound(round: number) {
    this.state.phase = 'betting';
    this.state.currentRound = round;
    this.state.currentBetAmount = 0; // The target amount everyone must match
    this.state.currentTurnIndex = 0;

    // Reset round bets
    for (const p of this.state.players) {
      p.roundBet = 0;
    }

    // Skip folded or all-in players for the first turn
    this.advanceTurnUntilValid();
    
    // If no one is valid to bet (everyone all-in or folded except 1), skip to end of round
    if (this.state.currentTurnIndex >= this.state.turnOrder.length) {
      this.endBettingRound();
    }
  }

  // --- ACTIONS ---

  public placeBet(playerId: string, targetTotalAmount: number, chipsUsed: Partial<ChipStack>) {
    this.validateTurn(playerId);
    const p = this.getPlayer(playerId);

    const betAmount = ChipManager.calculateBetAmount(chipsUsed);
    const newTotalRoundBet = p.roundBet + betAmount;

    // Validation
    if (newTotalRoundBet < this.state.currentBetAmount) {
      // Must match current bet unless going all-in
      const totalChipsValue = p.chips.green*10 + p.chips.blue*25 + p.chips.red*50 + p.chips.black*100;
      if (betAmount !== totalChipsValue) { // If not betting entire remaining stack
        throw new Error('Bet amount must match or exceed current active bet, unless going All-In');
      } else {
        p.allIn = true;
      }
    }

    // Round 1 rule: no folding, must bet something
    if (this.state.currentRound === 1 && betAmount === 0) {
      throw new Error('Must bet > 0 in Round 1');
    }

    // Process chips
    p.chips = ChipManager.deductChips(p.chips, chipsUsed);
    p.roundBet += betAmount;
    p.totalBet += betAmount;

    // Update game bet tracking
    if (p.roundBet > this.state.currentBetAmount) {
      this.state.currentBetAmount = p.roundBet;
    }

    // Record action
    this.recordAction('bet', playerId, betAmount);

    this.advanceTurn();
  }

  public fold(playerId: string) {
    if (this.state.currentRound === 1) {
      throw new Error('Folding is not allowed in Round 1');
    }
    
    const p = this.getPlayer(playerId);
    p.folded = true;
    this.recordAction('fold', playerId);

    // Check if only 1 player remains — they win immediately
    const activePlayers = this.state.players.filter(pl => !pl.folded);
    if (activePlayers.length === 1) {
      this.goToShowdown();
      return;
    }

    // If it was their turn, advance
    if (this.getCurrentTurnPlayer()?.id === playerId) {
      this.advanceTurn();
    }
  }

  public forceShowdown(playerId: string, chipsUsed: Partial<ChipStack>) {
    if (this.state.currentRound < 3) {
      throw new Error('Force Showdown only available from Round 3 onwards');
    }
    this.validateTurn(playerId);
    
    const p = this.getPlayer(playerId);
    const betAmount = ChipManager.calculateBetAmount(chipsUsed);
    const targetAmount = this.state.currentBetAmount * 2;

    if (this.state.currentBetAmount === 0) {
       throw new Error('Cannot force showdown when current bet is 0');
    }

    if (p.roundBet + betAmount !== targetAmount) {
      throw new Error(`Force Showdown requires exactly double the active bet (${targetAmount})`);
    }

    // Process
    p.chips = ChipManager.deductChips(p.chips, chipsUsed);
    p.roundBet += betAmount;
    p.totalBet += betAmount;
    
    this.state.currentBetAmount = p.roundBet;
    this.state.forceShowdown = true;

    this.recordAction('force_showdown', playerId, betAmount);

    // End betting immediately and go to showdown
    this.goToShowdown();
  }

  // --- DRAWING PHASE ---

  public drawCard(playerId: string) {
    if (this.state.phase !== 'drawing') throw new Error('Not the drawing phase');
    if (this.drawDone.has(playerId)) throw new Error('You are done drawing');
    const p = this.getPlayer(playerId);
    if (p.folded) throw new Error('Folded players cannot draw');
    if (p.hand.length >= this.state.maxHandSize) throw new Error('Maximum hand size reached (7)');
    
    const { drawn, remaining } = Deck.draw(this.state.deck, 1);
    p.hand.push(drawn[0]);
    this.state.deck = remaining;

    this.recordAction('draw_card', playerId, undefined, drawn[0]);

    // Auto-mark done if they hit max hand size
    if (p.hand.length >= this.state.maxHandSize) {
      this.drawDone.add(p.id);
      this.checkDrawPhaseComplete();
    }
  }

  /** Player is done drawing cards (clicked 'Done Drawing') */
  public skipDraw(playerId: string) {
    if (this.state.phase !== 'drawing') throw new Error('Not the drawing phase');
    if (this.drawDone.has(playerId)) throw new Error('Already done drawing');
    this.drawDone.add(playerId);
    this.recordAction('skip_draw', playerId);
    this.checkDrawPhaseComplete();
  }

  // --- TURN MANAGEMENT ---

  private validateTurn(playerId: string) {
    if (this.state.phase !== 'betting') throw new Error('Not betting phase');
    const currentTurn = this.getCurrentTurnPlayer();
    if (!currentTurn || currentTurn.id !== playerId) {
      throw new Error("Not your turn");
    }
  }

  private getCurrentTurnPlayer(): Player | null {
    if (this.state.currentTurnIndex >= 0 && this.state.currentTurnIndex < this.state.turnOrder.length) {
      const id = this.state.turnOrder[this.state.currentTurnIndex];
      return this.getPlayer(id);
    }
    return null;
  }

  private advanceTurn() {
    this.state.currentTurnIndex++;
    this.advanceTurnUntilValid();

    // Check if betting round is over
    if (this.isBettingRoundComplete()) {
      this.endBettingRound();
    }
  }

  private advanceTurnUntilValid() {
    while (this.state.currentTurnIndex < this.state.turnOrder.length) {
      const p = this.getCurrentTurnPlayer()!;
      if (!p.folded && !p.allIn) {
        break; // Found a valid player to act
      }
      this.state.currentTurnIndex++;
    }
  }

  private isBettingRoundComplete(): boolean {
    // 1. Have we cycled through everyone at least once?
    if (this.state.currentTurnIndex < this.state.turnOrder.length) {
      return false; 
    }

    // 2. We've done a full pass. Let's check if anyone needs to call.
    // A round is complete when all non-folded, non-all-in players have matching roundBets.
    const activePlayers = this.state.players.filter(p => !p.folded && !p.allIn);
    
    for (const p of activePlayers) {
      if (p.roundBet < this.state.currentBetAmount) {
        // Someone hasn't matched the bet. We need to do another orbit.
        // Reset turn index to 0 and advance to first valid player.
        this.state.currentTurnIndex = 0;
        this.advanceTurnUntilValid();
        return false;
      }
    }

    return true; // Everyone matches!
  }

  private endBettingRound() {
    // Check if only 1 person left (everyone else folded)
    const activePlayers = this.state.players.filter(p => !p.folded);
    if (activePlayers.length === 1) {
      this.goToShowdown();
      return;
    }

    // Force showdown or reached max rounds → showdown
    if (this.state.forceShowdown || this.state.currentRound >= MAX_ROUNDS) {
      this.goToShowdown();
      return;
    }

    // Reveal a community card, then start next betting round
    const { drawn, remaining } = Deck.draw(this.state.deck, 1);
    this.state.communityCards.push(drawn[0]);
    this.state.deck = remaining;
    this.recordAction('community_reveal', 'server', undefined, drawn[0]);

    this.startBettingRound(this.state.currentRound + 1);
  }

  private checkDrawPhaseComplete() {
    if (this.state.phase !== 'drawing') return;

    const activePlayers = this.state.players.filter(p => !p.folded);
    const allDone = activePlayers.every(p => this.drawDone.has(p.id));

    if (allDone) {
      this.endDrawPhase();
    }
  }

  public endDrawPhase() {
    // Drawing is done — start the first betting round (no community card yet)
    this.startBettingRound(1);
  }

  // --- SHOWDOWN ---

  public goToShowdown() {
    this.state.phase = 'showdown';
    
    // 1. Create pots
    this.state.pots = PotManager.createPots(this.state.players);

    // 2. Calculate rankings
    const activePlayers = this.state.players.filter(p => !p.folded);
    const rankings = Scoring.rankPlayers(activePlayers, this.state.communityCards);

    // 3. Check for exact ties at the top rank for each pot
    // The PotManager needs completely resolved ranks.
    // If multiple players share rank 1, we must do a tie-break draw.
    
    const rank1Players = rankings.filter(r => r.rank === 1);
    if (rank1Players.length > 1) {
      this.state.phase = 'tie_break';
      this.emitEvent('tie_break_needed', { tiedPlayerIds: rank1Players.map(r => r.playerId) });
      return; // Stop here, wait for `runTieBreakRound`
    }

    // No ties, award pots
    this.awardPotsAndFinish(rankings);
  }

  public runTieBreakRound(tiedPlayerIds: string[]) {
    if (this.state.phase !== 'tie_break') throw new Error('Not in tie-break phase');

    const tiedCards: { playerId: string; card: Card }[] = [];
    
    for (const id of tiedPlayerIds) {
      const { drawn, remaining } = Deck.draw(this.state.deck, 1);
      tiedCards.push({ playerId: id, card: drawn[0] });
      this.state.deck = remaining;
    }

    // Find lowest value
    const lowestValue = Math.min(...tiedCards.map(c => c.card.value));
    
    const winners = tiedCards.filter(c => c.card.value === lowestValue);

    this.emitEvent('tie_break_result', { cards: tiedCards, remainingTied: winners.map(w => w.playerId) });

    if (winners.length === 1) {
      // Tie broken! Winner gets rank 1, others get rank 2
      // Recalculate or manually adjust rankings and award
      const activePlayers = this.state.players.filter(p => !p.folded);
      let rankings = Scoring.rankPlayers(activePlayers, this.state.communityCards);
      
      // Force the winner to rank 1, and demote others
      const winnerId = winners[0].playerId;
      for (const r of rankings) {
        if (tiedPlayerIds.includes(r.playerId)) {
          r.rank = r.playerId === winnerId ? 1 : 2;
        }
      }
      
      this.awardPotsAndFinish(rankings);
    } else {
      // Still tied, wait for next round of `runTieBreakRound`
    }
  }

  private awardPotsAndFinish(rankings: ReturnType<typeof Scoring.rankPlayers>) {
    const potAwards = PotManager.awardPots(this.state.pots, rankings.map(r => ({ playerId: r.playerId, rank: r.rank })));
    
    // Add names to potAwards
    for (const award of potAwards) {
      award.winnerName = this.getPlayer(award.winnerId).name;
      // Transfer chips to winner (for persistence later)
      const p = this.getPlayer(award.winnerId);
      // Wait, chips awarded go to the total stack? The game is over, 
      // but if we were to play multiple hands, we'd add it to their stack here.
    }

    this.state.phase = 'finished';
    this.emitEvent('showdown_results', { rankings, potAwards });
  }

  // --- UTILS ---

  private getPlayer(id: string): Player {
    const p = this.state.players.find(p => p.id === id);
    if (!p) throw new Error('Player not found');
    return p;
  }

  private recordAction(type: IGameState['actionHistory'][0]['type'], playerId: string, amount?: number, card?: Card) {
    this.state.actionHistory.push({
      type,
      playerId,
      amount,
      card,
      timestamp: Date.now()
    });
  }

  public getAvailableActions(playerId: string): AvailableAction[] {
    const p = this.state.players.find(pl => pl.id === playerId);
    if (!p || p.folded) return [];

    // --- Drawing Phase ---
    if (this.state.phase === 'drawing') {
      if (this.drawDone.has(playerId)) return []; // already done
      const actions: AvailableAction[] = [];
      if (p.hand.length < this.state.maxHandSize) {
        actions.push({ type: 'draw_card' });
      }
      actions.push({ type: 'skip_draw' }); // "Done Drawing"
      return actions;
    }

    // --- Betting Phase ---
    if (this.state.phase !== 'betting') return [];
    if (this.getCurrentTurnPlayer()?.id !== playerId) return [];
    if (p.allIn) return [];

    const actions: AvailableAction[] = [];
    const minAmountToCall = this.state.currentBetAmount - p.roundBet;
    
    // Fold
    if (this.state.currentRound > 1) {
      actions.push({ type: 'fold' });
    }

    // Bet / Call
    actions.push({ 
      type: 'bet', 
      minAmount: minAmountToCall, 
      maxAmount: p.chips.green*10 + p.chips.blue*25 + p.chips.red*50 + p.chips.black*100 
    });

    // Force Showdown
    if (this.state.currentRound >= 3 && this.state.currentBetAmount > 0) {
      const targetTotal = this.state.currentBetAmount * 2;
      const amountNeeded = targetTotal - p.roundBet;
      if (amountNeeded > 0) {
         actions.push({ type: 'force_showdown', exactAmount: amountNeeded });
      }
    }

    return actions;
  }
}
