# 🛡️ Oriz Relay Protocol

> **Privacy-Preserving Transaction Relay System for Solana**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Solana](https://img.shields.io/badge/Solana-Mainnet-blueviolet)](https://solana.com)

## Overview

The Oriz Relay Protocol is a sophisticated privacy layer designed for Solana blockchain transactions. It provides **unlinkable fund transfers** through multi-hop obfuscation, temporal decorrelation, and cryptographic mixing techniques.

This protocol is designed to break the on-chain correlation between source and destination wallets, making transaction graph analysis significantly more difficult while remaining fully compliant with Solana's architecture.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ORIZ RELAY PROTOCOL                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌──────────┐                                                          │
│   │  Source  │                                                          │
│   │  Wallet  │                                                          │
│   └────┬─────┘                                                          │
│        │                                                                │
│        ▼ [Split with Noise]                                             │
│   ┌─────────────────────────────────────────────────────────────┐       │
│   │              LAYER 1: FRAGMENTATION                         │       │
│   │  ┌─────┐   ┌─────┐   ┌─────┐   ┌─────┐   ┌─────┐           │       │
│   │  │ 23% │   │ 18% │   │ 31% │   │ 15% │   │ 13% │           │       │
│   │  └──┬──┘   └──┬──┘   └──┬──┘   └──┬──┘   └──┬──┘           │       │
│   └─────┼────────┼────────┼────────┼────────┼──────────────────┘       │
│         │        │        │        │        │                           │
│         ▼        ▼        ▼        ▼        ▼ [Random Delays]           │
│   ┌─────────────────────────────────────────────────────────────┐       │
│   │              LAYER 2: TEMPORAL MIXING                       │       │
│   │   t+2s    t+47s    t+12s    t+89s    t+31s                 │       │
│   │    │        │        │        │        │                   │       │
│   │    ▼        ▼        ▼        ▼        ▼                   │       │
│   │  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐               │       │
│   │  │ Int1│  │ Int2│  │ Int3│  │ Int4│  │ Int5│               │       │
│   │  └──┬──┘  └──┬──┘  └──┬──┘  └──┬──┘  └──┬──┘               │       │
│   └─────┼───────┼───────┼───────┼───────┼──────────────────────┘       │
│         │       │       │       │       │                               │
│         ▼       ▼       ▼       ▼       ▼ [Decoy Injection]             │
│   ┌─────────────────────────────────────────────────────────────┐       │
│   │              LAYER 3: DECOY MIXING                          │       │
│   │                                                             │       │
│   │   Real: ═══════════════════════════════════                │       │
│   │   Decoy: - - - - - - - - - - - - - - - - -                 │       │
│   │                                                             │       │
│   │   [Int1]──────┬──────[Int6]═════════╗                       │       │
│   │   [Int2]══════╪══════[Int7]─────────║                       │       │
│   │   [Int3]══════╪══════[Int8]═════════╣                       │       │
│   │   [Int4]──────┴──────[Int9]═════════╣                       │       │
│   │   [Int5]═════════════[IntA]─────────╝                       │       │
│   │                                                             │       │
│   └─────────────────────────────────────────────────────────────┘       │
│         │       │       │       │       │                               │
│         ▼       ▼       ▼       ▼       ▼ [Convergence]                 │
│   ┌─────────────────────────────────────────────────────────────┐       │
│   │              LAYER 4: AGGREGATION                           │       │
│   │                                                             │       │
│   │   ┌─────────────────────────────────────────┐               │       │
│   │   │          Convergence Pool               │               │       │
│   │   │                                         │               │       │
│   │   │   Funds merge with random ordering      │               │       │
│   │   │   Variable amounts ± noise              │               │       │
│   │   │                                         │               │       │
│   │   └─────────────────────────────────────────┘               │       │
│   └─────────────────────────────────────────────────────────────┘       │
│                              │                                          │
│                              ▼                                          │
│                       ┌──────────┐                                      │
│                       │  Final   │                                      │
│                       │  Wallet  │                                      │
│                       └──────────┘                                      │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 🔒 Privacy Mechanisms

### 1. Multi-Hop Obfuscation

The protocol routes funds through **N intermediate wallets** (configurable, default 5-7) before reaching the destination. Each hop uses freshly generated ephemeral keypairs.

```typescript
const config: RelayConfig = {
  minHops: 5,
  maxHops: 7,
  hopStrategy: 'RANDOM_TREE'  // or 'LINEAR', 'DIAMOND', 'MESH'
};
```

### 2. Temporal Decorrelation

Delays between transactions follow a **Poisson distribution** with added noise to prevent timing analysis:

```
Delay = BaseDelay + PoissonSample(λ) + UniformNoise(-σ, +σ)
```

- **BaseDelay**: 5-30 seconds (configurable)
- **Lambda (λ)**: Mean inter-arrival time
- **Sigma (σ)**: Noise amplitude

### 3. Amount Fragmentation

Total amount is split using a **recursive random partition** algorithm:

```typescript
interface FragmentationConfig {
  minFragments: number;    // Minimum split count (default: 3)
  maxFragments: number;    // Maximum split count (default: 7)
  dustThreshold: number;   // Minimum fragment size in SOL
  noisePercentage: number; // ±% variation added to fragments
}
```

### 4. Decoy Transaction Injection

The protocol generates **fake transactions** (decoys) that follow similar patterns but route to dead-end wallets. This creates noise in the transaction graph:

- **Decoy Ratio**: 0.3-0.5 (30-50% of transactions are decoys)
- **Decoy Amount Range**: Similar to real fragments
- **Decoy Timing**: Interlaced with real transactions

### 5. Path Randomization

Multiple routing strategies available:

| Strategy | Description | Privacy Level |
|----------|-------------|---------------|
| `LINEAR` | Simple A→B→C→D chain | ⭐⭐ |
| `RANDOM_TREE` | Tree structure with branches | ⭐⭐⭐ |
| `DIAMOND` | Converging/diverging pattern | ⭐⭐⭐⭐ |
| `MESH` | Full random graph | ⭐⭐⭐⭐⭐ |

### 6. Fee Obfuscation

Priority fees are randomized to prevent fingerprinting:

```typescript
const fee = baseFee + (Math.random() * feeNoiseRange);
```

---

## 📦 Installation

Clone the repository and install dependencies:

```bash
# Clone the repository
git clone https://github.com/oriz-protocol/relay.git
cd relay

# Install dependencies
npm install
# or
yarn install
# or
pnpm install

# Build the project
npm run build
```

### Local Development

```bash
# Run in development mode with watch
npm run dev

# Run tests
npm test

# Type check
npm run typecheck

# Lint
npm run lint
```

### Using in Your Project

To use in another project, you can link locally:

```bash
# In the relay protocol directory
npm link

# In your project directory
npm link @oriz/relay-protocol
```

Or install directly from the local path:

```bash
npm install /path/to/oriz-relay-protocol
```

---

## 🚀 Quick Start

```typescript
import { RelayProtocol, RelayConfig } from '@oriz/relay-protocol';
import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';

// Initialize
const connection = new Connection('https://api.mainnet-beta.solana.com');
const sourceWallet = Keypair.fromSecretKey(/* your key */);
const destinationPubkey = 'DESTINATION_PUBKEY';

// Configure protocol
const config: RelayConfig = {
  minHops: 5,
  maxHops: 7,
  minDelay: 5000,      // 5 seconds
  maxDelay: 120000,    // 2 minutes
  minFragments: 3,
  maxFragments: 7,
  decoyRatio: 0.3,
  hopStrategy: 'DIAMOND',
  enableDecoys: true,
  priorityFeeRange: [0.00001, 0.0001]
};

// Create relay instance
const relay = new RelayProtocol(connection, config);

// Execute privacy transfer
const result = await relay.transfer(
  sourceWallet,
  destinationPubkey,
  1.5 // SOL amount
);

console.log('Transfer complete:', {
  success: result.success,
  hops: result.metrics.totalHops,
  duration: result.metrics.totalDuration,
  signatures: result.signatures
});
```

---

## 🔧 Advanced Configuration

### Full Configuration Options

```typescript
interface RelayConfig {
  // Hop Configuration
  minHops: number;               // Min intermediate wallets (default: 3)
  maxHops: number;               // Max intermediate wallets (default: 5)
  hopStrategy: HopStrategy;      // Routing algorithm
  
  // Timing Configuration  
  minDelay: number;              // Min delay between txs (ms)
  maxDelay: number;              // Max delay between txs (ms)
  delayDistribution: 'UNIFORM' | 'POISSON' | 'EXPONENTIAL';
  
  // Amount Configuration
  minFragments: number;          // Min transaction splits
  maxFragments: number;          // Max transaction splits
  dustThreshold: number;         // Min fragment size (SOL)
  amountNoisePercent: number;    // ±% noise on amounts
  
  // Decoy Configuration
  enableDecoys: boolean;         // Enable fake transactions
  decoyRatio: number;            // Ratio of decoys to real txs
  decoyAmountRange: [number, number]; // Min/max decoy amounts
  
  // Fee Configuration
  priorityFeeRange: [number, number]; // Random fee range
  
  // Advanced
  convergencePoints: number;     // Number of aggregation nodes
  maxConcurrentTxs: number;      // Parallel transaction limit
  retryAttempts: number;         // Failed tx retry count
  confirmationLevel: 'processed' | 'confirmed' | 'finalized';
}
```

### Routing Strategies

#### LINEAR
Simple hop-to-hop chain. Lowest privacy but fastest.

```
Source → A → B → C → D → Destination
```

#### RANDOM_TREE
Branching structure with random merges.

```
Source ──┬── A ──┬── D ──┐
         │       └── E ──┼── Destination
         └── B ── F ─────┘
             └── C ── G ──┘
```

#### DIAMOND
Diamond pattern with controlled convergence/divergence points.

```
              ┌── C ──┐
Source → A ──┼── D ──┼── G → Destination
              └── E ──┘
              ┌── F ──┘
```

#### MESH
Full random connectivity. Maximum privacy, highest cost.

```
Source → [RANDOM GRAPH] → Destination
```

---

## 📊 Privacy Analysis

### Threat Model

The protocol protects against:

| Attack Vector | Mitigation |
|---------------|------------|
| **Transaction Graph Analysis** | Multi-hop + decoys + fragmentation |
| **Timing Correlation** | Random delays + Poisson timing |
| **Amount Correlation** | Noise injection + variable fragments |
| **Clustering Analysis** | Ephemeral wallets + path randomization |
| **Fee Fingerprinting** | Randomized priority fees |

### Entropy Metrics

The protocol calculates entropy at each stage:

```typescript
const metrics = relay.calculateEntropy();

console.log({
  pathEntropy: metrics.pathEntropy,         // Bits of path randomness
  timingEntropy: metrics.timingEntropy,     // Bits of timing randomness
  amountEntropy: metrics.amountEntropy,     // Bits of amount randomness
  totalEntropy: metrics.totalEntropy        // Combined privacy score
});
```

### Recommended Settings by Privacy Level

| Level | Hops | Fragments | Decoys | Est. Duration |
|-------|------|-----------|--------|---------------|
| **Basic** | 3 | 2-3 | Off | 30s-1min |
| **Standard** | 5 | 3-5 | 30% | 2-5min |
| **High** | 7 | 5-7 | 50% | 5-15min |
| **Maximum** | 10+ | 7-10 | 70% | 15-30min |

---

## 🔬 Technical Deep Dive

### Wallet Generation

All intermediate wallets are **ephemeral** - generated fresh for each relay operation and never reused:

```typescript
class WalletPool {
  private generateEphemeralWallet(): Keypair {
    // Generate cryptographically secure random keypair
    const keypair = Keypair.generate();
    
    // Zero out after use (automatic via garbage collection)
    return keypair;
  }
}
```

### Transaction Building

Each hop transaction is built with:

1. **Jito MEV Protection** (optional) - Prevent sandwich attacks
2. **Compute Budget** - Dynamic based on complexity
3. **Priority Fee** - Randomized within configured range
4. **Recent Blockhash** - Fresh for each transaction

```typescript
async function buildHopTransaction(
  from: Keypair,
  to: PublicKey,
  amount: number,
  config: RelayConfig
): Promise<VersionedTransaction> {
  const instructions = [];
  
  // 1. Compute budget instruction
  instructions.push(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 })
  );
  
  // 2. Randomized priority fee
  const priorityFee = randomInRange(
    config.priorityFeeRange[0],
    config.priorityFeeRange[1]
  );
  instructions.push(
    ComputeBudgetProgram.setComputeUnitPrice({ 
      microLamports: Math.floor(priorityFee * LAMPORTS_PER_SOL) 
    })
  );
  
  // 3. Transfer instruction
  instructions.push(
    SystemProgram.transfer({
      fromPubkey: from.publicKey,
      toPubkey: to,
      lamports: Math.floor(amount * LAMPORTS_PER_SOL)
    })
  );
  
  // Build versioned transaction
  const messageV0 = new TransactionMessage({
    payerKey: from.publicKey,
    recentBlockhash: await getRecentBlockhash(),
    instructions
  }).compileToV0Message();
  
  return new VersionedTransaction(messageV0);
}
```

### Delay Algorithm

```typescript
function calculateDelay(config: RelayConfig, hopIndex: number): number {
  const baseDelay = randomInRange(config.minDelay, config.maxDelay);
  
  switch (config.delayDistribution) {
    case 'POISSON':
      // Poisson-distributed delay
      const lambda = (config.minDelay + config.maxDelay) / 2;
      const poissonSample = -Math.log(1 - Math.random()) * lambda;
      return Math.min(baseDelay + poissonSample, config.maxDelay * 2);
      
    case 'EXPONENTIAL':
      // Exponential decay with noise
      const expFactor = Math.exp(-hopIndex / config.maxHops);
      return baseDelay * expFactor + randomNoise(baseDelay * 0.2);
      
    default: // UNIFORM
      return baseDelay;
  }
}
```

### Amount Splitting

```typescript
function splitAmount(
  total: number, 
  config: RelayConfig
): number[] {
  const numFragments = randomIntInRange(
    config.minFragments, 
    config.maxFragments
  );
  
  // Use Dirichlet distribution for random partition
  const alphas = Array(numFragments).fill(1);
  const samples = dirichletSample(alphas);
  
  // Scale to total and add noise
  let fragments = samples.map(s => {
    const base = s * total;
    const noise = base * config.amountNoisePercent * (Math.random() - 0.5) * 2;
    return Math.max(base + noise, config.dustThreshold);
  });
  
  // Normalize to ensure sum equals total
  const sum = fragments.reduce((a, b) => a + b, 0);
  fragments = fragments.map(f => (f / sum) * total);
  
  // Round to valid lamport amounts
  return fragments.map(f => Math.floor(f * LAMPORTS_PER_SOL) / LAMPORTS_PER_SOL);
}
```

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test suite
npm test -- --grep "obfuscation"
```

### Simulation Mode

Test without spending real SOL:

```typescript
const relay = new RelayProtocol(connection, config);
relay.setSimulationMode(true);

const result = await relay.transfer(source, dest, 1.0);
// Returns simulated results without actual transactions
```

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## ⚠️ Disclaimer

This protocol is provided for educational and legitimate privacy purposes only. Users are responsible for ensuring compliance with all applicable laws and regulations in their jurisdiction. The authors do not endorse or encourage any illegal activities.

---

## 🔗 Links

- [Oriz Platform](https://oriz.io)
- [Documentation](https://docs.oriz.io)
- [GitHub](https://github.com/oriz-protocol/relay)

---

<p align="center">
  <strong>Built with 🛡️ for privacy</strong>
</p>