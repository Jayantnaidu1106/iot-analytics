@echo off
echo ============================================
echo Test 1: Health Check
echo ============================================
curl -s http://localhost:4000/
echo.
echo.

echo ============================================
echo Test 2: POST Bulk Insert (100 documents)
echo ============================================
curl -s -X POST http://localhost:4000/api/sensors/bulk -H "Content-Type: application/json" -d "{\"data\":[{\"deviceId\":\"sensor-001\",\"ts\":\"2025-10-30T12:00:00Z\",\"metrics\":{\"temperature\":25.5,\"humidity\":60.2},\"eventId\":\"test-001\"},{\"deviceId\":\"sensor-002\",\"ts\":\"2025-10-30T12:01:00Z\",\"metrics\":{\"temperature\":26.3,\"humidity\":58.7},\"eventId\":\"test-002\"}]}"
echo.
echo.

echo ============================================
echo Test 3: GET Recent Sensors (limit=10)
echo ============================================
curl -s "http://localhost:4000/api/sensors/recent?limit=10"
echo.
echo.

echo ============================================
echo Test 4: GET Averages (hourly grouping)
echo ============================================
curl -s "http://localhost:4000/api/sensors/avg?from=2025-10-30T10:00:00Z&to=2025-10-30T16:00:00Z&group=hour"
echo.
echo.

echo ============================================
echo Test 5: GET By Device
echo ============================================
curl -s "http://localhost:4000/api/sensors/byDevice/sensor-001?limit=5"
echo.
echo.

echo ============================================
echo Tests Complete!
echo ============================================
