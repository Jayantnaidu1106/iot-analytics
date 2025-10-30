#!/usr/bin/env node

/**
 * Data Generation Script for IoT Analytics
 * Generates bulk sensor data for testing and development
 * 
 * Usage:
 *   node scripts/generateData.js --count=1000000
 *   node scripts/generateData.js --count=100000 --batch=1000
 *   GENERATE_COUNT=500000 node scripts/generateData.js
 */

const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
require('dotenv').config();

const SensorData = require('../models/SensorData');
const connectDB = require('../utils/db');

// Configuration
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE) || 5000;
const DEFAULT_COUNT = 10000;

/**
 * Parse command line arguments
 * @returns {Object} Configuration object
 */
function parseArgs() {
  const args = process.argv.slice(2);
  let count = parseInt(process.env.GENERATE_COUNT) || DEFAULT_COUNT;
  let batchSize = BATCH_SIZE;

  args.forEach(arg => {
    if (arg.startsWith('--count=')) {
      count = parseInt(arg.split('=')[1]);
    }
    if (arg.startsWith('--batch=')) {
      batchSize = parseInt(arg.split('=')[1]);
    }
  });

  return { count, batchSize };
}

/**
 * Generate random number between min and max
 * @param {number} min 
 * @param {number} max 
 * @returns {number}
 */
function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * Generate a single sensor data document
 * @param {number} index 
 * @param {number} baseTimestamp 
 * @returns {Object}
 */
function generateDocument(index, baseTimestamp) {
  const deviceId = `dev-${String(index % 100).padStart(3, '0')}`;
  const timestamp = new Date(baseTimestamp - index * 1000); // 1 second intervals going back in time
  
  return {
    deviceId: deviceId,
    ts: timestamp,
    metrics: {
      temperature: parseFloat(randomFloat(0, 40).toFixed(2)),
      humidity: parseFloat(randomFloat(0, 100).toFixed(2))
    },
    eventId: randomUUID()
  };
}

/**
 * Generate batch of documents
 * @param {number} startIndex 
 * @param {number} batchSize 
 * @param {number} baseTimestamp 
 * @returns {Array}
 */
function generateBatch(startIndex, batchSize, baseTimestamp) {
  const batch = [];
  for (let i = 0; i < batchSize; i++) {
    batch.push(generateDocument(startIndex + i, baseTimestamp));
  }
  return batch;
}

/**
 * Format number with commas
 * @param {number} num 
 * @returns {string}
 */
function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Format bytes to human readable
 * @param {number} bytes 
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Calculate and display progress
 * @param {number} inserted 
 * @param {number} total 
 * @param {number} startTime 
 */
function displayProgress(inserted, total, startTime) {
  const elapsed = (Date.now() - startTime) / 1000;
  const rate = inserted / elapsed;
  const remaining = (total - inserted) / rate;
  const percentage = ((inserted / total) * 100).toFixed(2);

  console.log(
    `📊 Progress: ${formatNumber(inserted)}/${formatNumber(total)} (${percentage}%) | ` +
    `⚡ ${Math.round(rate)} docs/sec | ` +
    `⏱️  Elapsed: ${elapsed.toFixed(1)}s | ` +
    `⏳ Est. remaining: ${remaining.toFixed(1)}s`
  );
}

/**
 * Main data generation function
 */
async function generateData() {
  const config = parseArgs();
  const { count, batchSize } = config;

  console.log('='.repeat(70));
  console.log('🚀 IoT Analytics - Sensor Data Generator');
  console.log('='.repeat(70));
  console.log(`📝 Total documents to generate: ${formatNumber(count)}`);
  console.log(`📦 Batch size: ${formatNumber(batchSize)}`);
  console.log(`🗄️  Database: ${process.env.MONGODB_URI}`);
  console.log('='.repeat(70));
  console.log('');

  const startTime = Date.now();
  const baseTimestamp = Date.now();
  let totalInserted = 0;
  let totalBatches = 0;

  try {
    // Connect to database
    console.log('🔌 Connecting to MongoDB...');
    await connectDB();
    console.log('✅ Connected to MongoDB\n');

    const numBatches = Math.ceil(count / batchSize);

    for (let batchNum = 0; batchNum < numBatches; batchNum++) {
      const startIndex = batchNum * batchSize;
      const currentBatchSize = Math.min(batchSize, count - startIndex);
      
      // Generate batch
      const batch = generateBatch(startIndex, currentBatchSize, baseTimestamp);
      
      // Insert batch
      try {
        await SensorData.insertMany(batch, { ordered: false });
        totalInserted += currentBatchSize;
        totalBatches++;
        
        // Display progress every batch
        displayProgress(totalInserted, count, startTime);
        
      } catch (error) {
        // Handle partial insertions
        if (error.writeErrors) {
          const inserted = currentBatchSize - error.writeErrors.length;
          totalInserted += inserted;
          console.log(`⚠️  Batch ${batchNum + 1}: ${inserted}/${currentBatchSize} inserted (${error.writeErrors.length} duplicates)`);
        } else {
          console.error(`❌ Error in batch ${batchNum + 1}:`, error.message);
          throw error;
        }
      }
    }

    // Calculate final statistics
    const totalTime = (Date.now() - startTime) / 1000;
    const avgRate = totalInserted / totalTime;
    const estimatedSize = totalInserted * 200; // Rough estimate: 200 bytes per document

    console.log('\n' + '='.repeat(70));
    console.log('✅ Data Generation Complete!');
    console.log('='.repeat(70));
    console.log(`📊 Summary:`);
    console.log(`   - Total documents inserted: ${formatNumber(totalInserted)}`);
    console.log(`   - Total batches: ${formatNumber(totalBatches)}`);
    console.log(`   - Batch size: ${formatNumber(batchSize)}`);
    console.log(`   - Unique devices: 100 (dev-000 to dev-099)`);
    console.log(`   - Time span: ${Math.round((count * 1000) / 86400000)} days of data`);
    console.log(``);
    console.log(`⚡ Performance:`);
    console.log(`   - Total time: ${totalTime.toFixed(2)} seconds`);
    console.log(`   - Average rate: ${Math.round(avgRate)} documents/second`);
    console.log(`   - Estimated data size: ${formatBytes(estimatedSize)}`);
    console.log(``);
    console.log(`📈 Database Stats:`);
    
    // Get collection stats
    const stats = await mongoose.connection.db.collection('sensordatas').stats();
    console.log(`   - Total documents in collection: ${formatNumber(stats.count)}`);
    console.log(`   - Storage size: ${formatBytes(stats.storageSize)}`);
    console.log(`   - Index size: ${formatBytes(stats.totalIndexSize)}`);
    console.log(`   - Average document size: ${stats.avgObjSize} bytes`);
    
    console.log('='.repeat(70));
    console.log('');

  } catch (error) {
    console.error('\n❌ Error during data generation:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    // Close database connection
    console.log('🔌 Closing database connection...');
    await mongoose.connection.close();
    console.log('✅ Connection closed');
    process.exit(0);
  }
}

// Handle interruption
process.on('SIGINT', async () => {
  console.log('\n\n⚠️  Process interrupted by user');
  console.log('🔌 Closing database connection...');
  await mongoose.connection.close();
  console.log('✅ Connection closed');
  process.exit(0);
});

// Run the script
if (require.main === module) {
  generateData().catch(error => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { generateDocument, generateBatch };
