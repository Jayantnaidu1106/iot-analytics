# IoT Analytics Frontend

Angular-based frontend application for IoT sensor data visualization.

## 🚀 Features

- ✅ Angular 17 with routing enabled
- ✅ HttpClient for API communication
- ✅ Chart.js integration ready
- ✅ Proxy configuration to backend API
- ✅ Dashboard component with sensor data table
- ✅ Responsive design
- ✅ Real-time data fetching

## 📦 Dependencies

- **Angular**: 17.0.0
- **Chart.js**: Latest
- **RxJS**: 7.8.0
- **TypeScript**: 5.2.2

## 🛠️ Setup

### Prerequisites
- Node.js 18+ installed
- Backend server running on `http://localhost:4000`

### Installation

```bash
cd frontend
npm install
```

## 🎯 Running the Application

### Development Server (with API Proxy)

```bash
npm start
```

This will:
- Start the Angular dev server on `http://localhost:4200`
- Proxy `/api/*` requests to `http://localhost:4000`
- Enable hot module replacement

### Development Server (without Proxy)

```bash
npm run start:no-proxy
```

### Build for Production

```bash
npm run build
```

Build artifacts will be stored in the `dist/` directory.

### Run Tests

```bash
npm test
```

## 📁 Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── dashboard/
│   │   │   ├── dashboard.component.ts
│   │   │   ├── dashboard.component.html
│   │   │   └── dashboard.component.css
│   │   ├── app-routing.module.ts
│   │   ├── app.component.ts
│   │   ├── app.component.html
│   │   ├── app.component.css
│   │   └── app.module.ts
│   ├── index.html
│   ├── main.ts
│   └── styles.css
├── proxy.conf.json
├── angular.json
├── package.json
└── tsconfig.json
```

## 🔌 API Proxy Configuration

The `proxy.conf.json` file configures the dev server to forward API requests:

```json
{
  "/api/*": {
    "target": "http://localhost:4000",
    "secure": false,
    "changeOrigin": true,
    "logLevel": "debug"
  }
}
```

This means:
- Frontend requests to `/api/sensors/recent` → `http://localhost:4000/api/sensors/recent`
- No CORS issues during development
- Seamless integration with backend

## 📊 Dashboard Features

The dashboard component currently displays:
- ✅ Recent sensor readings (last 10)
- ✅ Device ID
- ✅ Timestamp
- ✅ Temperature readings
- ✅ Humidity readings
- ✅ Loading states
- ✅ Error handling with retry

## 🎨 Styling

- Modern, clean UI with gradient header
- Responsive card-based layout
- Table with hover effects
- Loading and error states
- Mobile-friendly design

## 🔧 Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start dev server with API proxy |
| `npm run start:no-proxy` | Start dev server without proxy |
| `npm run build` | Build for production |
| `npm run watch` | Build and watch for changes |
| `npm test` | Run unit tests |
| `npm run ng` | Run Angular CLI commands |

## 📡 API Integration

The dashboard connects to these backend endpoints:

### GET /api/sensors/recent
Fetches recent sensor data with limit parameter.

```typescript
this.http.get<any>('/api/sensors/recent?limit=10').subscribe({
  next: (response) => {
    this.recentData = response.data;
  }
});
```

## 🎯 Next Steps

### Add Chart.js Visualization

1. Import Chart.js in component:
```typescript
import { Chart } from 'chart.js/auto';
```

2. Create chart in ngOnInit or ngAfterViewInit:
```typescript
const ctx = document.getElementById('myChart');
new Chart(ctx, {
  type: 'line',
  data: {
    labels: timestamps,
    datasets: [{
      label: 'Temperature',
      data: temperatures
    }]
  }
});
```

### Additional Features to Implement

- [ ] Line chart for temperature trends
- [ ] Bar chart for humidity comparison
- [ ] Device selection dropdown
- [ ] Date range picker
- [ ] Real-time updates with polling or WebSockets
- [ ] Export data to CSV
- [ ] Aggregation views (hourly/daily)
- [ ] Alert thresholds
- [ ] Dark mode toggle

## 🐛 Troubleshooting

### Port Already in Use
```bash
# Kill process on port 4200
# Windows PowerShell:
Get-Process -Id (Get-NetTCPConnection -LocalPort 4200).OwningProcess | Stop-Process
```

### Backend Not Running
Make sure the backend server is running:
```bash
cd ../backend
npm start
```

### Proxy Not Working
Check that:
1. `proxy.conf.json` exists in frontend root
2. Start script includes `--proxy-config proxy.conf.json`
3. Backend is running on port 4000

### CORS Errors
The proxy configuration should handle CORS. If you still see errors:
1. Restart the Angular dev server
2. Clear browser cache
3. Check backend CORS configuration

## 📚 Documentation

- [Angular Documentation](https://angular.io/docs)
- [Chart.js Documentation](https://www.chartjs.org/docs/)
- [RxJS Documentation](https://rxjs.dev/)

## 🤝 Development Workflow

1. Start backend: `cd backend && npm start`
2. Start frontend: `cd frontend && npm start`
3. Open browser: `http://localhost:4200`
4. Make changes - hot reload will update automatically

## 📝 Notes

- Angular dev server runs on port 4200 by default
- All API calls go through the proxy during development
- Production builds should configure API URL via environment files
- Chart.js is installed but not yet implemented in components

---

**Happy Coding!** 🚀
