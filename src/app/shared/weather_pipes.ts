import { Pipe, PipeTransform } from '@angular/core';
import { TempUnit, describeWeather } from '../core/weather';

@Pipe({ name: 'temperature' })
export class TemperaturePipe implements PipeTransform {
  transform(celsius: number | null | undefined, unit: TempUnit = 'C'): string {
    if (celsius == null || Number.isNaN(celsius)) return '–';
    const value = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
    return `${Math.round(value) || 0}°${unit}`; 
  }
}

@Pipe({ name: 'weather' })
export class WeatherPipe implements PipeTransform {
  transform(code: number | null | undefined, part: 'label' | 'icon' = 'label'): string {
    return describeWeather(code)[part];
  }
}
