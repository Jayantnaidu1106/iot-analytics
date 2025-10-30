import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SensorReading {
  _id: string;
  deviceId: string;
  ts: string;
  metrics: {
    temperature?: number;
    humidity?: number;
  };
  eventId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecentDataResponse {
  success: boolean;
  count: number;
  limit: number;
  data: SensorReading[];
}

export interface AggregationBucket {
  timeBucket: string;
  avgTemperature: number;
  avgHumidity: number;
  minTemperature: number;
  maxTemperature: number;
  minHumidity: number;
  maxHumidity: number;
  dataPoints: number;
  deviceCount: number;
}

export interface AggregationResponse {
  success: boolean;
  query: {
    from: string;
    to: string;
    group: string;
  };
  count: number;
  data: AggregationBucket[];
}

export interface DeviceDataResponse {
  success: boolean;
  deviceId: string;
  query: {
    from: string | null;
    to: string | null;
    limit: number;
  };
  count: number;
  totalCount: number;
  hasMore: boolean;
  data: SensorReading[];
}

export interface DevicesResponse {
  success: boolean;
  count: number;
  devices: string[];
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private apiUrl = '/api/sensors';

  constructor(private http: HttpClient) { }

  /**
   * Get aggregated sensor data (averages) grouped by time bucket
   * @param from ISO 8601 date string (optional)
   * @param to ISO 8601 date string (optional)
   * @param group Time grouping: 'minute', 'hour', 'day', 'week', 'month' (default: 'hour')
   */
  getAvg(from?: string, to?: string, group: string = 'hour'): Observable<AggregationResponse> {
    let params = new HttpParams();
    
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    params = params.set('group', group);

    return this.http.get<AggregationResponse>(`${this.apiUrl}/avg`, { params });
  }

  /**
   * Get recent sensor readings
   * @param limit Number of readings to fetch (default: 1000)
   */
  getRecent(limit: number = 1000): Observable<RecentDataResponse> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<RecentDataResponse>(`${this.apiUrl}/recent`, { params });
  }

  /**
   * Get sensor data for a specific device
   * @param deviceId Device identifier
   * @param from ISO 8601 date string (optional)
   * @param to ISO 8601 date string (optional)
   * @param limit Number of readings to fetch (default: 1000)
   */
  getByDevice(
    deviceId: string,
    from?: string,
    to?: string,
    limit: number = 1000
  ): Observable<DeviceDataResponse> {
    let params = new HttpParams().set('limit', limit.toString());
    
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }

    return this.http.get<DeviceDataResponse>(`${this.apiUrl}/byDevice/${deviceId}`, { params });
  }

  /**
   * Get list of distinct device IDs
   */
  getDevices(): Observable<DevicesResponse> {
    return this.http.get<DevicesResponse>(`${this.apiUrl}/devices`);
  }

  /**
   * Bulk insert sensor data
   * @param data Array of sensor readings
   */
  bulkInsert(data: Partial<SensorReading>[]): Observable<any> {
    return this.http.post(`${this.apiUrl}/bulk`, { data });
  }
}
