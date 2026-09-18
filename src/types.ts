export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string; // Base64
  categoryId: string;
  order: number;
  available: boolean;
  exclusions?: string; // Comma separated string
  customizationIds?: string[];
  monthlyCustomizationIds?: string[];
  week?: number; // 1, 2, 3, 4
  weeks?: number[]; // [1, 2, 3, 4]
  isMonthlyExtra?: boolean;
  isWeekly?: boolean; // Dedicated for Weekly Menu
}

export interface Category {
  id: string;
  name: string;
  order: number;
}

export interface Customization {
  id: string;
  name: string;
  type: 'side' | 'swap' | 'monthly_extra';
  price: number;
  image?: string;
  description?: string;
  applicableWeeks?: number[];
  menuScope?: 'all' | 'regular' | 'monthly' | 'weekly' | 'both';
}

export const isExtraCustomization = (cust?: Customization | null): boolean => {
  if (!cust) return false;
  return cust.type === 'monthly_extra';
};

export const isMonthlyCustomization = (cust?: Customization | null): boolean => {
  if (!cust) return false;
  if (cust.type !== 'monthly_extra') return false;
  return cust.menuScope === 'monthly' || cust.menuScope === 'both' || !cust.menuScope;
};

export const isWeeklyCustomization = (cust?: Customization | null): boolean => {
  if (!cust) return false;
  if (cust.type !== 'monthly_extra') return false;
  return cust.menuScope === 'weekly' || cust.menuScope === 'both';
};

export const isMonthlyExtraItem = (
  item?: MenuItem | null, 
  categories: Category[] = [],
  monthlyCustomizations: Customization[] = []
): boolean => {
  if (!item) return false;

  const normalize = (str: string) => (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const name = normalize(item.name || '');

  // 1. Savory entrees (like Shepherd's Pie) are NEVER extras!
  if (
    name.includes('shepherd') ||
    name.includes('shepherds pie') ||
    name.includes('shepherd pie')
  ) {
    return false;
  }

  // 2. Explicit admin setting on the item takes absolute priority
  if (item.isMonthlyExtra !== undefined) {
    return Boolean(item.isMonthlyExtra);
  }

  // 3. Items created dynamically from "Customização Monthly" tab or specific category
  if (item.id && typeof item.id === 'string' && item.id.startsWith('monthly-extra-')) {
    return true;
  }
  if (item.categoryId === 'cat-monthly-extras') {
    return true;
  }

  // 4. Dedicated weekly items without explicit monthly extra flag are not monthly extras
  if (item.isWeekly) {
    return false;
  }

  // 5. Check against registered monthly customizations
  if (monthlyCustomizations && monthlyCustomizations.length > 0) {
    const isRegisteredExtra = monthlyCustomizations.some(c => {
      const isExtraType = c.type === 'monthly_extra' || c.menuScope === 'monthly';
      if (!isExtraType) return false;
      const cName = normalize(c.name);
      return (
        cName === name || 
        (name.length > 5 && cName.includes(name)) ||
        (cName.length > 5 && name.includes(cName))
      );
    });
    if (isRegisteredExtra) return true;
  }

  // 6. Category explicitly dedicated to monthly extras or desserts
  const cat = categories.find(c => c.id === item.categoryId);
  const catName = normalize(cat?.name || '');
  if (
    catName.includes('adicionais monthly') ||
    catName.includes('extras monthly') ||
    catName.includes('sobremesa') ||
    catName.includes('dessert') ||
    catName.includes('doce')
  ) {
    return true;
  }

  // 7. Keywords specifically for monthly add-ons / sweets / spreads
  if (
    name.includes('spread') ||
    name.includes('halzenut') ||
    name.includes('hazelnut') ||
    name.includes('coconut spread') ||
    name.includes('spinach & mushroom pie') ||
    name.includes('spinach and mushroom pie') ||
    name.includes('whole spinach') ||
    name.includes('doce de') ||
    name.includes('docinho') ||
    name.includes('pao de mel') ||
    name.includes('brownie') ||
    name.includes('trufa') ||
    name.includes('brigadeiro') ||
    name.includes('beijinho') ||
    name.includes('cookie')
  ) {
    return true;
  }

  // 7. Common main dish words - these are regular meals, NEVER extras
  if (
    name.includes('chicken') ||
    name.includes('frango') ||
    name.includes('lentil') ||
    name.includes('lentilha') ||
    name.includes('tofu') ||
    name.includes('bolognese') ||
    name.includes('pasta') ||
    name.includes('macarrao') ||
    name.includes('beef') ||
    name.includes('carne') ||
    name.includes('meat') ||
    name.includes('salmon') ||
    name.includes('salmao') ||
    name.includes('fish') ||
    name.includes('peixe') ||
    name.includes('rice') ||
    name.includes('arroz') ||
    name.includes('stroganoff') ||
    name.includes('strogonoff') ||
    name.includes('lasagna') ||
    name.includes('lasanha') ||
    name.includes('cacciatore')
  ) {
    return false;
  }

  // 8. Category check: If category is an entree category, it is NOT an extra
  if (
    catName.includes('animal') ||
    catName.includes('protein') ||
    catName.includes('vegetar') ||
    catName.includes('vegan') ||
    catName.includes('plant') ||
    catName.includes('main') ||
    catName.includes('prato') ||
    catName.includes('entree') ||
    catName.includes('lunch') ||
    catName.includes('dinner') ||
    catName.includes('almoco') ||
    catName.includes('jantar')
  ) {
    return false;
  }

  return false;
};

export interface PlanConfig {
  id: string;
  name: string;
  mealsPerWeek: number;
  price: number;
  savings: string;
  description: string;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  selectedExclusions: string[];
  selectedCustomizations: Customization[];
  addedForWeek?: number;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerBirthday?: string;
  address: string;
  apt?: string;
  zipCode: string;
  city: string;
  deliveryDate?: string;
  observations?: string;
  items: {
    id: string;
    name: string;
    quantity: number;
    price: number;
    week?: number;
    isMonthlyExtra?: boolean;
    exclusions?: string[];
    customizations?: { name: string; price: number; type?: string }[];
  }[];
  total: number;
  status: 'pending' | 'confirmed' | 'delivered' | 'cancelled';
  paymentStatus?: 'unpaid' | 'deposit_50' | 'paid_100' | string;
  productionStatus?: 'pending' | 'in_progress' | 'ready' | string;
  deliveryStatus?: 'pending' | 'out_for_delivery' | 'delivered' | 'cancelled' | string;
  deliveryType?: 'delivery' | 'pickup' | string;
  scheduledTime?: string;
  createdAt: any;
  menuMode?: string;
  confirmationMethod?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  birthday?: string;
  address: string;
  apt?: string;
  zipCode: string;
  city: string;
  totalOrders: number;
  lastOrderValue: number;
  lastOrderDate: any;
}
