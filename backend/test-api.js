// Simple test script for API endpoints
const http = require('http');

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 4000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (body) {
      const payload = JSON.stringify(body);
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            body: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            body: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('='.repeat(70));
  console.log('🧪 IoT Analytics API Tests');
  console.log('='.repeat(70));
  console.log('');

  // Test 1: Health Check
  console.log('Test 0: Health Check');
  console.log('-'.repeat(70));
  try {
    const health = await makeRequest('GET', '/');
    console.log(`Status: ${health.statusCode}`);
    console.log('Response:', JSON.stringify(health.body, null, 2));
    console.log('');
  } catch (err) {
    console.error('❌ Error:', err.message);
  }

  // Test 1: Bulk Insert
  console.log('Test 1: POST /api/sensors/bulk (100 documents)');
  console.log('-'.repeat(70));
  
  const now = Date.now();
  const sampleData = [];
  for (let i = 0; i < 100; i++) {
    sampleData.push({
      deviceId: `sensor-${String(i % 10).padStart(3, '0')}`,
      ts: new Date(now - i * 60000).toISOString(),
      metrics: {
        temperature: parseFloat((Math.random() * 40).toFixed(2)),
        humidity: parseFloat((Math.random() * 100).toFixed(2))
      },
      eventId: `test-${now}-${i}`
    });
  }

  try {
    const bulkResult = await makeRequest('POST', '/api/sensors/bulk', { data: sampleData });
    console.log(`Status: ${bulkResult.statusCode}`);
    console.log('Response:', JSON.stringify(bulkResult.body, null, 2));
    console.log('');
  } catch (err) {
    console.error('❌ Error:', err.message);
  }

  // Wait a moment
  await new Promise(resolve => setTimeout(resolve, 500));

  // Test 2: Get Recent
  console.log('Test 2: GET /api/sensors/recent?limit=10');
  console.log('-'.repeat(70));
  try {
    const recent = await makeRequest('GET', '/api/sensors/recent?limit=10');
    console.log(`Status: ${recent.statusCode}`);
    console.log('Response:', JSON.stringify(recent.body, null, 2));
    console.log('');
  } catch (err) {
    console.error('❌ Error:', err.message);
  }

  // Test 3: Get Averages
  console.log('Test 3: GET /api/sensors/avg with time range and grouping');
  console.log('-'.repeat(70));
  
  const toDate = new Date();
  const fromDate = new Date(toDate.getTime() - 2 * 60 * 60 * 1000); // 2 hours ago
  
  const avgPath = `/api/sensors/avg?from=${fromDate.toISOString()}&to=${toDate.toISOString()}&group=hour`;
  console.log(`Path: ${avgPath}`);
  console.log('');
  
  try {
    const avg = await makeRequest('GET', avgPath);
    console.log(`Status: ${avg.statusCode}`);
    console.log('Response:', JSON.stringify(avg.body, null, 2));
    console.log('');
  } catch (err) {
    console.error('❌ Error:', err.message);
  }

  // Test 4: Get by Device
  console.log('Test 4: GET /api/sensors/byDevice/sensor-000?limit=5');
  console.log('-'.repeat(70));
  try {
    const byDevice = await makeRequest('GET', '/api/sensors/byDevice/sensor-000?limit=5');
    console.log(`Status: ${byDevice.statusCode}`);
    console.log('Response:', JSON.stringify(byDevice.body, null, 2));
    console.log('');
  } catch (err) {
    console.error('❌ Error:', err.message);
  }

  console.log('='.repeat(70));
  console.log('✅ All tests completed!');
  console.log('='.repeat(70));
}

runTests().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
