import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

interface Season { idSaison:number; year:string; isCurrent:boolean; }
interface Training { id_training:number; name:string; date_:string; training_status:string; id_saison:number; my_status:string|null; }
interface Attendance { id_user:number; username:string; first_name:string|null; last_name:string|null; user_training_status:string|null; }
interface Member extends Attendance { amount:string|null; payment_status:string|null; payment_date:string|null; affiliation_number:string|null; affiliation_status:string|null; affiliation_date:string|null; }
interface ClubInfo { name:string; registration_number:string; email_club:string; head_office:string; president_name:string; vice_president_name:string; main_color_hex:string; second_color_hex:string; }

@Component({ selector:'app-club', standalone:true, imports:[CommonModule,FormsModule], templateUrl:'./club.component.html',styleUrl:'./club.component.css' })
export class ClubComponent implements OnInit {
  readonly auth=inject(AuthService);
  private readonly http=inject(HttpClient);
  private readonly api=environment.apiUrl;
  seasons=signal<Season[]>([]); trainings=signal<Training[]>([]); attendance=signal<Attendance[]>([]); members=signal<Member[]>([]);
  seasonId=0; tab='trainings'; error=signal(''); success=signal(''); busy=signal(false);
  selected:Training|null=null; editingId:number|null=null;
  training={name:'',date:'',status:'scheduled'};
  club={name:'',registrationNumber:'',email:'',headOffice:'',president:'',vicePresident:'',mainColor:'#dd0031',secondColor:'#ffffff'};
  selectedMember:Member|null=null;
  payment={amount:0,status:'unpaid',paymentDate:''}; affiliation={number:'',status:'inactive',date:''};
  opponentName=''; stadium={name:'',street:'',town:'',parking:false};
  staff(){return this.auth.hasAnyRole(['admin','coach','staff','coach_player']);}
  admin(){return this.auth.hasRole('admin');}
  ngOnInit(){
    this.http.get<Season[]>(`${this.api}/saisons`).subscribe({next:s=>{this.seasons.set(s);this.seasonId=s.find(x=>x.isCurrent)?.idSaison??s[0]?.idSaison??0;this.load();},error:e=>this.fail(e)});
    this.http.get<ClubInfo|null>(`${this.api}/club/info`).subscribe({next:c=>{if(c)this.club={name:c.name,registrationNumber:c.registration_number??'',email:c.email_club??'',headOffice:c.head_office??'',president:c.president_name??'',vicePresident:c.vice_president_name??'',mainColor:c.main_color_hex??'#dd0031',secondColor:c.second_color_hex??'#ffffff'};},error:e=>this.fail(e)});
  }
  label(status:string|null){return ({scheduled:'Programmée',completed:'Terminée',cancelled:'Annulée',available:'Disponible',absent:'Absent',present:'Présent',paid:'Payée',unpaid:'À payer',active:'Active',inactive:'Inactive'} as Record<string,string>)[status??'']??'Sans réponse';}
  name(m:Attendance){return [m.first_name,m.last_name].filter(Boolean).join(' ')||m.username;}
  load(){
    if(!this.seasonId)return;
    this.selected=null;this.selectedMember=null;this.attendance.set([]);this.busy.set(true);this.error.set('');
    forkJoin({t:this.http.get<Training[]>(`${this.api}/club/trainings?seasonId=${this.seasonId}`),m:this.http.get<Member[]>(`${this.api}/club/administration?seasonId=${this.seasonId}`)}).subscribe({next:r=>{this.trainings.set(r.t);this.members.set(r.m);this.busy.set(false);},error:e=>{this.busy.set(false);this.fail(e);}});
  }
  select(t:Training){this.selected=t;this.http.get<Attendance[]>(`${this.api}/club/trainings/${t.id_training}/attendance`).subscribe({next:a=>this.attendance.set(a),error:e=>this.fail(e)});}
  edit(t:Training){const d=new Date(t.date_);const pad=(n:number)=>String(n).padStart(2,'0');const local=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;this.editingId=t.id_training;this.training={name:t.name,date:local,status:t.training_status};}
  resetTraining(){this.editingId=null;this.training={name:'',date:'',status:'scheduled'};}
  saveTraining(){
    const body={...this.training,date:this.training.date.length===16?`${this.training.date}:00`:this.training.date,seasonId:Number(this.seasonId)};
    this.mutate(this.editingId===null?this.http.post(`${this.api}/club/trainings`,body):this.http.put(`${this.api}/club/trainings/${this.editingId}`,body),'Séance enregistrée.',()=>{this.resetTraining();this.load();});
  }
  setAttendance(userId:number,status:string){if(!this.selected)return;const t=this.selected;this.mutate(this.http.put(`${this.api}/club/trainings/${t.id_training}/attendance/${userId}`,{status}),'Présence enregistrée.',()=>this.select(t));}
  editMember(m:Member){this.selectedMember=m;this.payment={amount:Number(m.amount??0),status:m.payment_status??'unpaid',paymentDate:m.payment_date?.slice(0,10)??''};this.affiliation={number:m.affiliation_number??'',status:m.affiliation_status??'inactive',date:m.affiliation_date?.slice(0,10)??''};}
  savePayment(){if(!this.selectedMember)return;const p=this.payment;this.mutate(this.http.put(`${this.api}/club/membership`,{...p,amount:Number(p.amount),paymentDate:p.paymentDate||undefined,userId:this.selectedMember.id_user,seasonId:Number(this.seasonId)}),'Cotisation enregistrée.',()=>this.load());}
  saveAffiliation(){if(!this.selectedMember)return;this.mutate(this.http.put(`${this.api}/club/affiliation`,{...this.affiliation,userId:this.selectedMember.id_user,seasonId:Number(this.seasonId)}),'Affiliation enregistrée.',()=>this.load());}
  saveClub(){this.mutate(this.http.put(`${this.api}/club/info`,this.club),'Informations du club enregistrées.');}
  addOpponent(){this.mutate(this.http.post(`${this.api}/club/opponents`,{name:this.opponentName}),'Adversaire ajouté. Il est disponible dans le formulaire de match.',()=>this.opponentName='');}
  addStadium(){this.mutate(this.http.post(`${this.api}/club/stadiums`,this.stadium),'Salle ajoutée. Elle est disponible dans le formulaire de match.',()=>this.stadium={name:'',street:'',town:'',parking:false});}
  private mutate(request:Observable<unknown>,message:string,after?:()=>void){if(this.busy())return;this.busy.set(true);this.error.set('');this.success.set('');request.subscribe({next:()=>{this.busy.set(false);this.success.set(message);after?.();},error:e=>{this.busy.set(false);this.fail(e);}});}
  private fail(e:any){const message=e?.error?.message;this.error.set(Array.isArray(message)?message.join(' '):message||'Impossible de contacter le serveur.');}
}
