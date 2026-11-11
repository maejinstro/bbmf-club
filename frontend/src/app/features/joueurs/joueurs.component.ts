import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { JoueursService } from '../../core/services/joueurs.service';
import type { PlayerProfile, UpdatePlayerDto } from '../models/user/user.model';
import { userDisplayName } from '../../core/utils/display';

@Component({
  selector: 'app-joueurs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './joueurs.component.html',
  styleUrls: ['./joueurs.component.css']
})
export class JoueursComponent implements OnInit, OnDestroy {
  readonly userDisplayName = userDisplayName;
  private joueursService = inject(JoueursService);

  // --- États réactifs (Signals) ---
  public players = signal<PlayerProfile[]>([]);
  public selectedPlayer = signal<PlayerProfile | null>(null);
  
  // États de chargement
  public isLoading = signal<boolean>(false);
  public isFetchingDetail = signal<boolean>(false);
  public isSaving = signal<boolean>(false);
  
  // Distinctions strictes des messages d'erreur et succès
  public listErrorMessage = signal<string | null>(null);
  public actionErrorMessage = signal<string | null>(null);
  public successMessage = signal<string | null>(null);
  
  // État du formulaire
  public isEditing = signal<boolean>(false);

  // Formulaire isolé pour l'édition
  public editForm: UpdatePlayerDto = {};

  // Gestion des abonnements RxJS
  private subscriptions: Subscription = new Subscription();

  ngOnInit(): void {
    this.loadPlayers();
  }

  /**
   * Charge la liste complète des joueurs depuis le service.
   */
  public loadPlayers(): void {
    this.isLoading.set(true);
    this.listErrorMessage.set(null);

    const sub = this.joueursService.getPlayers().subscribe({
      next: (data: PlayerProfile[]) => {
        this.players.set(data);
        this.isLoading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading.set(false);
        this.handleError(err, 'Impossible de charger la liste des joueurs.', true);
      }
    });

    this.subscriptions.add(sub);
  }

  /**
   * Sélectionne un joueur pour consulter sa fiche.
   */
  public selectPlayer(player: PlayerProfile): void {
    if (this.isEditing() || this.isSaving() || this.isFetchingDetail()) {
      return;
    }

    this.actionErrorMessage.set(null);
    this.successMessage.set(null);
    this.isFetchingDetail.set(true);

    const sub = this.joueursService.getPlayerById(player.idUser).subscribe({
      next: (profile: PlayerProfile) => {
        this.isFetchingDetail.set(false);
        if (profile.role !== 'player') {
          this.actionErrorMessage.set('Ce profil ne correspond pas à un joueur.');
          this.selectedPlayer.set(null);
          return;
        }
        this.selectedPlayer.set(profile);
      },
      error: (err: HttpErrorResponse) => {
        this.isFetchingDetail.set(false);
        this.handleError(err, 'Impossible de récupérer la fiche du joueur.', false);
      }
    });

    this.subscriptions.add(sub);
  }

  /**
   * Prépare le formulaire d'édition avec les 5 champs autorisés.
   */
  public startEditing(): void {
    const current = this.selectedPlayer();
    if (!current) return;

    this.actionErrorMessage.set(null);
    this.successMessage.set(null);

    this.editForm = {
      firstName: current.firstName ?? null,
      lastName: current.lastName ?? null,
      birthdate: current.birthdate ?? null,
      position: current.position ?? null,
      phone: current.phone ?? null
    };

    this.isEditing.set(true);
  }

  /**
   * Annule l'édition et réinitialise le formulaire.
   */
  public cancelEditing(): void {
    if (this.isSaving()) return;
    this.isEditing.set(false);
    this.editForm = {};
  }

  /**
   * Nettoie une chaîne de caractères : retourne null si vide ou composée d'espaces uniquement.
   */
  private cleanStringValue(value: string | null | undefined): string | null {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  /**
   * Enregistre les modifications apportées au joueur.
   */
  public savePlayer(): void {
    const current = this.selectedPlayer();
    if (!current || this.isSaving()) return;

    this.isSaving.set(true);
    this.actionErrorMessage.set(null);
    this.successMessage.set(null);

    const cleanedFirstName = this.cleanStringValue(this.editForm.firstName);
    const cleanedLastName = this.cleanStringValue(this.editForm.lastName);
    const cleanedPhone = this.cleanStringValue(this.editForm.phone);
    const cleanedBirthdate = this.cleanStringValue(this.editForm.birthdate);
    const cleanedPosition = this.editForm.position || null;

    const payload: UpdatePlayerDto = {
      firstName: cleanedFirstName,
      lastName: cleanedLastName,
      birthdate: cleanedBirthdate,
      position: cleanedPosition,
      phone: cleanedPhone
    };

    const sub = this.joueursService.updatePlayer(current.idUser, payload).subscribe({
      next: (updatedProfile: PlayerProfile) => {
        this.isSaving.set(false);
        this.isEditing.set(false);
        this.successMessage.set('Fiche du joueur mise à jour avec succès.');

        this.selectedPlayer.set(updatedProfile);

        const currentList = this.players();
        const index = currentList.findIndex(p => p.idUser === updatedProfile.idUser);
        if (index !== -1) {
          const updatedList = [...currentList];
          updatedList[index] = updatedProfile;
          this.players.set(updatedList);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving.set(false);
        this.handleError(err, 'Échec de la sauvegarde.', false);
      }
    });

    this.subscriptions.add(sub);
  }

  /**
   * Formate directement les trois parties d'une date valide YYYY-MM-DD en JJ/MM/AAAA,
   * en tant que date civile, sans dépendre du fuseau horaire de l'environnement JS.
   */
  public formatFrenchDate(isoDate: string | null | undefined): string {
    if (!isoDate) return 'Non renseignée';
    const parts = isoDate.split('T')[0].split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      if (year && month && day) {
        return `${day}/${month}/${year}`;
      }
    }
    return isoDate;
  }

  /**
   * Centralisation de la gestion des erreurs HTTP avec les statuts spécifiques demandés.
   */
  private handleError(err: HttpErrorResponse, defaultMsg: string, isListError: boolean): void {
    let message = defaultMsg;

    switch (err.status) {
      case 0:
        message = 'Serveur inaccessible ou problème réseau.';
        break;
      case 400:
        message = 'Données invalides.';
        break;
      case 401:
        message = 'Session expirée ou non autorisée.';
        break;
      case 403:
        message = 'Accès interdit.';
        break;
      case 404:
        message = 'Joueur introuvable.';
        break;
      case 409:
        message = 'Conflit lors de la modification.';
        break;
      case 500:
        message = 'Erreur interne du serveur.';
        break;
      default:
        message = `${defaultMsg} Erreur réseau ou serveur (${err.status || 'inconnu'}).`;
        break;
    }

    if (isListError) {
      this.listErrorMessage.set(message);
    } else {
      this.actionErrorMessage.set(message);
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
