/**
 * Entropy Calculator Module
 * 
 * Calculates privacy entropy metrics for relay transactions.
 * Higher entropy = better privacy = harder to trace.
 */

// ============================================================================
// Types
// ============================================================================

export interface EntropyMetrics {
  /** Path entropy - randomness of transaction routing */
  pathEntropy: number;
  /** Timing entropy - unpredictability of delays */
  timingEntropy: number;
  /** Amount entropy - variance in transaction amounts */
  amountEntropy: number;
  /** Decoy entropy - contribution from decoy transactions */
  decoyEntropy: number;
  /** Graph entropy - complexity of transaction graph */
  graphEntropy: number;
  /** Total combined entropy score */
  totalEntropy: number;
  /** Privacy rating (0-100) */
  privacyScore: number;
  /** Human-readable privacy level */
  privacyLevel: PrivacyLevel;
}

export type PrivacyLevel = 
  | 'MINIMAL'     // 0-20 score
  | 'LOW'         // 20-40 score
  | 'MODERATE'    // 40-60 score
  | 'HIGH'        // 60-80 score
  | 'MAXIMUM';    // 80-100 score

export interface TransactionData {
  hops: number;
  fragments: number;
  delays: number[];
  amounts: number[];
  decoyCount: number;
  graphNodes: number;
  graphEdges: number;
}

export interface EntropyConfig {
  /** Weight for path entropy in total score */
  pathWeight: number;
  /** Weight for timing entropy in total score */
  timingWeight: number;
  /** Weight for amount entropy in total score */
  amountWeight: number;
  /** Weight for decoy entropy in total score */
  decoyWeight: number;
  /** Weight for graph entropy in total score */
  graphWeight: number;
  /** Target entropy for "maximum" privacy */
  targetEntropy: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_ENTROPY_CONFIG: EntropyConfig = {
  pathWeight: 0.25,
  timingWeight: 0.20,
  amountWeight: 0.20,
  decoyWeight: 0.15,
  graphWeight: 0.20,
  targetEntropy: 50,
};

// ============================================================================
// Entropy Calculator Class
// ============================================================================

export class EntropyCalculator {
  private config: EntropyConfig;
  
  constructor(config: Partial<EntropyConfig> = {}) {
    this.config = { ...DEFAULT_ENTROPY_CONFIG, ...config };
  }
  
  /**
   * Calculate comprehensive entropy metrics for a transaction set
   */
  calculateEntropy(data: TransactionData): EntropyMetrics {
    const pathEntropy = this.calculatePathEntropy(data.hops, data.graphNodes);
    const timingEntropy = this.calculateTimingEntropy(data.delays);
    const amountEntropy = this.calculateAmountEntropy(data.amounts);
    const decoyEntropy = this.calculateDecoyEntropy(data.decoyCount, data.fragments);
    const graphEntropy = this.calculateGraphEntropy(data.graphNodes, data.graphEdges);
    
    // Weighted total entropy
    const totalEntropy = 
      pathEntropy * this.config.pathWeight +
      timingEntropy * this.config.timingWeight +
      amountEntropy * this.config.amountWeight +
      decoyEntropy * this.config.decoyWeight +
      graphEntropy * this.config.graphWeight;
    
    // Convert to 0-100 score
    const privacyScore = this.entropyToScore(totalEntropy);
    const privacyLevel = this.scoreToLevel(privacyScore);
    
    return {
      pathEntropy,
      timingEntropy,
      amountEntropy,
      decoyEntropy,
      graphEntropy,
      totalEntropy,
      privacyScore,
      privacyLevel,
    };
  }
  
  // ============================================================================
  // Entropy Calculators
  // ============================================================================
  
  /**
   * Calculate path entropy based on number of hops and graph structure
   * 
   * More hops = more possible paths = higher entropy
   * Formula: H_path = log2(hops!) + log2(nodes)
   */
  private calculatePathEntropy(hops: number, nodes: number): number {
    if (hops <= 0) return 0;
    
    // Log of factorial approximation (Stirling's approximation)
    const logFactorial = hops * Math.log2(hops) - hops * Math.log2(Math.E) + 0.5 * Math.log2(2 * Math.PI * hops);
    const nodeContribution = Math.log2(Math.max(1, nodes));
    
    return Math.max(0, logFactorial + nodeContribution);
  }
  
  /**
   * Calculate timing entropy based on delay variance
   * 
   * Higher variance = less predictable = higher entropy
   * Formula: H_timing = log2(σ) + CV * log2(max/min)
   */
  private calculateTimingEntropy(delays: number[]): number {
    if (delays.length < 2) return 0;
    
    const mean = delays.reduce((a, b) => a + b, 0) / delays.length;
    const variance = delays.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / delays.length;
    const stdDev = Math.sqrt(variance);
    
    // Coefficient of variation
    const cv = mean > 0 ? stdDev / mean : 0;
    
    // Range ratio
    const min = Math.min(...delays);
    const max = Math.max(...delays);
    const rangeRatio = min > 0 ? max / min : 1;
    
    // Combined entropy
    const cvEntropy = Math.log2(1 + cv * 10);
    const rangeEntropy = Math.log2(rangeRatio);
    
    return cvEntropy + rangeEntropy;
  }
  
  /**
   * Calculate amount entropy based on fragment variance
   * 
   * More varied amounts = harder to correlate = higher entropy
   * Formula: H_amount = -Σ(p_i * log2(p_i)) where p_i is normalized amount
   */
  private calculateAmountEntropy(amounts: number[]): number {
    if (amounts.length < 2) return 0;
    
    const total = amounts.reduce((a, b) => a + b, 0);
    if (total === 0) return 0;
    
    // Calculate Shannon entropy of amount distribution
    const probabilities = amounts.map(a => a / total);
    const shannonEntropy = -probabilities.reduce((sum, p) => {
      if (p <= 0) return sum;
      return sum + p * Math.log2(p);
    }, 0);
    
    // Add contribution from number of fragments
    const fragmentEntropy = Math.log2(amounts.length);
    
    // Add contribution from variance
    const mean = total / amounts.length;
    const variance = amounts.reduce((sum, a) => sum + Math.pow(a - mean, 2), 0) / amounts.length;
    const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
    const varianceContribution = Math.log2(1 + cv * 5);
    
    return shannonEntropy + fragmentEntropy * 0.5 + varianceContribution;
  }
  
  /**
   * Calculate decoy entropy contribution
   * 
   * More decoys = harder to identify real transactions = higher entropy
   * Formula: H_decoy = decoyCount * log2(1 + decoyRatio)
   */
  private calculateDecoyEntropy(decoyCount: number, realCount: number): number {
    if (decoyCount === 0) return 0;
    
    const decoyRatio = decoyCount / (realCount + decoyCount);
    const uncertainty = -decoyRatio * Math.log2(decoyRatio) - (1 - decoyRatio) * Math.log2(1 - decoyRatio);
    
    // Scale by absolute decoy count
    const scaleEntropy = Math.log2(1 + decoyCount);
    
    return uncertainty * decoyCount + scaleEntropy;
  }
  
  /**
   * Calculate graph complexity entropy
   * 
   * More complex graph = more analysis required = higher entropy
   * Formula: H_graph = log2(nodes) + log2(edges/nodes) + cyclomatic complexity
   */
  private calculateGraphEntropy(nodes: number, edges: number): number {
    if (nodes <= 0) return 0;
    
    // Node entropy
    const nodeEntropy = Math.log2(Math.max(1, nodes));
    
    // Edge density entropy
    const maxEdges = nodes * (nodes - 1) / 2;
    const density = maxEdges > 0 ? edges / maxEdges : 0;
    const densityEntropy = density > 0 && density < 1
      ? -density * Math.log2(density) - (1 - density) * Math.log2(1 - density)
      : 0;
    
    // Cyclomatic complexity approximation
    const cyclomaticComplexity = edges - nodes + 2;
    const complexityEntropy = Math.log2(Math.max(1, cyclomaticComplexity));
    
    return nodeEntropy + densityEntropy * 5 + complexityEntropy;
  }
  
  // ============================================================================
  // Score & Level Conversion
  // ============================================================================
  
  /**
   * Convert raw entropy to 0-100 score
   */
  private entropyToScore(entropy: number): number {
    // Sigmoid-like scaling to 0-100
    const normalized = entropy / this.config.targetEntropy;
    const score = 100 * (1 - Math.exp(-normalized * 2));
    return Math.min(100, Math.max(0, Math.round(score)));
  }
  
  /**
   * Convert score to privacy level
   */
  private scoreToLevel(score: number): PrivacyLevel {
    if (score < 20) return 'MINIMAL';
    if (score < 40) return 'LOW';
    if (score < 60) return 'MODERATE';
    if (score < 80) return 'HIGH';
    return 'MAXIMUM';
  }
  
  /**
   * Estimate entropy for given configuration without actual data
   */
  estimateEntropy(config: {
    hops?: number;
    fragments?: number;
    minDelay?: number;
    maxDelay?: number;
    decoyRatio?: number;
  }): EntropyMetrics {
    const hops = config.hops ?? 5;
    const fragments = config.fragments ?? 4;
    const minDelay = config.minDelay ?? 5000;
    const maxDelay = config.maxDelay ?? 30000;
    const decoyRatio = config.decoyRatio ?? 0.3;
    
    // Simulate typical data
    const delays = Array(fragments).fill(0).map(() => 
      minDelay + Math.random() * (maxDelay - minDelay)
    );
    
    const totalAmount = 1; // Normalized to 1
    const amounts = this.simulateFragments(totalAmount, fragments);
    
    const decoyCount = Math.floor(fragments * decoyRatio);
    const graphNodes = hops * 2; // Approximate
    const graphEdges = graphNodes * 1.5; // Approximate
    
    return this.calculateEntropy({
      hops,
      fragments,
      delays,
      amounts,
      decoyCount,
      graphNodes,
      graphEdges,
    });
  }
  
  /**
   * Simulate random fragments for estimation
   */
  private simulateFragments(total: number, count: number): number[] {
    const fragments: number[] = [];
    let remaining = total;
    
    for (let i = 0; i < count - 1; i++) {
      const maxPortion = remaining * 0.5;
      const minPortion = remaining * 0.1;
      const portion = minPortion + Math.random() * (maxPortion - minPortion);
      fragments.push(portion);
      remaining -= portion;
    }
    
    fragments.push(remaining);
    return this.shuffle(fragments);
  }
  
  private shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
  
  /**
   * Get recommendations to improve privacy
   */
  getRecommendations(metrics: EntropyMetrics): string[] {
    const recommendations: string[] = [];
    
    if (metrics.pathEntropy < 3) {
      recommendations.push('Increase number of hops to improve path entropy');
    }
    
    if (metrics.timingEntropy < 2) {
      recommendations.push('Use more variable delays between transactions');
    }
    
    if (metrics.amountEntropy < 2) {
      recommendations.push('Split amount into more fragments with varied sizes');
    }
    
    if (metrics.decoyEntropy < 1) {
      recommendations.push('Enable decoy transactions to create noise');
    }
    
    if (metrics.graphEntropy < 3) {
      recommendations.push('Use DIAMOND or MESH routing strategy for complex graph');
    }
    
    if (metrics.privacyScore < 60) {
      recommendations.push('Consider using "high" or "maximum" privacy preset');
    }
    
    return recommendations;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createEntropyCalculator(config?: Partial<EntropyConfig>): EntropyCalculator {
  return new EntropyCalculator(config);
}

/**
 * Quick entropy estimation for UI display
 */
export function quickEntropyEstimate(
  hops: number,
  fragments: number,
  decoyRatio: number = 0
): { score: number; level: PrivacyLevel } {
  const calculator = new EntropyCalculator();
  const metrics = calculator.estimateEntropy({ hops, fragments, decoyRatio });
  return {
    score: metrics.privacyScore,
    level: metrics.privacyLevel,
  };
}

/**
 * Get minimum configuration for target privacy level
 */
export function getMinConfigForPrivacy(
  targetLevel: PrivacyLevel
): { minHops: number; minFragments: number; decoyRatio: number } {
  const configs: Record<PrivacyLevel, { minHops: number; minFragments: number; decoyRatio: number }> = {
    MINIMAL: { minHops: 2, minFragments: 2, decoyRatio: 0 },
    LOW: { minHops: 3, minFragments: 3, decoyRatio: 0 },
    MODERATE: { minHops: 5, minFragments: 4, decoyRatio: 0.2 },
    HIGH: { minHops: 7, minFragments: 5, decoyRatio: 0.4 },
    MAXIMUM: { minHops: 10, minFragments: 7, decoyRatio: 0.6 },
  };
  
  return configs[targetLevel];
}

/**
 * Format entropy metrics for display
 */
export function formatEntropyReport(metrics: EntropyMetrics): string {
  const lines = [
    '═══════════════════════════════════════',
    '       ENTROPY ANALYSIS REPORT         ',
    '═══════════════════════════════════════',
    '',
    `Privacy Score: ${metrics.privacyScore}/100 (${metrics.privacyLevel})`,
    '',
    'Component Breakdown:',
    `  ├─ Path Entropy:    ${metrics.pathEntropy.toFixed(2)} bits`,
    `  ├─ Timing Entropy:  ${metrics.timingEntropy.toFixed(2)} bits`,
    `  ├─ Amount Entropy:  ${metrics.amountEntropy.toFixed(2)} bits`,
    `  ├─ Decoy Entropy:   ${metrics.decoyEntropy.toFixed(2)} bits`,
    `  └─ Graph Entropy:   ${metrics.graphEntropy.toFixed(2)} bits`,
    '',
    `Total Entropy: ${metrics.totalEntropy.toFixed(2)} bits`,
    '',
    '═══════════════════════════════════════',
  ];
  
  return lines.join('\n');
}