/**
 * Timing Oracle Module
 * 
 * Manages temporal decorrelation between transactions to prevent timing analysis.
 * Uses various statistical distributions to generate unpredictable but realistic delays.
 */

// ============================================================================
// Types
// ============================================================================

export type DistributionType = 
  | 'UNIFORM'
  | 'POISSON'
  | 'EXPONENTIAL'
  | 'GAUSSIAN'
  | 'PARETO'
  | 'CUSTOM';

export interface TimingConfig {
  /** Base minimum delay in milliseconds */
  minDelay: number;
  /** Base maximum delay in milliseconds */
  maxDelay: number;
  /** Distribution type for delays */
  distribution: DistributionType;
  /** Enable jitter (small random variations) */
  enableJitter: boolean;
  /** Jitter amplitude as percentage of base delay */
  jitterPercent: number;
  /** Lambda parameter for Poisson distribution */
  poissonLambda: number;
  /** Alpha parameter for Pareto distribution */
  paretoAlpha: number;
  /** Burst probability - chance of very short delay */
  burstProbability: number;
  /** Burst delay in milliseconds */
  burstDelay: number;
}

export interface TimingResult {
  delay: number;
  distribution: DistributionType;
  jitterApplied: number;
  isBurst: boolean;
  entropy: number;
}

export interface TimingSchedule {
  delays: number[];
  totalDuration: number;
  averageDelay: number;
  entropy: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_TIMING_CONFIG: TimingConfig = {
  minDelay: 5000,
  maxDelay: 30000,
  distribution: 'POISSON',
  enableJitter: true,
  jitterPercent: 0.15,
  poissonLambda: 15000,
  paretoAlpha: 1.5,
  burstProbability: 0.1,
  burstDelay: 1000,
};

// ============================================================================
// Timing Oracle Class
// ============================================================================

export class TimingOracle {
  private config: TimingConfig;
  private delayHistory: number[] = [];
  private customDistribution?: (min: number, max: number) => number;
  
  constructor(config: Partial<TimingConfig> = {}) {
    this.config = { ...DEFAULT_TIMING_CONFIG, ...config };
  }
  
  /**
   * Set a custom distribution function
   */
  setCustomDistribution(fn: (min: number, max: number) => number): void {
    this.customDistribution = fn;
    this.config.distribution = 'CUSTOM';
  }
  
  /**
   * Generate a single delay value
   */
  generateDelay(hopIndex?: number): TimingResult {
    let delay: number;
    let isBurst = false;
    
    // Check for burst (very short delay)
    if (Math.random() < this.config.burstProbability) {
      delay = this.config.burstDelay + Math.random() * 500;
      isBurst = true;
    } else {
      delay = this.sampleDistribution();
    }
    
    // Apply jitter
    let jitterApplied = 0;
    if (this.config.enableJitter && !isBurst) {
      jitterApplied = this.applyJitter(delay);
      delay += jitterApplied;
    }
    
    // Ensure delay is within bounds
    delay = Math.max(this.config.minDelay, Math.min(this.config.maxDelay * 2, delay));
    
    // Track for entropy calculation
    this.delayHistory.push(delay);
    
    return {
      delay,
      distribution: this.config.distribution,
      jitterApplied,
      isBurst,
      entropy: this.calculateLocalEntropy(delay),
    };
  }
  
  /**
   * Generate a schedule of delays for multiple transactions
   */
  generateSchedule(count: number, adaptiveSpacing: boolean = true): TimingSchedule {
    const delays: number[] = [];
    let totalDuration = 0;
    
    for (let i = 0; i < count; i++) {
      let result: TimingResult;
      
      if (adaptiveSpacing && i > 0) {
        // Adaptive spacing: adjust based on previous delays
        result = this.generateAdaptiveDelay(delays[i - 1], i);
      } else {
        result = this.generateDelay(i);
      }
      
      delays.push(result.delay);
      totalDuration += result.delay;
    }
    
    return {
      delays,
      totalDuration,
      averageDelay: totalDuration / count,
      entropy: this.calculateScheduleEntropy(delays),
    };
  }
  
  /**
   * Generate delay based on adaptive spacing (avoids patterns)
   */
  private generateAdaptiveDelay(previousDelay: number, index: number): TimingResult {
    const baseResult = this.generateDelay(index);
    
    // Avoid similar delays to previous
    if (Math.abs(baseResult.delay - previousDelay) < this.config.minDelay * 0.2) {
      // Too similar, add variation
      const direction = Math.random() > 0.5 ? 1 : -1;
      const adjustment = this.config.minDelay * 0.3 * direction;
      baseResult.delay += adjustment;
    }
    
    return baseResult;
  }
  
  /**
   * Sample from configured distribution
   */
  private sampleDistribution(): number {
    const { minDelay, maxDelay } = this.config;
    
    switch (this.config.distribution) {
      case 'UNIFORM':
        return this.uniformSample(minDelay, maxDelay);
        
      case 'POISSON':
        return this.poissonSample(this.config.poissonLambda);
        
      case 'EXPONENTIAL':
        return this.exponentialSample(minDelay, maxDelay);
        
      case 'GAUSSIAN':
        return this.gaussianSample(minDelay, maxDelay);
        
      case 'PARETO':
        return this.paretoSample(minDelay, this.config.paretoAlpha);
        
      case 'CUSTOM':
        if (this.customDistribution) {
          return this.customDistribution(minDelay, maxDelay);
        }
        return this.uniformSample(minDelay, maxDelay);
        
      default:
        return this.uniformSample(minDelay, maxDelay);
    }
  }
  
  // ============================================================================
  // Distribution Samplers
  // ============================================================================
  
  /**
   * Uniform distribution
   */
  private uniformSample(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
  
  /**
   * Poisson-like distribution (inter-arrival times)
   */
  private poissonSample(lambda: number): number {
    // Using inverse transform sampling
    const u = Math.random();
    return -Math.log(1 - u) * lambda;
  }
  
  /**
   * Exponential distribution
   */
  private exponentialSample(min: number, max: number): number {
    const lambda = 1 / ((max - min) / 2);
    const sample = -Math.log(Math.random()) / lambda;
    return min + Math.min(sample, max - min);
  }
  
  /**
   * Gaussian distribution using Box-Muller transform
   */
  private gaussianSample(min: number, max: number): number {
    const mean = (min + max) / 2;
    const stdDev = (max - min) / 6; // 99.7% within bounds
    
    // Box-Muller transform
    const u1 = Math.random();
    const u2 = Math.random();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    
    const sample = mean + z0 * stdDev;
    return Math.max(min, Math.min(max, sample));
  }
  
  /**
   * Pareto distribution (power law)
   */
  private paretoSample(min: number, alpha: number): number {
    const u = Math.random();
    return min / Math.pow(u, 1 / alpha);
  }
  
  // ============================================================================
  // Jitter & Entropy
  // ============================================================================
  
  /**
   * Apply random jitter to a delay value
   */
  private applyJitter(delay: number): number {
    const maxJitter = delay * this.config.jitterPercent;
    return (Math.random() - 0.5) * 2 * maxJitter;
  }
  
  /**
   * Calculate entropy of a single delay relative to history
   */
  private calculateLocalEntropy(delay: number): number {
    if (this.delayHistory.length < 2) return 0;
    
    // Compare to average
    const avg = this.delayHistory.reduce((a, b) => a + b, 0) / this.delayHistory.length;
    const deviation = Math.abs(delay - avg) / avg;
    
    // Higher deviation = higher entropy
    return Math.log2(1 + deviation);
  }
  
  /**
   * Calculate entropy of entire delay schedule
   */
  private calculateScheduleEntropy(delays: number[]): number {
    if (delays.length < 2) return 0;
    
    // Calculate variance
    const mean = delays.reduce((a, b) => a + b, 0) / delays.length;
    const variance = delays.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / delays.length;
    const stdDev = Math.sqrt(variance);
    
    // Coefficient of variation as entropy measure
    const cv = stdDev / mean;
    
    // Normalize to 0-10 scale
    return Math.min(10, cv * 10);
  }
  
  /**
   * Get statistics about generated delays
   */
  getStats(): {
    count: number;
    mean: number;
    stdDev: number;
    min: number;
    max: number;
    entropy: number;
  } {
    if (this.delayHistory.length === 0) {
      return { count: 0, mean: 0, stdDev: 0, min: 0, max: 0, entropy: 0 };
    }
    
    const mean = this.delayHistory.reduce((a, b) => a + b, 0) / this.delayHistory.length;
    const variance = this.delayHistory.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / this.delayHistory.length;
    
    return {
      count: this.delayHistory.length,
      mean,
      stdDev: Math.sqrt(variance),
      min: Math.min(...this.delayHistory),
      max: Math.max(...this.delayHistory),
      entropy: this.calculateScheduleEntropy(this.delayHistory),
    };
  }
  
  /**
   * Reset delay history
   */
  reset(): void {
    this.delayHistory = [];
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createTimingOracle(config?: Partial<TimingConfig>): TimingOracle {
  return new TimingOracle(config);
}

/**
 * Generate a human-like timing schedule (mimics natural behavior)
 */
export function generateHumanLikeSchedule(
  count: number,
  averageDelay: number = 10000
): TimingSchedule {
  const oracle = new TimingOracle({
    minDelay: averageDelay * 0.3,
    maxDelay: averageDelay * 2,
    distribution: 'GAUSSIAN',
    burstProbability: 0.15, // Occasional quick actions
  });
  
  return oracle.generateSchedule(count, true);
}

/**
 * Generate bot-proof timing schedule (highly variable)
 */
export function generateBotProofSchedule(
  count: number,
  baseDelay: number = 15000
): TimingSchedule {
  const oracle = new TimingOracle({
    minDelay: baseDelay * 0.2,
    maxDelay: baseDelay * 3,
    distribution: 'PARETO',
    enableJitter: true,
    jitterPercent: 0.25,
    burstProbability: 0.05,
  });
  
  return oracle.generateSchedule(count, true);
}