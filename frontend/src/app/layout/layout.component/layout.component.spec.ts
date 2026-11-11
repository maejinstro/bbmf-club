import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter } from '@angular/router';
import { LayoutComponent } from './layout.component';
import { AuthService } from '../../core/services/auth.service';

@Component({standalone:true,template:''})
class TestPage {}

describe('Mobile navigation',()=>{
  beforeEach(()=>TestBed.configureTestingModule({imports:[LayoutComponent],providers:[provideRouter([{path:'dashboard',component:TestPage}]),{provide:AuthService,useValue:{isAuthenticated:()=>true,currentUser:()=>({username:'admin'}),hasRole:()=>true,hasAnyRole:()=>true,logout:vi.fn()}}]}));
  it('exposes the mobile menu state to assistive technology',()=>{
    const f=TestBed.createComponent(LayoutComponent);f.detectChanges();
    const button=f.nativeElement.querySelector('.menu-toggle') as HTMLButtonElement;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();f.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(f.nativeElement.querySelector('#club-navigation').classList.contains('is-open')).toBe(true);
    button.click();f.detectChanges();expect(button.getAttribute('aria-expanded')).toBe('false');
  });
  it('closes the menu when a navigation link is selected',async()=>{
    const f=TestBed.createComponent(LayoutComponent);f.detectChanges();
    f.nativeElement.querySelector('.menu-toggle').click();f.detectChanges();
    const link=f.nativeElement.querySelector('nav a') as HTMLAnchorElement;
    link.click();
    await f.whenStable();f.detectChanges();
    expect(f.nativeElement.querySelector('.menu-toggle').getAttribute('aria-expanded')).toBe('false');
  });
});
