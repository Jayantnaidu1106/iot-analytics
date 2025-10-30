import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { DashboardService, AggregationBucket } from './dashboard.service';

// Register Chart.js components
Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('tempChart', { static: false }) tempChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('humidityChart', { static: false }) humidityChartRef!: ElementRef<HTMLCanvasElement>;

  // Charts
  private tempChart: Chart | null = null;
  private humidityChart: Chart | null = null;

  // Data
  devices: string[] = [];
  selectedDevice: string = 'all';
  aggregationData: AggregationBucket[] = [];

  // State
  loading = false;
  error: string = '';
  
  // Date range (default: last 24 hours)
  fromDate: string = '';
  toDate: string = '';
  groupBy: string = 'hour';

  constructor(private dashboardService: DashboardService) {
    // Set default date range (last 24 hours)
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    this.toDate = now.toISOString();
    this.fromDate = yesterday.toISOString();
  }

  ngOnInit(): void {
    this.loadDeviceList();
    this.loadData();
  }

  ngAfterViewInit(): void {
    // Charts will be initialized in loadData after data is fetched
  }

  ngOnDestroy(): void {
    // Cleanup charts
    if (this.tempChart) {
      this.tempChart.destroy();
    }
    if (this.humidityChart) {
      this.humidityChart.destroy();
    }
  }

  /**
   * Load list of available devices
   */
  loadDeviceList(): void {
    this.dashboardService.getDevices().subscribe({
      next: (response) => {
        this.devices = response.devices || [];
      },
      error: (err) => {
        console.error('Error loading devices:', err);
      }
    });
  }

  /**
   * Load aggregated sensor data
   */
  loadData(): void {
    this.loading = true;
    this.error = '';

    this.dashboardService.getAvg(this.fromDate, this.toDate, this.groupBy).subscribe({
      next: (response) => {
        this.aggregationData = response.data || [];
        this.loading = false;
        this.renderCharts();
      },
      error: (err) => {
        this.error = 'Failed to load sensor data. Please try again.';
        this.loading = false;
        console.error('Error loading data:', err);
      }
    });
  }

  /**
   * Refresh data
   */
  refresh(): void {
    this.loadData();
  }

  /**
   * Handle device filter change
   */
  onDeviceChange(): void {
    if (this.selectedDevice === 'all') {
      this.loadData();
    } else {
      this.loadDeviceSpecificData();
    }
  }

  /**
   * Load data for specific device
   */
  private loadDeviceSpecificData(): void {
    this.loading = true;
    this.error = '';

    this.dashboardService.getByDevice(
      this.selectedDevice,
      this.fromDate,
      this.toDate,
      1000
    ).subscribe({
      next: (response) => {
        // Convert device-specific data to aggregation buckets
        this.aggregationData = this.convertToAggregationBuckets(response.data);
        this.loading = false;
        this.renderCharts();
      },
      error: (err) => {
        this.error = 'Failed to load device data. Please try again.';
        this.loading = false;
        console.error('Error loading device data:', err);
      }
    });
  }

  /**
   * Convert device readings to aggregation buckets for charting
   */
  private convertToAggregationBuckets(readings: any[]): AggregationBucket[] {
    // Group readings by hour
    const grouped = new Map<string, any[]>();
    
    readings.forEach(reading => {
      const date = new Date(reading.ts);
      const hourBucket = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), 0, 0, 0);
      const key = hourBucket.toISOString();
      
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(reading);
    });

    // Calculate averages for each bucket
    const buckets: AggregationBucket[] = [];
    grouped.forEach((readings, timeBucket) => {
      const temps = readings.map(r => r.metrics?.temperature).filter(t => t != null);
      const humids = readings.map(r => r.metrics?.humidity).filter(h => h != null);

      buckets.push({
        timeBucket,
        avgTemperature: temps.length > 0 ? temps.reduce((a, b) => a + b, 0) / temps.length : 0,
        avgHumidity: humids.length > 0 ? humids.reduce((a, b) => a + b, 0) / humids.length : 0,
        minTemperature: temps.length > 0 ? Math.min(...temps) : 0,
        maxTemperature: temps.length > 0 ? Math.max(...temps) : 0,
        minHumidity: humids.length > 0 ? Math.min(...humids) : 0,
        maxHumidity: humids.length > 0 ? Math.max(...humids) : 0,
        dataPoints: readings.length,
        deviceCount: 1
      });
    });

    return buckets.sort((a, b) => a.timeBucket.localeCompare(b.timeBucket));
  }

  /**
   * Render both temperature and humidity charts
   */
  private renderCharts(): void {
    if (!this.tempChartRef || !this.humidityChartRef) {
      // Views not ready yet
      setTimeout(() => this.renderCharts(), 100);
      return;
    }

    this.renderTemperatureChart();
    this.renderHumidityChart();
  }

  /**
   * Render temperature line chart
   */
  private renderTemperatureChart(): void {
    if (this.tempChart) {
      this.tempChart.destroy();
    }

    const labels = this.aggregationData.map(bucket => {
      const date = new Date(bucket.timeBucket);
      return date.toLocaleString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        hour: '2-digit',
        minute: '2-digit'
      });
    });

    const avgTemps = this.aggregationData.map(bucket => bucket.avgTemperature);
    const minTemps = this.aggregationData.map(bucket => bucket.minTemperature);
    const maxTemps = this.aggregationData.map(bucket => bucket.maxTemperature);

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Average Temperature',
            data: avgTemps,
            borderColor: 'rgb(255, 99, 132)',
            backgroundColor: 'rgba(255, 99, 132, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Min Temperature',
            data: minTemps,
            borderColor: 'rgb(54, 162, 235)',
            backgroundColor: 'rgba(54, 162, 235, 0.1)',
            tension: 0.4,
            borderDash: [5, 5]
          },
          {
            label: 'Max Temperature',
            data: maxTemps,
            borderColor: 'rgb(255, 159, 64)',
            backgroundColor: 'rgba(255, 159, 64, 0.1)',
            tension: 0.4,
            borderDash: [5, 5]
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: 'Temperature Trends (°C)',
            font: {
              size: 16
            }
          },
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          y: {
            beginAtZero: false,
            title: {
              display: true,
              text: 'Temperature (°C)'
            }
          },
          x: {
            title: {
              display: true,
              text: 'Time'
            }
          }
        }
      }
    };

    const ctx = this.tempChartRef.nativeElement.getContext('2d');
    if (ctx) {
      this.tempChart = new Chart(ctx, config);
    }
  }

  /**
   * Render humidity line chart
   */
  private renderHumidityChart(): void {
    if (this.humidityChart) {
      this.humidityChart.destroy();
    }

    const labels = this.aggregationData.map(bucket => {
      const date = new Date(bucket.timeBucket);
      return date.toLocaleString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        hour: '2-digit',
        minute: '2-digit'
      });
    });

    const avgHumidity = this.aggregationData.map(bucket => bucket.avgHumidity);
    const minHumidity = this.aggregationData.map(bucket => bucket.minHumidity);
    const maxHumidity = this.aggregationData.map(bucket => bucket.maxHumidity);

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Average Humidity',
            data: avgHumidity,
            borderColor: 'rgb(75, 192, 192)',
            backgroundColor: 'rgba(75, 192, 192, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Min Humidity',
            data: minHumidity,
            borderColor: 'rgb(153, 102, 255)',
            backgroundColor: 'rgba(153, 102, 255, 0.1)',
            tension: 0.4,
            borderDash: [5, 5]
          },
          {
            label: 'Max Humidity',
            data: maxHumidity,
            borderColor: 'rgb(255, 205, 86)',
            backgroundColor: 'rgba(255, 205, 86, 0.1)',
            tension: 0.4,
            borderDash: [5, 5]
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: 'Humidity Trends (%)',
            font: {
              size: 16
            }
          },
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            title: {
              display: true,
              text: 'Humidity (%)'
            }
          },
          x: {
            title: {
              display: true,
              text: 'Time'
            }
          }
        }
      }
    };

    const ctx = this.humidityChartRef.nativeElement.getContext('2d');
    if (ctx) {
      this.humidityChart = new Chart(ctx, config);
    }
  }
}
