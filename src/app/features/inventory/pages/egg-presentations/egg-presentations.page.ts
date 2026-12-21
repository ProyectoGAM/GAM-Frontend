import { Component, computed, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';

import { EggOption, EggPresentation, EggSpecificPrice } from '../../interfaces/egg-presentations';
import { EggPresentationsApi } from '../../services/egg-presentations.api';
import { InventoryConfirmationDialogComponent } from '../../components/confirmation-dialog/confirmation-dialog.component';
import { formatUyuMoney } from '../../../../shared/utils/uyu-money';

@Component({
  selector: 'app-egg-presentations',
  templateUrl: './egg-presentations.page.html',
  styleUrl: './egg-presentations.page.scss',
  imports: [ReactiveFormsModule, InventoryConfirmationDialogComponent],
})
export class EggPresentationsPage {
  private readonly api = inject(EggPresentationsApi);
  readonly items = signal<EggPresentation[]>([]);
  readonly locked = signal(false);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly creating = signal(false);
  readonly busy = computed(() => this.saving() || this.deleting() || this.creating());
  readonly creationError = signal<string | null>(null);
  @ViewChild('creationDialog', { static: true }) private readonly creationDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('creationName', { static: true }) private readonly creationName!: ElementRef<HTMLInputElement>;
  private creationTrigger: HTMLElement | null = null;
  readonly pendingDeletion = signal<EggPresentation | null>(null);
  readonly deletionError = signal<string | null>(null);
  @ViewChild(InventoryConfirmationDialogComponent) private deletionDialog!: InventoryConfirmationDialogComponent;
  readonly editing = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly form = this.makeForm();
  readonly creationForm = this.makeForm();
  readonly money = formatUyuMoney;

  readonly expanded = signal<string | null>(null);
  readonly canCreatePrice = signal(false);
  readonly info = signal(false);
  readonly kind = signal<'tipos' | 'colores' | null>(null);
  readonly optionName = new FormControl('', { nonNullable: true, validators: [
    Validators.required, Validators.pattern(/\S/), Validators.maxLength(160),
  ] });
  readonly types = signal<EggOption[]>([]);
  readonly colors = signal<EggOption[]>([]);
  readonly prices = signal<EggSpecificPrice[]>([]);
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly draft = signal<'create' | 'edit' | null>(null);
  readonly pendingPrice = signal<EggSpecificPrice | null>(null);
  readonly priceForm = new FormGroup({
    egg_type_id: new FormControl<number | null>(null, Validators.required),
    egg_color_id: new FormControl<number | null>(null, Validators.required),
    unit_price: new FormControl<number | null>(null, [
      Validators.required, Validators.min(0), Validators.max(2147483647), Validators.pattern(/^\d+$/),
    ]),
  });
  readonly activeTypes = computed(() => this.types().filter(option => option.is_active));
  readonly activeColors = computed(() => this.colors().filter(option => option.is_active));
  readonly unavailable = computed(() => this.loading() || this.busy() || this.detailLoading() || !!this.detailError());
  readonly catalogFailed = signal(false);
  readonly readOnly = computed(() => this.locked() || this.catalogFailed());
  readonly writableDraft = computed(() => this.draft() === 'create' ? this.canCreatePrice() : !this.readOnly());

  toggle(id: string): void {
    if (this.loading() || this.busy() || this.detailLoading()) return;
    if (this.draft() && id !== this.expanded()) {
      this.error.set('Guardá o cancelá el precio pendiente antes de cambiar de presentación.');
      return;
    }
    if (this.expanded() === id) {
      if (this.draft()) {
        this.error.set('Guardá o cancelá el precio pendiente antes de cerrar.');
        return;
      }
      this.expanded.set(null);
      return;
    }
    this.expanded.set(id);
    this.message.set(null);
    this.error.set(null);
    void this.loadPrices(id);
  }

  private async loadPrices(id: string): Promise<void> {
    this.detailLoading.set(true);
    this.detailError.set(null);
    this.pendingPrice.set(null);
    try {
      const [types, colors, prices] = await Promise.all([
        firstValueFrom(this.api.options('tipos')),
        firstValueFrom(this.api.options('colores')),
        firstValueFrom(this.api.prices(id)),
      ]);
      this.types.set(types.data);
      this.colors.set(colors.data);
      this.prices.set(prices.data);
    } catch (error) {
      this.detailError.set(this.errorMessage(error, 'No se pudieron consultar los precios específicos.'));
    } finally {
      this.detailLoading.set(false);
    }
  }

  optionLabel(options: EggOption[], id: number): string {
    return options.find(option => option.id === id)?.name ?? '#' + id;
  }

  startPrice(price?: EggSpecificPrice): void {
    if (this.unavailable() || this.draft() || (price ? this.readOnly() : !this.canCreatePrice())) return;
    this.error.set(null);
    this.message.set(null);
    this.pendingPrice.set(null);
    this.draft.set(price ? 'edit' : 'create');
    this.priceForm.reset(price);
    for (const control of [this.priceForm.controls.egg_type_id, this.priceForm.controls.egg_color_id]) {
      if (price) control.disable();
      else control.enable();
    }
  }

  cancelPrice(): void {
    this.draft.set(null);
    this.priceForm.reset();
    this.error.set(null);
  }

  async savePrice(): Promise<void> {
    const id = this.expanded();
    const mode = this.draft();
    if (!id || !mode || this.unavailable() || !this.writableDraft() || this.priceForm.invalid) return;
    const { egg_type_id, egg_color_id, unit_price } = this.priceForm.getRawValue();
    if (!egg_type_id || !egg_color_id || unit_price === null) return;
    const price = { egg_type_id, egg_color_id, unit_price };
    if (mode === 'edit' && !this.prices().some(p => p.egg_type_id === egg_type_id && p.egg_color_id === egg_color_id)) {
      this.error.set('El precio ya no existe. Cancelá la edición y agregá un precio nuevo.');
      return;
    }
    await this.writePrice(mode === 'create' ? this.api.createPrice(id, price) : this.api.updatePrice(id, price),
      'Precio específico guardado.');
  }

  async removePrice(): Promise<void> {
    const id = this.expanded();
    const price = this.pendingPrice();
    if (!id || !price || this.unavailable() || this.readOnly() || this.draft()) return;
    await this.writePrice(this.api.removePrice(id, price), 'Precio eliminado. Se aplica el precio base.');
  }

  private async writePrice(request: Observable<unknown>, success: string): Promise<void> {
    this.saving.set(true);
    this.message.set(null);
    this.error.set(null);
    try {
      await firstValueFrom(request);
      this.cancelPrice();
      this.message.set(success);
      await this.load();
    } catch (error) {
      const conflict = (error as { status?: number })?.status === 409;
      if (conflict) await this.load();
      const message = this.errorMessage(error, 'No se pudo guardar el cambio.');
      this.error.set([this.error(), message, conflict && this.draft() ? 'Conservamos tu borrador.' : ''].filter(Boolean).join(' '));
    } finally {
      this.saving.set(false);
    }
  }

  openOption(kind: 'tipos' | 'colores'): void {
    if (this.readOnly() || this.loading() || this.busy()) return;
    this.optionName.reset();
    this.kind.set(kind);
    this.error.set(null);
    this.message.set(null);
  }

  async saveOption(): Promise<void> {
    const kind = this.kind();
    if (!kind || this.readOnly() || this.loading() || this.busy() || this.optionName.invalid) return;
    this.saving.set(true);
    this.message.set(null);
    try {
      await firstValueFrom(this.api.addOption(kind, this.optionName.value.trim()));
      this.kind.set(null);
      this.message.set(kind === 'tipos' ? 'Tipo creado.' : 'Color creado.');
      await this.load();
    } catch (error) {
      await this.load();
      this.error.set(this.errorMessage(error, 'No se pudo crear la opción.'));
    } finally {
      this.saving.set(false);
    }
  }

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(this.api.list());
      this.items.set(response.data);
      this.catalogFailed.set(false);
      this.locked.set(response.meta.locked);
      this.canCreatePrice.set(response.meta.can_create_specific_price === true);
      const id = this.expanded();
      if (id && response.data.some(item => item.id === id)) await this.loadPrices(id);
      else if (id) {
        this.expanded.set(null);
        if (this.draft()) {
          this.cancelPrice();
          this.error.set('La presentación ya no existe. No se pudo conservar el precio pendiente.');
        }
      }
      for (const form of [this.form, this.creationForm]) {
        if (response.meta.locked) form.disable();
        else form.enable();
      }
    } catch (error) {
      this.catalogFailed.set(true);
      this.canCreatePrice.set(false);
      this.error.set(this.errorMessage(error, 'No se pudo consultar el catálogo de presentaciones.'));
    } finally {
      this.loading.set(false);
    }
  }

  edit(item: EggPresentation): void {
    if (this.readOnly() || this.loading() || this.busy()) return;
    this.editing.set(item.id);
    this.message.set(null);
    this.error.set(null);
    this.form.reset({ name: item.label, eggs_per_unit: item.eggs_per_unit, default_unit_price: item.default_unit_price });
  }

  clear(): void {
    this.editing.set(null);
    this.form.reset();
    this.message.set(null);
    this.error.set(null);
  }

  openCreate(event: Event): void {
    if (this.readOnly() || this.loading() || this.busy()) return;
    this.creationForm.reset();
    this.creationError.set(null);
    this.message.set(null);
    this.creationTrigger = event.currentTarget as HTMLElement | null;
    this.creationDialog.nativeElement.showModal();
    this.creationName.nativeElement.focus();
  }

  cancelCreate(): void {
    if (!this.creating()) this.closeCreate();
  }

  onCreateCancel(event: Event): void {
    event.preventDefault();
    this.cancelCreate();
  }

  async create(): Promise<void> {
    if (this.readOnly() || this.loading() || this.busy()) return;
    if (this.creationForm.invalid) {
      this.creationForm.markAllAsTouched();
      this.creationError.set('Revisá el nombre, los huevos por unidad y el precio en pesos enteros.');
      return;
    }
    const value = this.creationForm.getRawValue();
    const body = { name: value.name.trim(), eggs_per_unit: value.eggs_per_unit!, default_unit_price: value.default_unit_price! };
    this.creating.set(true);
    this.creationError.set(null);
    try {
      await firstValueFrom(this.api.create(body));
      this.closeCreate();
      this.message.set('Presentación creada.');
      await this.load();
    } catch (error) {
      await this.load();
      this.creationError.set(this.errorMessage(error, 'No se pudo crear la presentación.'));
    } finally {
      this.creating.set(false);
    }
  }

  private closeCreate(): void {
    const dialog = this.creationDialog.nativeElement;
    if (dialog.open) dialog.close();
    this.creationForm.reset();
    this.creationError.set(null);
    if (this.creationTrigger?.isConnected) this.creationTrigger.focus();
    this.creationTrigger = null;
  }

  requestDelete(item: EggPresentation, event: Event): void {
    if (this.readOnly() || this.loading() || this.busy()) return;
    this.pendingDeletion.set(item);
    this.deletionError.set(null);
    this.message.set(null);
    this.error.set(null);
    this.deletionDialog.open(event.currentTarget as HTMLElement | null);
  }

  dismissDelete(): void {
    this.pendingDeletion.set(null);
    this.deletionError.set(null);
  }

  async remove(): Promise<void> {
    const item = this.pendingDeletion();
    if (!item || this.readOnly() || this.loading() || this.busy()) return;
    this.deleting.set(true);
    this.deletionError.set(null);
    try {
      await firstValueFrom(this.api.remove(item.id));
      if (this.editing() === item.id) this.clear();
      this.deletionDialog.close();
      this.dismissDelete();
      this.message.set('Presentación eliminada del catálogo.');
      await this.load();
    } catch (error) {
      await this.load();
      this.deletionError.set(this.errorMessage(error, 'No se pudo eliminar la presentación.'));
    } finally {
      this.deleting.set(false);
    }
  }

  async save(): Promise<void> {
    const id = this.editing();
    if (!id || this.readOnly() || this.loading() || this.busy()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisá el nombre, los huevos por unidad y el precio en pesos enteros.');
      return;
    }
    const value = this.form.getRawValue();
    const body = { name: value.name.trim(), eggs_per_unit: value.eggs_per_unit!, default_unit_price: value.default_unit_price! };
    this.saving.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.update(id, body));
      this.clear();
      this.message.set('Presentación guardada.');
      await this.load();
    } catch (error) {
      await this.load();
      this.error.set(this.errorMessage(error, 'No se pudo guardar la presentación.'));
    } finally {
      this.saving.set(false);
    }
  }

  private makeForm() {
    return new FormGroup({
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)] }),
      eggs_per_unit: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(2147483647), Validators.pattern(/^\d+$/)]),
      default_unit_price: new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(2147483647), Validators.pattern(/^\d+$/)]),
    });
  }

  private errorMessage(error: unknown, fallback: string): string {
    const body = (error as { error?: { message?: string; errors?: Record<string, string[]> } })?.error;
    return Object.values(body?.errors ?? {})[0]?.[0] ?? body?.message ?? fallback;
  }
}
