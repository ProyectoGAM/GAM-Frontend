import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  Routes,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AlertController } from '@ionic/angular';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AuthStore } from '../../core/auth/auth.store';
import { ProductionUnitsService } from '../production-units/services/production-units.service';
import { ProductionUnitCreatePage } from '../production-units/pages/production-unit-create/production-unit-create.page';
import { ProductionUnitDetailPage } from '../production-units/pages/production-unit-detail/production-unit-detail.page';
import { ProductionUnitEditPage } from '../production-units/pages/production-unit-edit/production-unit-edit.page';
import { ProductionUnitsListPage } from '../production-units/pages/production-units-list/production-units-list.page';
import { AdminUnitContextService } from './services/admin-unit-context.service';
import { adminIndexRedirect } from './admin-index.redirect';
import {
  activeAdminGroup,
  firstVisibleAdminPath,
  visibleAdminNavigation,
} from './admin-navigation';
import { adminRoutes } from './admin.routes';
import { AdminSidebarComponent } from './components/admin-sidebar.component';

describe('admin navigation visibility', () => {
  it('shows all fifteen groups to ADMIN and only quick access without other grants', () => {
    expect(visibleAdminNavigation({ roles: ['admin'] })).toHaveLength(15);
    expect(visibleAdminNavigation({ roles: ['employee'] }).map((group) => group.id)).toEqual(['acceso-rapido']);
    expect(visibleAdminNavigation(null)).toHaveLength(0);
  });

  it('hides the entire global section when the account has an assigned UP', () => {
    const admin = { roles: ['admin'], up_id: 7 };
    expect(visibleAdminNavigation(admin)).toEqual(
      visibleAdminNavigation({ ...admin, up_id: null }).filter((group) => group.section === 'unit'),
    );
  });

  it('keeps UP modules before global modules in the requested order and includes the suppliers catalogs', () => {
    const navigation = visibleAdminNavigation({ roles: ['admin'] });

    expect(navigation.map((group) => group.label)).toEqual([
      'Acceso rápido',
      'Resumen',
      'Instalaciones',
      'Lotes',
      'Inventario',
      'Historial',
      'Usuarios',
      'Clientes',
      'Proveedores',
      'Unidades productivas',
      'Manejo de Lotes',
      'Repartos',
      'Vehículos',
      'Alertas y notificaciones',
      'Reportes',
    ]);

    expect(navigation.map((group) => group.section)).toEqual([
      'unit',
      'unit',
      'unit',
      'unit',
      'unit',
      'unit',
      'global',
      'global',
      'global',
      'global',
      'global',
      'global',
      'global',
      'global',
      'global',
    ]);

    expect(
      navigation
        .find((group) => group.id === 'ubicaciones')
        ?.items.map((item) => item.slug),
    ).toEqual([
      'galpones',
      'plantas-de-racion',
      'mantenimiento',
      'nuevo-galpon',
    ]);

    expect(
      navigation
        .find((group) => group.id === 'unidades-productivas')
        ?.items.map((item) => item.slug),
    ).toEqual([
      '',
      'nueva',
    ]);

    const supplierItems = navigation.find(
      (group) => group.id === 'proveedores',
    )?.items;

    expect(
      navigation.reduce(
        (count, group) => count + group.items.length,
        0,
      ),
    ).toBe(30);

    expect(navigation.find((group) => group.id === 'usuarios')?.items).toEqual([{ label: 'Usuarios', slug: '' }]);

    expect(supplierItems).toEqual([
      { label: 'Proveedores', slug: 'proveedores' },
    ]);

    expect(
      supplierItems?.map((item) => item.label),
    ).not.toContain('Medicamentos');

    expect(
      supplierItems?.map((item) => item.label),
    ).not.toContain('Vacunas');

    expect(
      navigation.find((group) => group.id === 'inventario')?.items,
    ).toContainEqual({
      label: 'Ubicaciones de stock',
      slug: 'existencias/ubicaciones',
    });
  });

  it('shows Planes by permission without exposing unrelated Manejo de Lotes entries', () => {
    const navigation = visibleAdminNavigation({ roles: ['employee'], permissions: ['management-plans.view'] });
    expect(navigation.map((group) => group.id)).toEqual(['acceso-rapido', 'manejo-lotes']);
    expect(navigation[1]?.items).toEqual([{ label: 'Planes', slug: 'planes' }]);
    expect(firstVisibleAdminPath({ roles: ['employee'], permissions: ['management-plans.view'] }))
      .toBe('/administracion/acceso-rapido');
  });

  it('shows only Recetas to a user with the recipe catalogue grant', () => {
    const reader = { roles: ['employee'], permissions: ['feed-recipes.view'] };
    expect(visibleAdminNavigation(reader).map((group) => group.id)).toEqual(['acceso-rapido', 'manejo-lotes']);
    expect(visibleAdminNavigation(reader)[1]?.items).toEqual([{ label: 'Recetas', slug: 'Recetas' }]);
    expect(firstVisibleAdminPath(reader)).toBe('/administracion/acceso-rapido');
  });

  it('shows Razas under Manejo de Lotes with the breed catalogue grant', () => {
    const reader = { roles: ['employee'], permissions: ['can_view_breeds'] };
    const group = visibleAdminNavigation(reader).find(({ id }) => id === 'manejo-lotes');
    expect(group?.items).toEqual([{ label: 'Razas', slug: 'razas' }]);
  });

  it('shows the farmer’s contracted modules and limits their items to permitted entries', () => {
    const navigation = visibleAdminNavigation({ roles: ['employee'], permissions: [
      'can_view_flocks', 'can_manage_flocks', 'can_view_production_units',
      'can_view_poultry_houses', 'can_view_management_plans', 'can_execute_management_plans',
    ] });
    expect(navigation.map((group) => [group.id, group.items.map((item) => item.slug)])).toEqual([
      ['acceso-rapido', ['']],
      ['ubicaciones', ['galpones', 'plantas-de-racion', 'mantenimiento']],
      ['lotes', ['lotes']],
      ['unidades-productivas', ['']],
      ['manejo-lotes', ['planes']],
    ]);
  });

  it('uses the existing nested stock-location and product-create routes without duplicate routes', async () => {
    const groups = adminRoutes[0]?.children ?? [];

    const inventoryGroup = groups.find(
      (route) => route.path === 'inventario',
    );

    const inventoryLoader = inventoryGroup
      ?.children?.[0]
      ?.loadChildren as (() => Promise<Routes>) | undefined;

    const inventoryRoutes = await inventoryLoader?.();

    const stockLocations = inventoryRoutes
      ?.find((route) => route.path === 'existencias')
      ?.children
      ?.find((route) => route.path === 'ubicaciones');

    expect(stockLocations?.loadComponent).toBeTypeOf('function');

    const suppliersGroup = groups.find(
      (route) => route.path === 'proveedores',
    );

    const supplierRoutePaths = suppliersGroup
      ?.children
      ?.map((route) => route.path);

    expect(supplierRoutePaths).not.toContain('medicamentos');
    expect(supplierRoutePaths).not.toContain('vacunas');

    const productsRoute = inventoryRoutes
      ?.find((route) => route.path === 'existencias')?.children
      ?.find((route) => route.path === 'productos');

    const productsLoader = productsRoute
      ?.loadChildren as (() => Promise<Routes>) | undefined;

    const productsRoutes = await productsLoader?.();

    expect(
      productsRoutes?.map((route) => route.path),
    ).toEqual([
      '',
      'nuevo',
      ':id/editar',
    ]);

    expect(
      suppliersGroup
        ?.children
        ?.some((route) => route.path === 'productos/nuevo'),
    ).toBe(false);
  });

  it.each([
    { group: 'historial', paths: [''], routes: async () => (await import('../audit/audit.routes')).auditRoutes },
    { group: 'vehiculos', paths: ['', ':id'], routes: async () => (await import('../vehicles/vehicles.routes')).vehiclesRoutes },
  ])('loads the $group feature at its navigation entry', async ({ group, paths, routes }) => {
    const featureGroup = (adminRoutes[0]?.children ?? []).find((route) => route.path === group);
    const loader = featureGroup?.children?.[0]?.loadChildren as (() => Promise<Routes>) | undefined;
    const featureRoutes = await loader?.();

    expect(featureRoutes).toBe(await routes());
    expect(featureRoutes?.map((route) => route.path)).toEqual(paths);
    expect(featureRoutes?.find((route) => route.path === '')?.loadComponent).toBeTypeOf('function');
  });

  it('loads the flock list from the existing Lotes navigation entry', async () => {
    const lotsGroup = (adminRoutes[0]?.children ?? []).find((route) => route.path === 'lotes');
    const lotsRoute = lotsGroup?.children?.find((route) => route.path === 'lotes');
    const loader = lotsRoute?.loadChildren as (() => Promise<Routes>) | undefined;
    const flocksRoutes = await loader?.();

    expect(flocksRoutes?.map((route) => route.path)).toEqual(['nuevo', ':id/recoleccion', ':id/pesajes/:weighingId', ':id/pesajes', ':id/mortalidad', ':id/alimentacion', ':id/sanidad', ':id/despiques', ':id/fraccionar', ':id', '']);
    expect(flocksRoutes?.[0]?.loadComponent).toBeTypeOf('function');
    expect(flocksRoutes?.[1]?.loadComponent).toBeTypeOf('function');
    expect(flocksRoutes?.find((route) => route.path === ':id/alimentacion')?.loadComponent).toBeTypeOf('function');
    expect(flocksRoutes?.find((route) => route.path === ':id/sanidad')?.loadComponent).toBeTypeOf('function');
    const beakTrimmings = flocksRoutes?.find((route) => route.path === ':id/despiques');
    expect(beakTrimmings?.loadComponent).toBeTypeOf('function');
    expect(beakTrimmings?.canDeactivate).toHaveLength(1);
  });

  it('opens the maintenance directory and its guarded installation history from Instalaciones', async () => {
    const installations = (adminRoutes[0]?.children ?? []).find((route) => route.path === 'ubicaciones');
    const loader = installations?.children?.find((route) => route.path === 'mantenimiento')?.loadChildren as (() => Promise<Routes>);
    const routes = await loader();
    expect(routes.map((route) => route.path)).toEqual([':id/galpon/:houseId', '']);
    expect(routes.find((route) => route.path === '')?.loadComponent).toBeTypeOf('function');
    expect(routes[0].data?.['maintenanceHub']).toBe(true);
    expect(routes[0].canDeactivate).toHaveLength(1);
    expect(activeAdminGroup('/administracion/ubicaciones/mantenimiento/7/galpon/22')).toBe('ubicaciones');
  });

  it('renders existing menu URLs and keeps Registrar movimiento active with product context', async () => {
    const groups = visibleAdminNavigation({ roles: ['admin'] });

    TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
      providers: [
        provideRouter([
          { path: 'administracion/notificaciones', children: [] },
          { path: 'administracion/inventario/ajustes-y-perdidas', children: [] },
          { path: 'administracion/inventario/existencias', children: [] },
          { path: 'administracion/ubicaciones/mantenimiento', children: [
            { path: ':id/galpon/:houseId', children: [] }, { path: '', children: [] },
          ] },
        ]),
        {
          provide: AdminUnitContextService,
          useValue: {
            selectedId: () => null,
            state: () => 'ready',
            units: () => [],
            selectedUnit: () => null,
            select: vi.fn(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(AdminSidebarComponent);

    fixture.componentRef.setInput('groups', groups);
    fixture.componentRef.setInput(
      'firstVisibleRoute',
      firstVisibleAdminPath({ roles: ['admin'] })!,
    );

    fixture.detectChanges();

    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a'),
    );

    expect(
      links
        .find(
          (link) =>
            link.textContent?.trim() === 'Ubicaciones de stock',
        )
        ?.getAttribute('href'),
    ).toBe(
      '/administracion/inventario/existencias/ubicaciones',
    );

    expect(links.some((link) => link.textContent?.trim() === 'Nuevo producto')).toBe(false);

    expect(
      links
        .find((link) => link.textContent?.trim() === 'Listado')
        ?.getAttribute('href'),
    ).toBe('/administracion/unidades-productivas');

    const movementLink = links.find((link) => link.textContent?.trim() === 'Registrar movimiento')!;
    const router = TestBed.inject(Router);
    expect(movementLink.getAttribute('href')).toBe('/administracion/inventario/ajustes-y-perdidas');
    for (const context of ['', '?product_id=17', '?product_id=17#productos']) {
      await router.navigateByUrl(`/administracion/inventario/ajustes-y-perdidas${context}`);
      await fixture.whenStable();
      fixture.detectChanges();
      expect(movementLink.classList.contains('active')).toBe(true);
      expect(movementLink.getAttribute('aria-current')).toBe('page');
      expect(fixture.componentInstance.expandedGroup()).toBe('inventario');
    }
    await router.navigateByUrl('/administracion/inventario/existencias');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(movementLink.classList.contains('active')).toBe(false);
    expect(movementLink.hasAttribute('aria-current')).toBe(false);
    const maintenanceLink = links.find((link) => link.textContent?.trim() === 'Mantenimiento')!;
    expect(maintenanceLink.getAttribute('href')).toBe('/administracion/ubicaciones/mantenimiento');
    for (const path of ['/administracion/ubicaciones/mantenimiento', '/administracion/ubicaciones/mantenimiento/7/galpon/22']) {
      await router.navigateByUrl(path); await fixture.whenStable(); fixture.detectChanges();
      expect(maintenanceLink.classList.contains('active')).toBe(true);
      expect(maintenanceLink.getAttribute('aria-current')).toBe('page');
      expect(fixture.componentInstance.expandedGroup()).toBe('ubicaciones');
    }
    const alertsLink = links.find((link) => link.textContent?.trim() === 'Bandeja de alertas')!;
    expect(alertsLink.getAttribute('href')).toBe('/administracion/notificaciones');
    for (const path of ['/administracion/notificaciones', '/administracion/inventario/existencias', '/administracion/notificaciones']) {
      await router.navigateByUrl(path); await fixture.whenStable(); fixture.detectChanges();
      expect(alertsLink.classList.contains('active')).toBe(path.endsWith('/notificaciones'));
      if (path.endsWith('/notificaciones')) expect(fixture.componentInstance.expandedGroup()).toBe('alertas-notificaciones');
    }
    fixture.destroy();
  });

  it('loads the production-unit list at the route root and keeps its child routes active', async () => {
    const productionUnit = {
      id: 7,
      name: 'Granja Norte',
      status: 'active' as const,
      locality: {
        id: 4,
        department_id: 2,
        name: 'San José',
        department: { id: 2, name: 'San José' },
      },
    };
    const listAll = vi.fn(() => of([productionUnit]));
    const getById = vi.fn(() => of({ data: productionUnit }));
    const poultryHouses = vi.fn(() => of([]));
    const departments = vi.fn(() => of([{ id: 2, name: 'San José' }]));
    const localities = vi.fn(() => of([productionUnit.locality]));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'administracion', children: adminRoutes[0]?.children ?? [] },
        ]),
        {
          provide: AuthStore,
          useValue: {
            whenReady: async () => undefined,
            isAuthenticated: () => true,
            user: () => ({ roles: ['admin'] }),
          },
        },
        {
          provide: ProductionUnitsService,
          useValue: { listAll, getById, poultryHouses, departments, localities },
        },
        { provide: AlertController, useValue: { create: vi.fn() } },
      ],
    });

    const harness = await RouterTestingHarness.create();
    const listPage = await harness.navigateByUrl(
      '/administracion/unidades-productivas',
      ProductionUnitsListPage,
    );
    const router = TestBed.inject(Router);
    const activeRoutes = snapshotsFrom(router.routerState.snapshot.root);
    const listSnapshot = activeRoutes.find(
      (snapshot) => snapshot.component === ProductionUnitsListPage,
    );

    expect(listPage).toBeInstanceOf(ProductionUnitsListPage);
    expect(listSnapshot?.routeConfig?.path).toBe('');
    expect(listSnapshot?.params).toEqual({});
    expect(listSnapshot?.paramMap.get('id')).toBeNull();
    expect(listAll).toHaveBeenCalledTimes(1);
    expect(getById).not.toHaveBeenCalled();

    const detailPage = await harness.navigateByUrl(
      '/administracion/unidades-productivas/7',
      ProductionUnitDetailPage,
    );
    expect(detailPage).toBeInstanceOf(ProductionUnitDetailPage);
    expect(getById).toHaveBeenCalledWith(7);

    const editPage = await harness.navigateByUrl(
      '/administracion/unidades-productivas/7/editar',
      ProductionUnitEditPage,
    );
    expect(editPage).toBeInstanceOf(ProductionUnitEditPage);

    const createPage = await harness.navigateByUrl(
      '/administracion/unidades-productivas/nueva',
      ProductionUnitCreatePage,
    );
    expect(createPage).toBeInstanceOf(ProductionUnitCreatePage);
  });

  it('routes the panel entry to the first group and item the user can see', () => {
    expect(
      firstVisibleAdminPath({ roles: ['admin'] }),
    ).toBe('/administracion/acceso-rapido');

    expect(
      firstVisibleAdminPath({ roles: ['employee'] }),
    ).toBe('/administracion/acceso-rapido');
  });

  it('finds the group for a direct route after reload, including query parameters', () => {
    expect(
      activeAdminGroup('/administracion/unidades-productivas'),
    ).toBe('unidades-productivas');

    expect(
      activeAdminGroup(
        '/administracion/ubicaciones/unidades-productivas',
      ),
    ).toBe('unidades-productivas');

    expect(
      activeAdminGroup('/administracion/repartos/repartos'),
    ).toBe('repartos');

    expect(
      activeAdminGroup(
        '/administracion/inventario/existencias?page=2',
      ),
    ).toBe('inventario');

    expect(activeAdminGroup('/administracion/notificaciones?vista=operativas')).toBe('alertas-notificaciones');
    expect(activeAdminGroup('/auth')).toBeNull();
  });

  it.each([
    '/administracion/unidades-productivas/1/galpon/10',
    '/administracion/unidades-productivas/1/galpon/11?tab=ingredientes',
    '/administracion/unidades-productivas/1/galpon/10/editar',
    '/administracion/unidades-productivas/1/galpon/11/elaborar#cantidad',
    '/administracion/ubicaciones/unidades-productivas/1/galpon/10',
    '/administracion/ubicaciones/unidades-productivas/1/galpon/11/elaborar',
  ])('selects Instalaciones for facility route %s', (path) => {
    expect(activeAdminGroup(path)).toBe('ubicaciones');
  });

  it.each([
    '/administracion/unidades-productivas/1',
    '/administracion/unidades-productivas/1/editar',
    '/administracion/unidades-productivas/nueva',
    '/administracion/ubicaciones/unidades-productivas/1',
    '/administracion/unidades-productivas/1?returnTo=/galpon/10',
  ])('keeps Unidades productivas selected for unit route %s', (path) => {
    expect(activeAdminGroup(path)).toBe('unidades-productivas');
  });

  it('redirects the empty panel URL to the first visible route', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: {
            user: () => ({ roles: ['admin'] }),
          },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      adminIndexRedirect({} as ActivatedRouteSnapshot),
    );

    expect(
      TestBed.inject(Router).serializeUrl(
        result as ReturnType<Router['parseUrl']>,
      ),
    ).toBe('/administracion/acceso-rapido');
  });
});

function snapshotsFrom(snapshot: ActivatedRouteSnapshot): ActivatedRouteSnapshot[] {
  return [snapshot, ...snapshot.children.flatMap((child) => snapshotsFrom(child))];
}
