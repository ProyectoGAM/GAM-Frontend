import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { NotificationInboxService } from '../services/notification-inbox.service';
import { NotificationBellComponent } from './notification-bell.component';

describe('NotificationBellComponent', () => {
  it('opens recent notification details and refreshes after marking one as read', async () => {
    const notification = { id: 'one', titulo: 'Alerta', mensaje: 'Detalle del aviso', modulo: 'inventory', fecha: '2026-11-28T12:00:00Z', urgencia: 'alto', leida_en: null, entidad: { ruta: '/administracion/inventario/existencias' } };
    const markRead = vi.fn(() => of({}));
    const refresh = vi.fn();
    TestBed.configureTestingModule({ imports: [NotificationBellComponent], providers: [provideRouter([]),
      { provide: NotificationInboxService, useValue: { unreadCount: signal(1), version: signal(0), sessionId: signal('session'), list: () => of({ data: [notification] }), markRead, refresh } },
    ] });
    const fixture = TestBed.createComponent(NotificationBellComponent);
    fixture.componentInstance.triggerEvent.set(new MouseEvent('click'));
    await fixture.whenStable();
    const trigger = document.createElement('button');
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({ top: 120, height: 60 } as DOMRect);
    fixture.componentInstance.openDetail('one', trigger);
    expect(fixture.componentInstance.selected()?.mensaje).toBe('Detalle del aviso');
    expect((fixture.componentInstance.detailEvent() as CustomEvent).detail.ionShadowTarget).toBe(trigger);
    expect(fixture.componentInstance.detailMaxHeight()).toBe('276px');
    await fixture.componentInstance.markRead('one');
    expect(markRead).toHaveBeenCalledWith('one');
    expect(refresh).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.detailError()).toBe('');
    fixture.componentInstance.closeDetail();
    expect(fixture.componentInstance.selected()).toBeNull();
  });

  it('keeps the detail available when marking as read fails', async () => {
    const refresh = vi.fn();
    TestBed.configureTestingModule({ imports: [NotificationBellComponent], providers: [provideRouter([]),
      { provide: NotificationInboxService, useValue: { unreadCount: signal(1), version: signal(0), sessionId: signal('session'), list: () => of({ data: [] }), markRead: () => throwError(() => new Error('offline')), refresh } },
    ] });
    const fixture = TestBed.createComponent(NotificationBellComponent);
    await fixture.componentInstance.markRead('one');
    expect(fixture.componentInstance.detailError()).toContain('No se pudo marcar');
    expect(refresh).not.toHaveBeenCalled();
    expect(fixture.componentInstance.saving()).toBe(false);
  });
});
