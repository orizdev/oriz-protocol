/**
 * Decoy Mixer Module
 * 
 * Generates and manages decoy transactions to increase privacy
 * by adding noise to the transaction graph.
 */

import { Keypair, PublicKey, Connection, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';

// ============================================================================
// Types
// ============================================================================

export interface DecoyConfig {
  /** Number of decoy transactions per real transaction */
  decoyRatio: number;
  /** Minimum decoy amount in SOL */
  minAmount: number;
  /** Maximum decoy amount in SOL */
  maxAmount: number;
  /** Whether decoys should follow similar timing patterns */
  mimicTiming: boolean;
  /** Burn decoy wallets after use (send remaining to dead address) */
  burnAfterUse: boolean;
  /** Number of hops for decoy chains */
  decoyHops: number;
}

export interface DecoyTransaction {
  id: string;
  sourceKeypair: Keypair;
  destinationPubkey: PublicKey;
  amount: number;
  delay: number;
  isTerminal: boolean;
}

export interface DecoyChain {
  transactions: DecoyTransaction[];
  totalAmount: number;
  estimatedDuration: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_DECOY_CONFIG: DecoyConfig = {
  decoyRatio: 0.3,
  minAmount: 0.01,
  maxAmount: 0.1,
  mimicTiming: true,
  burnAfterUse: true,
  decoyHops: 2,
};

// ============================================================================
// Decoy Mixer Class
// ============================================================================

export class DecoyMixer {
  private config: DecoyConfig;
  private decoyWallets: Keypair[] = [];
  private executedDecoys: string[] = [];
  
  constructor(config: Partial<DecoyConfig> = {}) {
    this.config = { ...DEFAULT_DECOY_CONFIG, ...config };
  }
  
  /**
   * Generate decoy transactions based on a real transaction pattern
   */
  generateDecoys(
    realAmount: number,
    realDelay: number,
    count?: number
  ): DecoyChain {
    const numDecoys = count ?? Math.max(1, Math.floor(this.config.decoyRatio * 3));
    const transactions: DecoyTransaction[] = [];
    let totalAmount = 0;
    let currentDelay = 0;
    
    for (let i = 0; i < numDecoys; i++) {
      // Generate decoy chain
      const chainLength = this.randomInt(1, this.config.decoyHops);
      let previousKeypair = Keypair.generate();
      
      for (let hop = 0; hop < chainLength; hop++) {
        const isTerminal = hop === chainLength - 1;
        const nextKeypair = isTerminal ? null : Keypair.generate();
        const destinationPubkey = isTerminal
          ? this.generateDeadEndWallet()
          : nextKeypair!.publicKey;
        
        const amount = this.generateDecoyAmount(realAmount);
        const delay = this.config.mimicTiming
          ? this.mimicDelay(realDelay)
          : this.randomFloat(1000, 10000);
        
        transactions.push({
          id: this.generateId(),
          sourceKeypair: previousKeypair,
          destinationPubkey,
          amount,
          delay: currentDelay + delay,
          isTerminal,
        });
        
        totalAmount += amount;
        currentDelay += delay;
        
        if (!isTerminal && nextKeypair) {
          previousKeypair = nextKeypair;
          this.decoyWallets.push(previousKeypair);
        }
      }
    }
    
    // Shuffle to interleave with real transactions
    this.shuffle(transactions);
    
    return {
      transactions,
      totalAmount,
      estimatedDuration: currentDelay,
    };
  }
  
  /**
   * Generate amount that looks similar to real transaction
   */
  private generateDecoyAmount(realAmount: number): number {
    // Generate amount within ±30% of real amount, clamped to config bounds
    const variance = 0.3;
    const base = realAmount * (1 + (Math.random() - 0.5) * 2 * variance);
    
    return Math.max(
      this.config.minAmount,
      Math.min(this.config.maxAmount, base)
    );
  }
  
  /**
   * Mimic timing pattern of real transaction
   */
  private mimicDelay(realDelay: number): number {
    // Add 20% noise to the real delay
    const noise = realDelay * 0.2 * (Math.random() - 0.5) * 2;
    return Math.max(500, realDelay + noise);
  }
  
  /**
   * Generate dead-end wallet (funds sent here are effectively burned)
   */
  private generateDeadEndWallet(): PublicKey {
    // Generate deterministic-looking address that no one controls
    const seed = new Uint8Array(32);
    crypto.getRandomValues(seed);
    return Keypair.fromSeed(seed).publicKey;
  }
  
  /**
   * Execute a batch of decoy transactions
   */
  async executeDecoys(
    chain: DecoyChain,
    connection: Connection,
    fundingKeypair: Keypair
  ): Promise<string[]> {
    const signatures: string[] = [];
    
    for (const decoy of chain.transactions) {
      try {
        // Wait for specified delay
        await this.delay(decoy.delay);
        
        // Fund the decoy source wallet first
        const fundTx = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: fundingKeypair.publicKey,
            toPubkey: decoy.sourceKeypair.publicKey,
            lamports: Math.floor((decoy.amount + 0.001) * LAMPORTS_PER_SOL),
          })
        );
        
        // Execute decoy transfer
        const decoyTx = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: decoy.sourceKeypair.publicKey,
            toPubkey: decoy.destinationPubkey,
            lamports: Math.floor(decoy.amount * LAMPORTS_PER_SOL),
          })
        );
        
        // In simulation, just track it
        this.executedDecoys.push(decoy.id);
        signatures.push(`DECOY_${decoy.id}`);
        
      } catch (error) {
        console.error(`Decoy ${decoy.id} failed:`, error);
      }
    }
    
    return signatures;
  }
  
  /**
   * Cleanup decoy wallets (burn remaining funds)
   */
  async cleanup(connection: Connection): Promise<void> {
    if (!this.config.burnAfterUse) return;
    
    for (const wallet of this.decoyWallets) {
      try {
        const balance = await connection.getBalance(wallet.publicKey);
        if (balance > 5000) {
          // Send to dead address
          const burnAddress = this.generateDeadEndWallet();
          const tx = new Transaction().add(
            SystemProgram.transfer({
              fromPubkey: wallet.publicKey,
              toPubkey: burnAddress,
              lamports: balance - 5000,
            })
          );
          // Would execute here in production
        }
      } catch (error) {
        // Ignore cleanup errors
      }
    }
    
    this.decoyWallets = [];
  }
  
  /**
   * Get statistics about executed decoys
   */
  getStats(): {
    totalDecoys: number;
    activeWallets: number;
    executedCount: number;
  } {
    return {
      totalDecoys: this.executedDecoys.length,
      activeWallets: this.decoyWallets.length,
      executedCount: this.executedDecoys.length,
    };
  }
  
  // ============================================================================
  // Helper Methods
  // ============================================================================
  
  private generateId(): string {
    return Math.random().toString(36).substring(2, 15);
  }
  
  private randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  
  private randomFloat(min: number, max: number): number {
    return Math.random() * (max - min) + min;
  }
  
  private shuffle<T>(array: T[]): void {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }
  
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createDecoyMixer(config?: Partial<DecoyConfig>): DecoyMixer {
  return new DecoyMixer(config);
}

/**
 * Generate a simple decoy pattern for a transaction
 */
export function generateSimpleDecoys(
  realAmount: number,
  count: number = 2
): { amounts: number[]; delays: number[] } {
  const mixer = new DecoyMixer();
  const chain = mixer.generateDecoys(realAmount, 5000, count);
  
  return {
    amounts: chain.transactions.map(t => t.amount),
    delays: chain.transactions.map(t => t.delay),
  };
}