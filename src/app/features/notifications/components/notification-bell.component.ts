import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { IonIcon, IonPopover } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowForwardOutline, closeOutline, notificationsOutline } from 'ionicons/icons';
import { catchError, firstValueFrom, map, of, switchMap } from 'rxjs';

import { NotificationInboxService } from '../services/notification-inbox.service';
import { NotificationHeadingComponent } from './notification-heading.component';

@Component({
  selector: 'app-notification-bell',
  imports: [IonIcon, IonPopover, RouterLink, NotificationHeadingComponent, NgTemplateOutlet],
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss',
})
export class NotificationBellComponent {
  private readonly inbox = inject(NotificationInboxService);
  private readonly destroyRef = inject(DestroyRef);
  readonly inboxPath = input('/notificaciones');
  readonly triggerEvent = signal<Event | undefined>(undefined);
  readonly detailEvent = signal<Event | undefined>(undefined);
  readonly selectedId = signal<string | null>(null);
  readonly detailMaxHeight = signal('');
  readonly detailMode = signal<'ios' | undefined>(window.matchMedia('(min-width: 48rem)').matches ? 'ios' : undefined);
  readonly saving = signal(false);
  readonly detailError = signal('');
  readonly unread = this.inbox.unreadCount;
  private readonly retry = signal(0);
  private readonly query = computed(() => this.triggerEvent() && this.inbox.sessionId()
    ? { session: this.inbox.sessionId(), version: this.inbox.version(), retry: this.retry() }
    : null);
  private readonly result = toSignal(toObservable(this.query).pipe(
    switchMap((query) => query
      ? this.inbox.list({ perPage: 5, order: 'fecha', view: 'all' }).pipe(
        map(({ data }) => ({ data, failed: false, session: query.session })),
        catchError(() => of({ data: null, failed: true, session: query.session })),
      )
      : of(null)),
  ), { initialValue: null });
  readonly recent = computed(() => {
    const result = this.result();
    return result?.session === this.inbox.sessionId() ? result : null;
  });
  readonly selected = computed(() => this.recent()?.data?.find(({ id }) => id === this.selectedId()) ?? null);

  constructor() {
    addIcons({
      'arrow-forward-outline': arrowForwardOutline,
      'close-outline': closeOutline,
      'notifications-outline': notificationsOutline,
    });
  }

  reload(): void {
    this.retry.update((value) => value + 1);
  }

  openDetail(id: string, trigger: HTMLElement): void {
    this.detailError.set('');
    this.selectedId.set(id);
    this.detailMode.set(window.matchMedia('(min-width: 48rem)').matches ? 'ios' : undefined);
    const rect = trigger.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    this.detailMaxHeight.set(`${Math.max(88, 2 * Math.min(center - 12, window.innerHeight - center - 12))}px`);
    this.detailEvent.set(new CustomEvent('click', { detail: { ionShadowTarget: trigger } }));
  }

  closeDetail(): void {
    this.detailEvent.set(undefined);
    this.selectedId.set(null);
    this.detailError.set('');
  }

  onPreviewDismiss(event: Event): void {
    if (event.target !== event.currentTarget) return;
    this.triggerEvent.set(undefined);
    this.closeDetail();
  }

  async markRead(id: string): Promise<void> {
    if (this.saving()) return;
    const session = this.inbox.sessionId();
    this.saving.set(true);
    this.detailError.set('');
    try {
      await firstValueFrom(this.inbox.markRead(id).pipe(takeUntilDestroyed(this.destroyRef)));
      if (this.inbox.sessionId() !== session) return;
      this.reload();
      this.inbox.refresh();
    } catch {
      if (this.inbox.sessionId() === session) this.detailError.set('No se pudo marcar la notificación como leída.');
    } finally { this.saving.set(false); }
  }
}
