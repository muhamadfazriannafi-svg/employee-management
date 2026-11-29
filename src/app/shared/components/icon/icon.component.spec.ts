import { TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';

describe('IconComponent', () => {
  it('renders the SVG shapes instead of an empty <svg>', () => {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', 'check');
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg') as SVGSVGElement;
    expect(svg).toBeTruthy();
    expect(svg.querySelectorAll('path').length).toBe(1);
  });

  it('renders mixed shape types (circle + path)', () => {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', 'search');
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg') as SVGSVGElement;
    expect(svg.querySelectorAll('circle').length).toBe(1);
    expect(svg.querySelectorAll('path').length).toBe(1);
  });

  it('renders the theme icons', () => {
    const sun = TestBed.createComponent(IconComponent);
    sun.componentRef.setInput('name', 'sun');
    sun.detectChanges();
    const moon = TestBed.createComponent(IconComponent);
    moon.componentRef.setInput('name', 'moon');
    moon.detectChanges();

    expect((sun.nativeElement.querySelector('svg') as SVGSVGElement).querySelectorAll('circle').length).toBe(1);
    expect((moon.nativeElement.querySelector('svg') as SVGSVGElement).querySelectorAll('path').length).toBe(1);
  });
});
