import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { provideIonicAngular } from '@ionic/angular/provide';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideIonicAngular()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the application shell', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const shell = compiled.querySelector('ion-app');
    expect(shell?.querySelector('app-header')).toBeTruthy();
    expect(shell?.querySelector('router-outlet')).toBeTruthy();
    expect(shell?.querySelector('app-footer')).toBeTruthy();
  });
});
