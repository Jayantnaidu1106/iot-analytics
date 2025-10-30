const mongoose = require('mongoose');

/**
 * SensorData Schema
 * 
 * NOTE: For production, consider converting this to a MongoDB Time-Series Collection
 * for better performance and automatic data management.
 * 
 * To create a time-series collection, use the following MongoDB command:
 * 
 * db.createCollection("sensordatas", {
 *   timeseries: {
 *     timeField: "ts",
 *     metaField: "deviceId",
 *     granularity: "seconds"
 *   }
 * })
 * 
 * Time-series collections are optimized for time-stamped data and provide:
 * - Automatic data compression
 * - Efficient storage
 * - Better query performance for time-range queries
 * - Automatic TTL (Time To Live) management
 */

const sensorDataSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: [true, 'Device ID is required'],
    index: true,
    trim: true
  },
  ts: {
    type: Date,
    required: [true, 'Timestamp is required'],
    index: true,
    default: Date.now
  },
  metrics: {
    temperature: {
      type: Number,
      min: [-273.15, 'Temperature cannot be below absolute zero'],
      max: [1000, 'Temperature value too high']
    },
    humidity: {
      type: Number,
      min: [0, 'Humidity cannot be negative'],
      max: [100, 'Humidity cannot exceed 100%']
    }
  },
  eventId: {
    type: String,
    required: false,
    unique: false,
    trim: true
  }
}, {
  timestamps: true,  // Adds createdAt and updatedAt fields
  collection: 'sensordatas'
});

// Compound index for efficient queries by device and time range
sensorDataSchema.index({ deviceId: 1, ts: -1 });

// Index for eventId to support idempotency checks (sparse to ignore null values)
sensorDataSchema.index({ eventId: 1 }, { sparse: true });

// Virtual for formatted timestamp
sensorDataSchema.virtual('formattedTs').get(function() {
  return this.ts.toISOString();
});

// Instance method to check if data is recent (within last 5 minutes)
sensorDataSchema.methods.isRecent = function() {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return this.ts >= fiveMinutesAgo;
};

// Static method to find recent data for a device
sensorDataSchema.statics.findRecentByDevice = function(deviceId, minutes = 60) {
  const timeAgo = new Date(Date.now() - minutes * 60 * 1000);
  return this.find({
    deviceId: deviceId,
    ts: { $gte: timeAgo }
  }).sort({ ts: -1 });
};

// Pre-save middleware to validate metrics
sensorDataSchema.pre('save', function(next) {
  if (!this.metrics.temperature && !this.metrics.humidity) {
    next(new Error('At least one metric (temperature or humidity) must be provided'));
  }
  next();
});

const SensorData = mongoose.model('SensorData', sensorDataSchema);

module.exports = SensorData;
