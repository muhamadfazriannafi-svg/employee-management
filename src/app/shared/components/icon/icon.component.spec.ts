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
});
