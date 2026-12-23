export interface EggPresentation {
  id: string;
  label: string;
  category: string;
  eggs_per_unit: number;
  default_unit_price: number | null;
  currency: 'UYU';
}

export interface EggPresentationInput {
  name: string;
  eggs_per_unit: number;
  default_unit_price: number;
}

export interface EggPresentationList {
  data: EggPresentation[];
  meta: { locked: boolean; can_create_specific_price: boolean };
}

export interface EggOption {
  id: number;
  name: string;
  is_active: boolean;
}

export interface EggSpecificPrice {
  egg_type_id: number;
  egg_color_id: number;
  unit_price: number;
}
