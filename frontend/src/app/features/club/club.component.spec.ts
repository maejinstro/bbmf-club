import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController,provideHttpClientTesting } from '@angular/common/http/testing';
import { ClubComponent } from './club.component';
import { AuthService } from '../../core/services/auth.service';

describe('ClubComponent',()=>{
  let http:HttpTestingController;
  beforeEach(()=>{
    TestBed.configureTestingModule({imports:[ClubComponent],providers:[provideHttpClient(),provideHttpClientTesting(),{provide:AuthService,useValue:{hasRole:(r:string)=>r==='admin',hasAnyRole:()=>true}}]});
    http=TestBed.inject(HttpTestingController);
  });
  afterEach(()=>http.verify());
  function start(){
    const f=TestBed.createComponent(ClubComponent);f.detectChanges();
    http.expectOne(r=>r.url.endsWith('/saisons')).flush([{idSaison:1,year:'2026-2027',isCurrent:true}]);
    http.expectOne(r=>r.url.endsWith('/club/info')).flush(null);
    http.expectOne(r=>r.url.includes('/club/trainings?')).flush([]);
    http.expectOne(r=>r.url.includes('/club/administration?')).flush([]);
    f.detectChanges();return f;
  }
  it('renders a useful empty season and management controls',()=>{
    const f=start();expect(f.nativeElement.textContent).toContain('Aucune séance pour cette saison.');expect(f.nativeElement.textContent).toContain('Nouvelle séance');
  });
  it('sends a complete training to the API and refreshes real data',()=>{
    const f=start();f.componentInstance.training={name:'Technique',date:'2026-12-01T19:00',status:'scheduled'};f.componentInstance.saveTraining();
    const request=http.expectOne(r=>r.method==='POST'&&r.url.endsWith('/club/trainings'));
    expect(request.request.body).toEqual({name:'Technique',date:'2026-12-01T19:00:00',status:'scheduled',seasonId:1});request.flush({id_training:9});
    http.expectOne(r=>r.url.includes('/club/trainings?')).flush([]);http.expectOne(r=>r.url.includes('/club/administration?')).flush([]);
    expect(f.componentInstance.success()).toContain('enregistrée');
  });
  it('displays validation errors returned by the server',()=>{
    const f=start();f.componentInstance.opponentName='';f.componentInstance.addOpponent();
    http.expectOne(r=>r.method==='POST'&&r.url.endsWith('/club/opponents')).flush({message:['Nom requis']},{status:400,statusText:'Bad Request'});
    f.detectChanges();expect(f.nativeElement.querySelector('[role=alert]').textContent).toContain('Nom requis');
  });
});
