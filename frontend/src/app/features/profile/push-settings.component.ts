import { Component, inject } from '@angular/core';
import { NativePushService } from '../../core/services/native-push.service';

@Component({selector:'app-push-settings',standalone:true,template:`
  @if(push.native) {
    <section aria-labelledby="push-title">
      <h2 id="push-title">Notifications de match</h2>
      <p>Changements des matchs qui vous concernent et rappel 24 heures avant. Vous pouvez modifier ces choix à tout moment.</p>
      @if(!push.settings().available) { <p>Les notifications téléphone ne sont pas encore disponibles.</p> }
      @if(push.settings().enabled) {
        <label><input type="checkbox" [checked]="push.settings().changes" [disabled]="push.busy()"
          (change)="push.preferences({changes:$any($event.target).checked})"> Création, modification, report et annulation</label>
        <label><input type="checkbox" [checked]="push.settings().reminders" [disabled]="push.busy()"
          (change)="push.preferences({reminders:$any($event.target).checked})"> Rappel avant match</label>
        <button type="button" [disabled]="push.busy()" (click)="push.disable()">Désactiver les notifications</button>
      } @else {
        <button type="button" [disabled]="push.busy()||!push.settings().available" (click)="push.enable()">Activer sur ce téléphone</button>
      }
      @if(push.message()) { <p role="status">{{push.message()}}</p> }
    </section>
  }
`,styles:[`section {margin-top:2rem;padding-top:1rem;border-top:1px solid #ddd} label {display:block;margin:1rem 0} input {margin-right:.5rem} button {min-height:44px}`]})
export class PushSettingsComponent { readonly push=inject(NativePushService); }
