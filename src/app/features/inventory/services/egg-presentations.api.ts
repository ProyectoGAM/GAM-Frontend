import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiClient } from '../../../core/api/api-client';
import { EggOption, EggSpecificPrice, EggPresentation, EggPresentationInput, EggPresentationList } from '../interfaces/egg-presentations';

@Injectable({ providedIn: 'root' })
export class EggPresentationsApi {
  private readonly api = inject(ApiClient);

  list(): Observable<EggPresentationList> {
    return this.api.get<EggPresentationList>('inventario/presentaciones-huevos');
  }

  create(body: EggPresentationInput): Observable<{ data: EggPresentation }> {
    return this.api.post<{ data: EggPresentation }, EggPresentationInput>('inventario/presentaciones-huevos', body);
  }

  update(id: string, body: EggPresentationInput): Observable<{ data: EggPresentation }> {
    return this.api.patch<{ data: EggPresentation }, EggPresentationInput>(`inventario/presentaciones-huevos/${encodeURIComponent(id)}`, body);
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`inventario/presentaciones-huevos/${encodeURIComponent(id)}`);
  }

  options(kind: 'tipos' | 'colores') {
    return this.api.get<{ data: EggOption[] }>(`inventario/${kind}-huevos`);
  }

  addOption(kind: 'tipos' | 'colores', name: string) {
    return this.api.post<{ data: EggOption }>(`inventario/${kind}-huevos`, { name });
  }

  prices(id: string) {
    return this.api.get<{ data: EggSpecificPrice[] }>(this.pricePath(id));
  }

  createPrice(id: string, price: EggSpecificPrice) {
    return this.api.post<{ data: EggSpecificPrice }>(this.pricePath(id, price), { unit_price: price.unit_price });
  }

  updatePrice(id: string, price: EggSpecificPrice) {
    return this.api.put<{ data: EggSpecificPrice }>(this.pricePath(id, price), { unit_price: price.unit_price });
  }

  removePrice(id: string, price: EggSpecificPrice) {
    return this.api.delete<void>(this.pricePath(id, price));
  }

  private pricePath(id: string, price?: EggSpecificPrice): string {
    const base = `inventario/presentaciones-huevos/${encodeURIComponent(id)}/precios`;
    return price ? `${base}/${price.egg_type_id}/${price.egg_color_id}` : base;
  }
}
