/**
 * Oriz Relay Protocol
 * Privacy-preserving transaction relay system for Solana
 *
 * @packageDocumentation
 */

// Main protocol
export {
  RelayProtocol,
  createRelay,
  quickRelay,
  DEFAULT_CONFIG,
} from './relay-protocol';

// Types
export type {
  RelayConfig,
  RelayResult,
  RelayMetrics,
  HopStrategy,
  DelayDistribution,
  ConfirmationLevel,
  ObfuscationStep,
  TransactionNode,
} from './relay-protocol';

// Decoy Mixer
export {
  DecoyMixer,
  createDecoyMixer,
  generateSimpleDecoys,
  DEFAULT_DECOY_CONFIG,
} from './decoy-mixer';

export type {
  DecoyConfig,
  DecoyTransaction,
  DecoyChain,
} from './decoy-mixer';

// Timing Oracle
export {
  TimingOracle,
  createTimingOracle,
  generateHumanLikeSchedule,
  generateBotProofSchedule,
  DEFAULT_TIMING_CONFIG,
} from './timing-oracle';

export type {
  TimingConfig,
  TimingResult,
  TimingSchedule,
  DistributionType,
} from './timing-oracle';

// Entropy Calculator
export {
  EntropyCalculator,
  createEntropyCalculator,
  quickEntropyEstimate,
  getMinConfigForPrivacy,
  formatEntropyReport,
  DEFAULT_ENTROPY_CONFIG,
} from './entropy-calculator';

export type {
  EntropyConfig,
  EntropyMetrics,
  TransactionData,
  PrivacyLevel,
} from './entropy-calculator';