/**
 * Oriz Relay Protocol - Basic Usage Examples
 * 
 * Run with: npx ts-node examples/basic-usage.ts
 */

import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import {
  RelayProtocol,
  createRelay,
  quickRelay,
  createEntropyCalculator,
  createTimingOracle,
  createDecoyMixer,
  formatEntropyReport,
  quickEntropyEstimate,
} from '../src';

// ============================================================================
// Configuration
// ============================================================================

const RPC_ENDPOINT = 'https://api.mainnet-beta.solana.com';
// OR use your own RPC:
// const RPC_ENDPOINT = 'https://mainnet.helius-rpc.com/?api-key=YOUR_API_KEY';

// ============================================================================
// Example 1: Basic Transfer with Quick Relay
// ============================================================================

async function example1_quickRelay() {
  console.log('\n═══ Example 1: Quick Relay ═══\n');
  
  const connection = new Connection(RPC_ENDPOINT);
  
  // Generate test keypairs (in production, use your actual wallet)
  const sourceWallet = Keypair.generate();
  const destinationPubkey = Keypair.generate().publicKey.toBase58();
  
  console.log('Source wallet:', sourceWallet.publicKey.toBase58());
  console.log('Destination:', destinationPubkey);
  console.log('Amount: 1.0 SOL');
  console.log('Privacy level: standard');
  
  // Execute relay with "standard" privacy level
  // Privacy levels: 'basic', 'standard', 'high', 'maximum'
  const result = await quickRelay(
    connection,
    sourceWallet,
    destinationPubkey,
    1.0, // SOL amount
    'standard'
  );
  
  console.log('\nResult:', {
    success: result.success,
    totalHops: result.metrics.totalHops,
    totalFragments: result.metrics.totalFragments,
    totalDuration: `${result.metrics.totalDuration}ms`,
    privacyEntropy: result.metrics.totalEntropy.toFixed(2),
    signatures: result.signatures.length,
  });
}

// ============================================================================
// Example 2: Custom Configuration
// ============================================================================

async function example2_customConfig() {
  console.log('\n═══ Example 2: Custom Configuration ═══\n');
  
  const connection = new Connection(RPC_ENDPOINT);
  
  // Create relay with custom settings
  const relay = createRelay(connection, {
    // Routing configuration
    minHops: 7,
    maxHops: 10,
    hopStrategy: 'DIAMOND', // 'LINEAR', 'RANDOM_TREE', 'DIAMOND', 'MESH'
    
    // Timing configuration
    minDelay: 10000,    // 10 seconds
    maxDelay: 60000,    // 1 minute
    delayDistribution: 'POISSON', // 'UNIFORM', 'POISSON', 'EXPONENTIAL'
    
    // Amount fragmentation
    minFragments: 5,
    maxFragments: 8,
    dustThreshold: 0.005, // Minimum fragment size (SOL)
    amountNoisePercent: 0.1, // ±10% noise on amounts
    
    // Decoy transactions (creates noise)
    enableDecoys: true,
    decoyRatio: 0.4, // 40% of transactions are decoys
    decoyAmountRange: [0.01, 0.05],
    
    // Transaction fees
    priorityFeeRange: [0.00001, 0.0001],
    
    // Advanced
    confirmationLevel: 'confirmed',
    retryAttempts: 3,
  });
  
  // Enable simulation mode (no actual transactions)
  relay.setSimulationMode(true);
  
  // Set up progress tracking
  relay.onProgress((step) => {
    console.log(`[${step.progress}%] ${step.description}`);
  });
  
  // Execute transfer
  const sourceWallet = Keypair.generate();
  const destinationPubkey = Keypair.generate().publicKey.toBase58();
  
  const result = await relay.transfer(
    sourceWallet,
    destinationPubkey,
    2.5 // SOL
  );
  
  console.log('\nTransfer Result:', result);
}

// ============================================================================
// Example 3: Entropy Analysis
// ============================================================================

async function example3_entropyAnalysis() {
  console.log('\n═══ Example 3: Entropy Analysis ═══\n');
  
  const calculator = createEntropyCalculator();
  
  // Estimate entropy for different configurations
  const configs = [
    { name: 'Basic', hops: 3, fragments: 2, decoyRatio: 0 },
    { name: 'Standard', hops: 5, fragments: 4, decoyRatio: 0.3 },
    { name: 'High', hops: 7, fragments: 6, decoyRatio: 0.5 },
    { name: 'Maximum', hops: 10, fragments: 8, decoyRatio: 0.7 },
  ];
  
  console.log('Privacy Level Comparison:\n');
  
  for (const config of configs) {
    const metrics = calculator.estimateEntropy({
      hops: config.hops,
      fragments: config.fragments,
      decoyRatio: config.decoyRatio,
    });
    
    console.log(`${config.name}:`);
    console.log(`  Score: ${metrics.privacyScore}/100 (${metrics.privacyLevel})`);
    console.log(`  Total Entropy: ${metrics.totalEntropy.toFixed(2)} bits`);
    console.log('');
  }
  
  // Generate detailed report for high privacy config
  const highPrivacyMetrics = calculator.estimateEntropy({
    hops: 7,
    fragments: 6,
    decoyRatio: 0.5,
    minDelay: 10000,
    maxDelay: 60000,
  });
  
  console.log('\nDetailed Report for High Privacy:\n');
  console.log(formatEntropyReport(highPrivacyMetrics));
  
  // Get recommendations
  const recommendations = calculator.getRecommendations(highPrivacyMetrics);
  if (recommendations.length > 0) {
    console.log('\nRecommendations:');
    recommendations.forEach((rec, i) => {
      console.log(`  ${i + 1}. ${rec}`);
    });
  }
}

// ============================================================================
// Example 4: Timing Oracle
// ============================================================================

async function example4_timingOracle() {
  console.log('\n═══ Example 4: Timing Oracle ═══\n');
  
  // Create timing oracle with Poisson distribution
  const oracle = createTimingOracle({
    minDelay: 5000,
    maxDelay: 30000,
    distribution: 'POISSON',
    enableJitter: true,
    jitterPercent: 0.15,
    burstProbability: 0.1, // 10% chance of quick burst
  });
  
  // Generate single delays
  console.log('Individual Delays:');
  for (let i = 0; i < 5; i++) {
    const result = oracle.generateDelay(i);
    console.log(`  Hop ${i + 1}: ${(result.delay / 1000).toFixed(1)}s` +
      (result.isBurst ? ' (BURST)' : '') +
      ` [entropy: ${result.entropy.toFixed(2)}]`);
  }
  
  oracle.reset();
  
  // Generate a full schedule
  console.log('\nGenerated Schedule (10 transactions):');
  const schedule = oracle.generateSchedule(10, true);
  
  schedule.delays.forEach((delay, i) => {
    console.log(`  TX ${i + 1}: ${(delay / 1000).toFixed(1)}s`);
  });
  
  console.log(`\nSchedule Stats:`);
  console.log(`  Total Duration: ${(schedule.totalDuration / 1000).toFixed(1)}s`);
  console.log(`  Average Delay: ${(schedule.averageDelay / 1000).toFixed(1)}s`);
  console.log(`  Entropy: ${schedule.entropy.toFixed(2)}`);
}

// ============================================================================
// Example 5: Decoy Mixer
// ============================================================================

async function example5_decoyMixer() {
  console.log('\n═══ Example 5: Decoy Mixer ═══\n');
  
  const mixer = createDecoyMixer({
    decoyRatio: 0.4,
    minAmount: 0.01,
    maxAmount: 0.1,
    mimicTiming: true,
    decoyHops: 2,
  });
  
  // Generate decoys that mimic a real transaction
  const realAmount = 0.5; // SOL
  const realDelay = 15000; // 15 seconds
  
  const decoyChain = mixer.generateDecoys(realAmount, realDelay, 3);
  
  console.log(`Generated ${decoyChain.transactions.length} decoy transactions:\n`);
  
  decoyChain.transactions.forEach((decoy, i) => {
    console.log(`Decoy ${i + 1}:`);
    console.log(`  Amount: ${decoy.amount.toFixed(4)} SOL`);
    console.log(`  Delay: ${(decoy.delay / 1000).toFixed(1)}s`);
    console.log(`  Terminal: ${decoy.isTerminal}`);
    console.log('');
  });
  
  console.log(`Total decoy amount: ${decoyChain.totalAmount.toFixed(4)} SOL`);
  console.log(`Estimated duration: ${(decoyChain.estimatedDuration / 1000).toFixed(1)}s`);
  
  const stats = mixer.getStats();
  console.log('\nMixer Stats:', stats);
}

// ============================================================================
// Example 6: Full Production Flow
// ============================================================================

async function example6_productionFlow() {
  console.log('\n═══ Example 6: Production Flow ═══\n');
  
  // This example shows a complete privacy transfer flow
  
  const connection = new Connection(RPC_ENDPOINT);
  
  // 1. First, estimate the privacy level you want
  console.log('Step 1: Privacy Estimation');
  const estimate = quickEntropyEstimate(7, 5, 0.4);
  console.log(`  Estimated privacy: ${estimate.score}/100 (${estimate.level})\n`);
  
  // 2. Create the relay with appropriate settings
  console.log('Step 2: Create Relay');
  const relay = new RelayProtocol(connection, {
    minHops: 7,
    maxHops: 7,
    minFragments: 5,
    maxFragments: 5,
    hopStrategy: 'DIAMOND',
    enableDecoys: true,
    decoyRatio: 0.4,
    minDelay: 10000,
    maxDelay: 45000,
  });
  
  // Enable simulation for this demo
  relay.setSimulationMode(true);
  
  // 3. Set up progress monitoring
  console.log('Step 3: Configure Progress Monitoring');
  relay.onProgress((step) => {
    const bar = '█'.repeat(Math.floor(step.progress / 5)) + 
                '░'.repeat(20 - Math.floor(step.progress / 5));
    process.stdout.write(`\r  [${bar}] ${step.progress}% - ${step.description}`);
  });
  
  // 4. Execute the transfer
  console.log('\nStep 4: Execute Transfer\n');
  const sourceWallet = Keypair.generate();
  const destination = Keypair.generate().publicKey.toBase58();
  
  const startTime = Date.now();
  const result = await relay.transfer(sourceWallet, destination, 5.0);
  const duration = Date.now() - startTime;
  
  console.log('\n\nStep 5: Results\n');
  console.log('═══════════════════════════════════════');
  console.log('         TRANSFER COMPLETE             ');
  console.log('═══════════════════════════════════════');
  console.log(`  Status: ${result.success ? '✅ SUCCESS' : '❌ FAILED'}`);
  console.log(`  Actual Duration: ${(duration / 1000).toFixed(1)}s`);
  console.log(`  Total Hops: ${result.metrics.totalHops}`);
  console.log(`  Fragments: ${result.metrics.totalFragments}`);
  console.log(`  Decoys: ${result.metrics.totalDecoys}`);
  console.log(`  Transaction Count: ${result.signatures.length}`);
  console.log('');
  console.log('  Privacy Metrics:');
  console.log(`    Path Entropy:   ${result.metrics.pathEntropy.toFixed(2)} bits`);
  console.log(`    Timing Entropy: ${result.metrics.timingEntropy.toFixed(2)} bits`);
  console.log(`    Amount Entropy: ${result.metrics.amountEntropy.toFixed(2)} bits`);
  console.log(`    Total Entropy:  ${result.metrics.totalEntropy.toFixed(2)} bits`);
  console.log('═══════════════════════════════════════');
}

// ============================================================================
// Run Examples
// ============================================================================

async function main() {
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║       ORIZ RELAY PROTOCOL - USAGE EXAMPLES                ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  
  // Run examples
  // await example1_quickRelay();
  // await example2_customConfig();
  await example3_entropyAnalysis();
  await example4_timingOracle();
  await example5_decoyMixer();
  await example6_productionFlow();
  
  console.log('\n✅ All examples completed!\n');
}

// Execute
main().catch(console.error);