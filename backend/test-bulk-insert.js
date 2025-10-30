const https = require('http');

// Generate 100 sample documents
function generateSampleData(count) {
  const data = [];
  const now = Date.now();
  
  for (let i = 0; i < count; i++) {
    data.push({
      deviceId: `sensor-${String(i % 10).padStart(3, '0')}`,
      ts: new Date(now - i * 60000).toISOString(), // 1 minute intervals
      metrics: {
        temperature: parseFloat((Math.random() * 40).toFixed(2)),
        humidity: parseFloat((Math.random() * 100).toFixed(2))
      },
      eventId: `test-event-${Date.now()}-${i}`
    });
  }
  
  return data;
}

// POST bulk data
function postBulkData(data) {
  const payload = JSON.stringify({ data });
  
  const options = {
    hostname: 'localhost',
    port: 4000,
    path: '/api/sensors/bulk',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: JSON.parse(responseData)
        });
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    req.write(payload);
    req.end();
  });
}

// Main execution
async function main() {
  console.log('📊 Generating 100 sample sensor documents...\n');
  const sampleData = generateSampleData(100);
  
  console.log('Sample document (first one):');
  console.log(JSON.stringify(sampleData[0], null, 2));
  console.log('\n📤 Posting to /api/sensors/bulk...\n');
  
  try {
    const response = await postBulkData(sampleData);
    console.log(`Status Code: ${response.statusCode}`);
    console.log('Response Body:');
    console.log(JSON.stringify(response.body, null, 2));
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
