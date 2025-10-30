const express = require('express');
const router = express.Router();
const SensorData = require('../models/SensorData');

/**
 * POST /api/sensors/bulk
 * Bulk insert sensor data with idempotency support
 * Accepts array of sensor documents
 */
router.post('/bulk', async (req, res) => {
  try {
    const { data } = req.body;

    // Validation
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        message: 'Request body must contain a "data" array'
      });
    }

    if (data.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Data array cannot be empty'
      });
    }

    if (data.length > 10000) {
      return res.status(400).json({
        success: false,
        message: 'Maximum 10,000 documents allowed per bulk insert'
      });
    }

    // Validate each document has required fields
    const invalidDocs = data.filter(doc => !doc.deviceId || !doc.ts);
    if (invalidDocs.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'All documents must have deviceId and ts fields',
        invalidCount: invalidDocs.length
      });
    }

    // Insert with ordered: false to continue on duplicate key errors
    const result = await SensorData.insertMany(data, { 
      ordered: false,
      rawResult: true 
    });

    res.status(201).json({
      success: true,
      message: 'Bulk insert completed',
      insertedCount: result.insertedCount || data.length,
      totalDocuments: data.length
    });

  } catch (error) {
    // Handle duplicate key errors gracefully
    if (error.code === 11000 && error.writeErrors) {
      const insertedCount = error.insertedDocs ? error.insertedDocs.length : 0;
      const duplicateCount = error.writeErrors.length;
      
      return res.status(207).json({
        success: true,
        message: 'Partial bulk insert completed',
        insertedCount: insertedCount,
        duplicateCount: duplicateCount,
        totalDocuments: req.body.data.length
      });
    }

    console.error('Bulk insert error:', error);
    res.status(500).json({
      success: false,
      message: 'Error inserting sensor data',
      error: error.message
    });
  }
});

/**
 * GET /api/sensors/recent?limit=1000
 * Get recent sensor data sorted by timestamp descending
 */
router.get('/recent', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 1000;

    // Validation
    if (limit < 1) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be greater than 0'
      });
    }

    if (limit > 10000) {
      return res.status(400).json({
        success: false,
        message: 'Maximum limit is 10,000 documents'
      });
    }

    const data = await SensorData
      .find()
      .sort({ ts: -1 })
      .limit(limit)
      .lean()
      .exec();

    res.json({
      success: true,
      count: data.length,
      limit: limit,
      data: data
    });

  } catch (error) {
    console.error('Error fetching recent data:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching recent sensor data',
      error: error.message
    });
  }
});

/**
 * GET /api/sensors/avg?from=ISO&to=ISO&group=hour
 * Compute average temperature and humidity grouped by time bucket
 * Supports grouping by: minute, hour, day, week, month
 */
router.get('/avg', async (req, res) => {
  try {
    const { from, to, group = 'hour' } = req.query;

    // Validation
    if (!from || !to) {
      return res.status(400).json({
        success: false,
        message: 'Both "from" and "to" query parameters are required (ISO 8601 format)'
      });
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use ISO 8601 format (e.g., 2025-10-30T00:00:00Z)'
      });
    }

    if (fromDate >= toDate) {
      return res.status(400).json({
        success: false,
        message: '"from" date must be earlier than "to" date'
      });
    }

    // Validate group parameter
    const validGroups = ['minute', 'hour', 'day', 'week', 'month'];
    if (!validGroups.includes(group)) {
      return res.status(400).json({
        success: false,
        message: `Invalid group parameter. Must be one of: ${validGroups.join(', ')}`
      });
    }

    // Build aggregation pipeline
    const pipeline = [
      // Filter by date range
      {
        $match: {
          ts: {
            $gte: fromDate,
            $lte: toDate
          }
        }
      },
      // Group by time bucket using $dateTrunc
      {
        $group: {
          _id: {
            $dateTrunc: {
              date: '$ts',
              unit: group,
              binSize: 1
            }
          },
          avgTemperature: { $avg: '$metrics.temperature' },
          avgHumidity: { $avg: '$metrics.humidity' },
          minTemperature: { $min: '$metrics.temperature' },
          maxTemperature: { $max: '$metrics.temperature' },
          minHumidity: { $min: '$metrics.humidity' },
          maxHumidity: { $max: '$metrics.humidity' },
          count: { $sum: 1 },
          devices: { $addToSet: '$deviceId' }
        }
      },
      // Sort by time bucket
      {
        $sort: { _id: 1 }
      },
      // Format output
      {
        $project: {
          _id: 0,
          timeBucket: '$_id',
          avgTemperature: { $round: ['$avgTemperature', 2] },
          avgHumidity: { $round: ['$avgHumidity', 2] },
          minTemperature: { $round: ['$minTemperature', 2] },
          maxTemperature: { $round: ['$maxTemperature', 2] },
          minHumidity: { $round: ['$minHumidity', 2] },
          maxHumidity: { $round: ['$maxHumidity', 2] },
          dataPoints: '$count',
          deviceCount: { $size: '$devices' }
        }
      }
    ];

    const results = await SensorData.aggregate(pipeline).exec();

    res.json({
      success: true,
      query: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
        group: group
      },
      count: results.length,
      data: results
    });

  } catch (error) {
    console.error('Error computing averages:', error);
    res.status(500).json({
      success: false,
      message: 'Error computing sensor data averages',
      error: error.message
    });
  }
});

/**
 * GET /api/sensors/byDevice/:deviceId?from=&to=&limit=
 * Get sensor data filtered by deviceId and optional time range
 */
router.get('/byDevice/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { from, to, limit = 1000 } = req.query;

    // Validation
    if (!deviceId || deviceId.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'deviceId parameter is required'
      });
    }

    const parsedLimit = parseInt(limit);
    if (parsedLimit < 1 || parsedLimit > 10000) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be between 1 and 10,000'
      });
    }

    // Build query
    const query = { deviceId: deviceId.trim() };

    // Add time range if provided
    if (from || to) {
      query.ts = {};
      
      if (from) {
        const fromDate = new Date(from);
        if (isNaN(fromDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid "from" date format. Use ISO 8601 format'
          });
        }
        query.ts.$gte = fromDate;
      }

      if (to) {
        const toDate = new Date(to);
        if (isNaN(toDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid "to" date format. Use ISO 8601 format'
          });
        }
        query.ts.$lte = toDate;
      }

      // Validate date range
      if (query.ts.$gte && query.ts.$lte && query.ts.$gte >= query.ts.$lte) {
        return res.status(400).json({
          success: false,
          message: '"from" date must be earlier than "to" date'
        });
      }
    }

    // Execute query
    const data = await SensorData
      .find(query)
      .sort({ ts: -1 })
      .limit(parsedLimit)
      .lean()
      .exec();

    // Get total count for pagination info
    const totalCount = await SensorData.countDocuments(query);

    res.json({
      success: true,
      deviceId: deviceId,
      query: {
        from: from ? new Date(from).toISOString() : null,
        to: to ? new Date(to).toISOString() : null,
        limit: parsedLimit
      },
      count: data.length,
      totalCount: totalCount,
      hasMore: totalCount > data.length,
      data: data
    });

  } catch (error) {
    console.error('Error fetching device data:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sensor data for device',
      error: error.message
    });
  }
});

/**
 * GET /api/sensors/devices
 * Get list of distinct device IDs
 */
router.get('/devices', async (req, res) => {
  try {
    const devices = await SensorData.distinct('deviceId').exec();
    
    res.json({
      success: true,
      count: devices.length,
      devices: devices.sort()
    });

  } catch (error) {
    console.error('Error fetching devices:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching device list',
      error: error.message
    });
  }
});

module.exports = router;
