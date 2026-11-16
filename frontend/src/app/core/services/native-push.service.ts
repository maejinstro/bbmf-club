import { Injectable, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

interface PushSettings { enabled:boolean; changes:boolean; reminders:boolean; available:boolean }

@Injectable({providedIn:'root'})
export class NativePushService {
  private readonly http=inject(HttpClient);
  private readonly auth=inject(AuthService);
  private readonly router=inject(Router);
  readonly native=Capacitor.isNativePlatform();
  readonly settings=signal<PushSettings>({enabled:false,changes:true,reminders:true,available:false});
  readonly busy=signal(false);
  readonly message=signal('');
  private generation=0;
  private listeners:PluginListenerHandle[]=[];
  private pendingUser:number|null=null;
  private readonly base=`${environment.apiUrl}/notifications`;

  constructor() {
    effect(()=>{
      const userId=this.auth.currentUser()?.idUser??null;
      const generation=++this.generation;
      this.pendingUser=null;
      this.busy.set(false);
      this.settings.set({enabled:false,changes:true,reminders:true,available:false});
      this.message.set('');
      if(this.native && userId) void this.load(userId,generation);
    });
  }
  private same(userId:number,generation:number) { return this.auth.currentUser()?.idUser===userId && this.generation===generation; }
  private async load(userId:number,generation:number) {
    try {
      const settings=await firstValueFrom(this.http.get<PushSettings>(`${this.base}/settings?platform=${Capacitor.getPlatform()}`));
      if(!this.same(userId,generation))return;
      this.settings.set(settings);
      if(settings.enabled && settings.available) {
        const {PushNotifications}=await import('@capacitor/push-notifications');
        const permission=await PushNotifications.checkPermissions();
        if(permission.receive==='granted' && this.same(userId,generation))await this.register(userId,generation);
      }
    } catch { if(this.same(userId,generation))this.message.set('Impossible de charger les préférences de notification.'); }
  }
  async enable():Promise<void> {
    const userId=this.auth.currentUser()?.idUser, generation=this.generation;
    if(!this.native || !userId || !this.settings().available || this.busy())return;
    this.busy.set(true);this.message.set('');
    try {
      const {PushNotifications}=await import('@capacitor/push-notifications');
      let permission=await PushNotifications.checkPermissions();
      if(permission.receive==='prompt'||permission.receive==='prompt-with-rationale')permission=await PushNotifications.requestPermissions();
      if(!this.same(userId,generation))return;
      if(permission.receive!=='granted') { this.message.set('Autorisez les notifications dans les réglages du téléphone pour les recevoir.'); return; }
      await this.save({enabled:true});
      if(this.same(userId,generation))await this.register(userId,generation);
    } catch { if(this.same(userId,generation))this.message.set('Activation impossible. Réessayez plus tard.'); }
    finally { if(this.same(userId,generation))this.busy.set(false); }
  }
  async save(change:Partial<Pick<PushSettings,'enabled'|'changes'|'reminders'>>):Promise<void> {
    const userId=this.auth.currentUser()?.idUser, generation=this.generation;
    if(!userId)return;
    const value={...this.settings(),...change};
    await firstValueFrom(this.http.put(this.base+'/settings',{enabled:value.enabled,changes:value.changes,reminders:value.reminders}));
    if(this.same(userId,generation))this.settings.set(value);
  }
  async disable():Promise<void> {
    const userId=this.auth.currentUser()?.idUser,generation=this.generation;
    if(!userId||this.busy())return;
    this.busy.set(true);
    try {
      await this.save({enabled:false});
      if(!this.same(userId,generation))return;
      await firstValueFrom(this.http.post(this.base+'/devices/disable',{}));
      this.pendingUser=null;
      if(this.same(userId,generation))this.message.set('Notifications de match désactivées.');
    } catch { if(this.same(userId,generation))this.message.set('Désactivation impossible. Réessayez.'); }
    finally { if(this.same(userId,generation))this.busy.set(false); }
  }
  async preferences(change:Partial<Pick<PushSettings,'changes'|'reminders'>>) {
    const userId=this.auth.currentUser()?.idUser,generation=this.generation;
    if(!userId)return;
    try { await this.save(change);if(this.same(userId,generation))this.message.set('Préférences enregistrées.'); }
    catch { if(this.same(userId,generation))this.message.set('Enregistrement impossible. Réessayez.'); }
  }
  private async register(userId:number,generation:number) {
    const {PushNotifications}=await import('@capacitor/push-notifications');
    for(const listener of this.listeners)await listener.remove();
    this.listeners=[];
    if(!this.same(userId,generation))return;
    this.pendingUser=userId;
    this.listeners.push(await PushNotifications.addListener('registration',async token=>{
      if(!this.same(userId,generation)||this.pendingUser!==userId||!this.settings().enabled)return;
      try {
        await firstValueFrom(this.http.post(this.base+'/devices',{platform:Capacitor.getPlatform(),token:token.value}));
        if(this.same(userId,generation))this.message.set('Notifications de match activées sur ce téléphone.');
      } catch { if(this.same(userId,generation))this.message.set('Le téléphone n’a pas pu être enregistré. Réessayez.'); }
    }));
    this.listeners.push(await PushNotifications.addListener('registrationError',()=>{
      if(this.same(userId,generation))this.message.set('Notifications indisponibles sur ce téléphone pour le moment.');
    }));
    this.listeners.push(await PushNotifications.addListener('pushNotificationActionPerformed',action=>{
      const data=action.notification.data;
      if(!this.same(userId,generation)||String(userId)!==String(data?.userId))return;
      const matchId=Number(data?.matchId),seasonId=Number(data?.seasonId);
      if(!Number.isSafeInteger(matchId)||matchId<1||!Number.isSafeInteger(seasonId)||seasonId<1)return;
      // Existing guarded page; no arbitrary URL or route from a push payload.
      void this.router.navigate(['/matchs'],{queryParams:{seasonId,matchId}});
    }));
    if(Capacitor.getPlatform()==='android')await PushNotifications.createChannel({id:'club-matchs',name:'Matchs du club',importance:4});
    if(this.same(userId,generation))await PushNotifications.register();
  }
}
