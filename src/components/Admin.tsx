import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, orderBy, setDoc, serverTimestamp } from 'firebase/firestore';
import { MenuItem, Order, Category, Customer, Customization, isMonthlyExtraItem, isMonthlyCustomization, isWeeklyCustomization, isExtraCustomization } from '../types';
import { Plus, Trash2, Edit2, LogOut, Package, Users, Utensils, Check, X, Upload, Calendar, Share2, Eye, Smartphone, ChevronUp, ChevronDown, Search, MessageCircle, Mail, MapPin, Cake, ChevronRight, History, Phone, Settings, Sparkles, Copy, ChevronLeft, Clock, Printer, Truck, ShieldCheck, CheckCircle2, AlertCircle, CalendarDays } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export default function Admin() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [password, setPassword] = useState('');
  const [activeTab, setActiveTab] = useState<'menu' | 'orders' | 'crm' | 'customizations' | 'monthly_customizations' | 'plans'>('menu');
  const [menuMode, setMenuMode] = useState<'weekly' | 'monthly' | 'reset' | 'library'>('library');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [slug, setSlug] = useState('raizz'); // Default slug
  const [activeWeek, setActiveWeek] = useState<number>(1);
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState({ name: '' });
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [globalCustomizations, setGlobalCustomizations] = useState<Customization[]>([]);
  const [planConfigs, setPlanConfigs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [notificationPhone, setNotificationPhone] = useState('+1');
  const [crmFilter, setCrmFilter] = useState<'all' | 'birthday'>('all');
  const [orderFilter, setOrderFilter] = useState<'all' | 'best-sellers'>('all');
  const [extraFilter, setExtraFilter] = useState<'all' | 'weekly' | 'monthly'>('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [resetConfigs, setResetConfigs] = useState<any>({
    vegetarian: { text: '', price: '' },
    animal: { text: '', price: '' }
  });
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingCustomization, setEditingCustomization] = useState<any | null>(null);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [viewingOrderDetails, setViewingOrderDetails] = useState<Order | null>(null);
  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const [calendarView, setCalendarView] = useState<'week' | 'list' | 'month'>('week');

  const [newItem, setNewItem] = useState<any>({
    name: '',
    description: '',
    price: '',
    categoryId: '',
    available: true,
    image: '',
    exclusions: '',
    customizationIds: [] as string[],
    monthlyCustomizationIds: [] as string[],
    week: 1,
    isMonthlyExtra: false
  });

  const [newPlan, setNewPlan] = useState({
    name: '',
    mealsPerWeek: 6,
    price: '',
    savings: '',
    description: ''
  });

  const [newCustomization, setNewCustomization] = useState({
    name: '',
    type: 'side' as 'side' | 'swap',
    price: '',
    image: ''
  });

  const [newMonthlyCustomization, setNewMonthlyCustomization] = useState({
    name: '',
    type: 'monthly_extra' as 'monthly_extra' | 'side' | 'swap',
    price: '',
    image: '',
    description: '',
    applicableWeeks: [1, 2, 3, 4],
    menuScope: 'monthly' as 'monthly' | 'weekly' | 'both'
  });

  useEffect(() => {
    if (!isLoggedIn) return;

    const unsubCats = onSnapshot(query(collection(db, 'categories'), orderBy('order')), (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() } as Category)));
    });

    const unsubMenu = onSnapshot(query(collection(db, 'menu'), orderBy('order')), (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as MenuItem));
      // Auto-correct: Savory shepherd pie or entrees should never be flagged as extras
      items.forEach(async it => {
        const n = (it.name || '').toLowerCase();
        if (n.includes('shepherd') && it.isMonthlyExtra === true) {
          try {
            await updateDoc(doc(db, 'menu', it.id), { isMonthlyExtra: false });
          } catch (e) {}
        }
      });
      setMenuItems(items);
    });

    const unsubOrders = onSnapshot(query(collection(db, 'orders'), orderBy('createdAt', 'desc')), (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    });

    const unsubCustomers = onSnapshot(query(collection(db, 'customers'), orderBy('name')), (snap) => {
      setCustomers(snap.docs.map(d => ({ id: d.id, ...d.data() } as Customer)));
    });

    const unsubCusts = onSnapshot(collection(db, 'customizations'), (snap) => {
      setGlobalCustomizations(snap.docs.map(d => ({ id: d.id, ...d.data() } as Customization)));
    });

    const unsubPlans = onSnapshot(query(collection(db, 'planConfigs'), orderBy('order')), (snap) => {
      setPlanConfigs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'notifications'), (doc) => {
      if (doc.exists()) {
        setNotificationPhone(doc.data().phone || '+1');
      }
    });

    const unsubReset = onSnapshot(collection(db, 'resetConfigs'), (snap) => {
      const configs: any = { vegetarian: { text: '', price: '', image: '' }, animal: { text: '', price: '', image: '' } };
      snap.docs.forEach(d => {
        configs[d.id] = { ...configs[d.id], ...d.data() };
      });
      setResetConfigs(configs);
    }, (error) => {
      console.warn("resetConfigs snapshot warning:", error);
    });

    return () => {
      unsubCats();
      unsubMenu();
      unsubOrders();
      unsubCustomers();
      unsubCusts();
      unsubPlans();
      unsubReset();
    };
  }, [isLoggedIn]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'admin123') {
      setIsLoggedIn(true);
      toast.success('Login realizado com sucesso!');
    } else {
      toast.error('Senha incorreta');
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean | string = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        let width = img.width || 1;
        let height = img.height || 1;
        if (width > MAX_WIDTH) {
          const scale = MAX_WIDTH / width;
          width = MAX_WIDTH;
          height = height * scale;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const base64 = canvas.toDataURL('image/jpeg', 0.6);
        if (isEdit === 'edit_item' && editingItem) {
          setEditingItem({ ...editingItem, image: base64 });
        } else if (isEdit === 'edit_customization' && editingCustomization) {
          setEditingCustomization({ ...editingCustomization, image: base64 });
        } else if (isEdit === 'reset_vegetarian') {
          setResetConfigs(prev => ({ ...prev, vegetarian: { ...prev.vegetarian, image: base64 } }));
        } else if (isEdit === 'reset_animal') {
          setResetConfigs(prev => ({ ...prev, animal: { ...prev.animal, image: base64 } }));
        } else if (isEdit === 'monthly_customization') {
          setNewMonthlyCustomization(prev => ({ ...prev, image: base64 }));
        } else if (isEdit === 'customization') {
          setNewCustomization(prev => ({ ...prev, image: base64 }));
        } else {
          setNewItem({ ...newItem, image: base64 });
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Helper to parse price with comma
  const parsePrice = (val: string) => {
    if (typeof val === 'number') return val;
    return parseFloat(val.replace(',', '.'));
  };

  // CATEGORIES CRUD
  const saveCategory = async () => {
    if (!newCategory.name) return;
    try {
      const nextOrder = categories.length > 0 ? Math.max(...categories.map(c => c.order)) + 1 : 0;
      await addDoc(collection(db, 'categories'), { ...newCategory, order: nextOrder });
      setNewCategory({ name: '' });
      toast.success('Categoria adicionada!');
    } catch (e) { toast.error('Erro ao salvar categoria'); }
  };

  const moveCategory = async (id: string, direction: 'up' | 'down') => {
    const index = categories.findIndex(c => c.id === id);
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === categories.length - 1) return;

    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    const current = categories[index];
    const other = categories[otherIndex];

    try {
      await updateDoc(doc(db, 'categories', current.id), { order: other.order });
      await updateDoc(doc(db, 'categories', other.id), { order: current.order });
    } catch (e) { toast.error('Erro ao reordenar'); }
  };

  const updateCategory = async () => {
    if (!editingCategory) return;
    try {
      await updateDoc(doc(db, 'categories', editingCategory.id), { ...editingCategory });
      setEditingCategory(null);
      toast.success('Categoria atualizada!');
    } catch (e) { toast.error('Erro ao atualizar categoria'); }
  };

  const deleteCategory = async (id: string) => {
    if (!confirm('Excluir categoria? Isso não removerá os produtos, mas eles ficarão sem categoria.')) return;
    try {
      await deleteDoc(doc(db, 'categories', id));
      toast.success('Categoria removida');
    } catch (e) { toast.error('Erro ao remover categoria'); }
  };

  // MENU ITEMS CRUD
  const saveMenuItem = async () => {
    if (!newItem.name || !newItem.price || !newItem.image || !newItem.categoryId) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }
    try {
      const price = parsePrice(newItem.price);
      const nextOrder = menuItems.length > 0 ? Math.max(...menuItems.map(i => i.order)) + 1 : 0;
      const targetWeeks = menuMode === 'monthly' ? [activeWeek] : [];
      const isWeekly = menuMode === 'weekly';
      await addDoc(collection(db, 'menu'), { 
        ...newItem, 
        price, 
        order: nextOrder, 
        weeks: targetWeeks, 
        isWeekly,
        isMonthlyExtra: Boolean(newItem.isMonthlyExtra),
        createdAt: new Date() 
      });
      setNewItem({ name: '', description: '', price: '', categoryId: '', available: true, image: '', exclusions: '', customizationIds: [], monthlyCustomizationIds: [], weeks: targetWeeks, isMonthlyExtra: false });
      toast.success('Produto adicionado ao cardápio!');
    } catch (e) { toast.error('Erro ao salvar produto'); }
  };

  const savePlan = async () => {
    if (!newPlan.name || !newPlan.price) return;
    try {
      const price = parsePrice(newPlan.price);
      const order = planConfigs.length;
      await addDoc(collection(db, 'planConfigs'), { ...newPlan, price, order });
      setNewPlan({ name: '', mealsPerWeek: 6, price: '', savings: '', description: '' });
      toast.success('Plano adicionado!');
    } catch (e) { toast.error('Erro ao salvar plano'); }
  };

  const movePlan = async (index: number, direction: 'up' | 'down') => {
    const newPlans = [...planConfigs];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newPlans.length) return;

    const temp = newPlans[index];
    newPlans[index] = newPlans[targetIndex];
    newPlans[targetIndex] = temp;

    try {
      await Promise.all(newPlans.map((plan, i) => 
        updateDoc(doc(db, 'planConfigs', plan.id), { order: i })
      ));
      toast.success('Ordem atualizada!');
    } catch (e) { toast.error('Erro ao reordenar planos'); }
  };

  const updatePlan = async () => {
    if (!editingPlan) return;
    try {
      const { id, ...data } = editingPlan;
      const price = parsePrice(data.price.toString());
      await updateDoc(doc(db, 'planConfigs', id), { ...data, price });
      setEditingPlan(null);
      toast.success('Plano atualizado!');
    } catch (e) { toast.error('Erro ao atualizar plano'); }
  };

  const deletePlan = async (id: string) => {
    if (!confirm('Excluir este plano?')) return;
    try {
      await deleteDoc(doc(db, 'planConfigs', id));
      toast.success('Plano removido');
    } catch (e) { toast.error('Erro ao remover plano'); }
  };

  const updateMenuItem = async () => {
    if (!editingItem) return;
    try {
      const { id, ...data } = editingItem;
      const price = parsePrice(data.price.toString());
      await updateDoc(doc(db, 'menu', id), { 
        ...data, 
        price,
        isMonthlyExtra: Boolean(editingItem.isMonthlyExtra)
      });
      setEditingItem(null);
      toast.success('Produto atualizado!');
    } catch (e) { toast.error('Erro ao atualizar produto'); }
  };

  const toggleMonthlyExtra = async (item: MenuItem) => {
    try {
      const current = isMonthlyExtraItem(item, categories, globalCustomizations);
      await updateDoc(doc(db, 'menu', item.id), {
        isMonthlyExtra: !current
      });
      toast.success(!current ? `"${item.name}" configurado como Extra no Plano Mensal (+$)` : `"${item.name}" configurado como Prato Regular`);
    } catch (e) {
      toast.error('Erro ao alterar status de extra');
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este produto?')) return;
    try {
      await deleteDoc(doc(db, 'menu', id));
      toast.success('Produto removido');
    } catch (e) { toast.error('Erro ao remover produto'); }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await updateDoc(doc(db, 'menu', item.id), { available: !item.available });
      toast.info(`Produto ${item.available ? 'indisponível' : 'disponível'}`);
    } catch (e) { toast.error('Erro ao alterar disponibilidade'); }
  };

  // CRM CRUD
  const updateCustomer = async () => {
    if (!editingCustomer) return;
    try {
      const { id, ...data } = editingCustomer;
      await updateDoc(doc(db, 'customers', id), data);
      setEditingCustomer(null);
      toast.success('Perfil do cliente atualizado!');
    } catch (e) { toast.error('Erro ao atualizar cliente'); }
  };

  const updateOrder = async () => {
    if (!editingOrder) return;
    try {
      const { id, ...data } = editingOrder;
      await updateDoc(doc(db, 'orders', id), data);
      setEditingOrder(null);
      toast.success('Pedido atualizado!');
    } catch (e) { toast.error('Erro ao atualizar pedido'); }
  };

  const deleteOrder = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este pedido permanentemente? Esta ação não pode ser desfeita.')) return;
    try {
      await deleteDoc(doc(db, 'orders', id));
      if (editingOrder?.id === id) setEditingOrder(null);
      toast.success('Pedido excluído com sucesso!');
    } catch (e) {
      toast.error('Erro ao excluir pedido');
    }
  };

  const deleteCustomer = async (id: string) => {
    if (!confirm('Excluir perfil do cliente permanentemente?')) return;
    try {
      await deleteDoc(doc(db, 'customers', id));
      toast.success('Cliente removido');
    } catch (e) { toast.error('Erro ao remover cliente'); }
  };

  // CUSTOMIZATIONS CRUD
  const saveCustomization = async () => {
    if (!newCustomization.name) return;
    try {
      const price = parsePrice(newCustomization.price || '0');
      await addDoc(collection(db, 'customizations'), { ...newCustomization, price });
      setNewCustomization({ name: '', type: 'side', price: '', image: '' });
      toast.success('Customização adicionada!');
    } catch (e) { toast.error('Erro ao salvar customização'); }
  };

  const saveMonthlyCustomization = async () => {
    if (!newMonthlyCustomization.name) {
      toast.error('Informe o nome do adicional / extra');
      return;
    }
    try {
      const price = parsePrice(newMonthlyCustomization.price || '0');
      const scope = newMonthlyCustomization.menuScope || 'monthly';
      await addDoc(collection(db, 'customizations'), {
        ...newMonthlyCustomization,
        type: 'monthly_extra',
        menuScope: scope,
        price
      });
      setNewMonthlyCustomization({
        name: '',
        type: 'monthly_extra',
        price: '',
        image: '',
        description: '',
        applicableWeeks: [1, 2, 3, 4],
        menuScope: 'monthly'
      });
      toast.success(
        scope === 'weekly' 
          ? 'Extra adicionado ao Weekly Menu!' 
          : scope === 'both' 
            ? 'Extra adicionado ao Weekly e Monthly!' 
            : 'Extra adicionado ao Monthly Plan!'
      );
    } catch (e) {
      toast.error('Erro ao salvar extra');
    }
  };

  const updateCustomization = async () => {
    if (!editingCustomization) return;
    try {
      const { id, ...data } = editingCustomization;
      const price = parsePrice(data.price.toString());
      await updateDoc(doc(db, 'customizations', id), { 
        ...data, 
        price,
        menuScope: data.menuScope || (data.type === 'monthly_extra' ? 'monthly' : undefined)
      });
      setEditingCustomization(null);
      toast.success('Customização atualizada!');
    } catch (e) { toast.error('Erro ao atualizar customização'); }
  };

  const deleteCustomization = async (id: string) => {
    if (!confirm('Excluir esta customização?')) return;
    try {
      await deleteDoc(doc(db, 'customizations', id));
      toast.success('Customização removida');
    } catch (e) { toast.error('Erro ao remover customização'); }
  };

  const copyMenuLink = async () => {
    const url = `${window.location.origin}/#/order/${slug}`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        toast.success('Sucesso! Link do cardápio copiado!');
      } else {
        // Fallback for non-secure contexts or older browsers
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
        toast.success('Sucesso! Link do cardápio copiado!');
      }
    } catch (err) {
      toast.error('Erro ao copiar link');
    }
  };

  const toggleWeeklyItem = async (itemId: string) => {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;
    
    const currentIsWeekly = Boolean(item.isWeekly);
    const newIsWeekly = !currentIsWeekly;
    
    try {
      await updateDoc(doc(db, 'menu', itemId), { isWeekly: newIsWeekly });
      toast.success(newIsWeekly ? 'Item adicionado ao Weekly Menu!' : 'Item removido do Weekly Menu!');
    } catch (e) { toast.error('Erro ao atualizar Weekly Menu'); }
  };

  const toggleItemInWeek = async (itemId: string, week: number) => {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;
    
    const currentWeeks = Array.isArray(item.weeks) ? item.weeks : [];
    let newWeeks: number[];
    if (currentWeeks.includes(week)) {
      newWeeks = currentWeeks.filter(w => w !== week);
    } else {
      newWeeks = [...currentWeeks, week].sort();
    }
    
    try {
      await updateDoc(doc(db, 'menu', itemId), { weeks: newWeeks });
      toast.success(`Item ${newWeeks.includes(week) ? 'adicionado à' : 'removido da'} Semana ${week}!`);
    } catch (e) { toast.error('Erro ao atualizar cardápio'); }
  };

  const saveNotificationPhone = async () => {
    try {
      await setDoc(doc(db, 'settings', 'notifications'), { phone: notificationPhone }, { merge: true });
      toast.success('Telefone de notificações salvo!');
    } catch (e) {
      toast.error('Erro ao salvar telefone');
    }
  };

  const isSameDay = (d1: Date, d2: Date) => {
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  const getOrderDisplayDate = (order: Order): Date => {
    if (order.deliveryDate) {
      const parts = order.deliveryDate.split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d;
      }
      const parsed = new Date(order.deliveryDate);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    if (order.createdAt) {
      if (order.createdAt.seconds) {
        return new Date(order.createdAt.seconds * 1000);
      }
      const parsed = new Date(order.createdAt);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  };

  const getWeekDays = (baseDate: Date) => {
    const start = new Date(baseDate);
    const day = start.getDay(); // 0 is Sunday
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const formatWeekPeriodTitle = (start: Date, end: Date) => {
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const startDay = start.getDate();
    const endDay = end.getDate();
    const monthName = months[end.getMonth()];
    const year = end.getFullYear();
    return `Semana de ${startDay} a ${endDay} de ${monthName} de ${year}`;
  };

  const handleUpdateOrderPaymentStatus = async (orderId: string, status: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { paymentStatus: status });
      if (viewingOrderDetails && viewingOrderDetails.id === orderId) {
        setViewingOrderDetails(prev => prev ? { ...prev, paymentStatus: status } : null);
      }
      toast.success('Status de pagamento atualizado!');
    } catch (e) {
      toast.error('Erro ao atualizar pagamento');
    }
  };

  const handleToggleProductionStatus = async (orderId: string, currentStatus?: string) => {
    const nextStatus = currentStatus === 'ready' 
      ? 'pending' 
      : currentStatus === 'in_progress' 
        ? 'ready' 
        : 'in_progress';
    try {
      await updateDoc(doc(db, 'orders', orderId), { productionStatus: nextStatus });
      if (viewingOrderDetails && viewingOrderDetails.id === orderId) {
        setViewingOrderDetails(prev => prev ? { ...prev, productionStatus: nextStatus } : null);
      }
      toast.success(`Produção: ${nextStatus === 'ready' ? 'Pronto' : nextStatus === 'in_progress' ? 'Em Preparo' : 'Pendente'}`);
    } catch (e) {
      toast.error('Erro ao atualizar produção');
    }
  };

  const handleToggleDeliveryStatus = async (orderId: string, currentDelivery?: string, currentStatus?: string) => {
    const isDelivered = currentDelivery === 'delivered' || currentStatus === 'delivered';
    const newDeliveryStatus = isDelivered ? 'pending' : 'delivered';
    const newStatus = isDelivered ? 'pending' : 'delivered';
    try {
      await updateDoc(doc(db, 'orders', orderId), { 
        deliveryStatus: newDeliveryStatus,
        status: newStatus 
      });
      if (viewingOrderDetails && viewingOrderDetails.id === orderId) {
        setViewingOrderDetails(prev => prev ? { 
          ...prev, 
          deliveryStatus: newDeliveryStatus, 
          status: newStatus 
        } : null);
      }
      toast.success(isDelivered ? 'Entrega marcada como A Entregar' : 'Pedido marcado como Entregue!');
    } catch (e) {
      toast.error('Erro ao atualizar entrega');
    }
  };

  const printOrderTicket = (order: Order) => {
    const printWindow = window.open('', '_blank', 'width=450,height=700');
    if (!printWindow) {
      toast.error('Por favor, permita popups para imprimir a comanda');
      return;
    }
    
    const formattedDate = order.createdAt?.seconds 
      ? new Date(order.createdAt.seconds * 1000).toLocaleString('pt-BR')
      : new Date().toLocaleString('pt-BR');

    const itemsHtml = order.items.map(item => `
      <div style="border-bottom: 1px dashed #ccc; padding: 8px 0;">
        <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 14px;">
          <span>${item.quantity}x ${item.name}</span>
          <span>$ ${(item.price * item.quantity).toFixed(2)}</span>
        </div>
        ${item.week ? `<div style="font-size: 11px; color: #555; text-transform: uppercase;">Semana ${item.week}</div>` : ''}
        ${item.exclusions && item.exclusions.length > 0 ? `
          <div style="color: #c00; font-size: 12px; margin-top: 3px; font-weight: bold;">
            ↳ SEM: ${item.exclusions.join(', ')}
          </div>
        ` : ''}
        ${item.customizations && item.customizations.length > 0 ? `
          <div style="color: #006600; font-size: 12px; margin-top: 2px;">
            ↳ TROCAS / EXTRAS: ${item.customizations.map((c: any) => `${c.name} ${c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}`).join(', ')}
          </div>
        ` : ''}
      </div>
    `).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Comanda - ${order.customerName}</title>
          <style>
            @page { margin: 10mm; size: auto; }
            body {
              font-family: monospace, sans-serif;
              margin: 0;
              padding: 10px;
              color: #000;
              background: #fff;
              max-width: 380px;
              margin: auto;
            }
            .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 10px; }
            .title { font-size: 20px; font-weight: bold; margin: 0; }
            .subtitle { font-size: 11px; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px; }
            .section { margin: 10px 0; font-size: 13px; }
            .meta { font-size: 12px; border-bottom: 1px dashed #000; padding-bottom: 8px; margin-bottom: 8px; }
            .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 10px; border-top: 2px solid #000; padding-top: 6px; }
            .obs { background: #f0f0f0; padding: 6px; font-size: 12px; margin-top: 10px; border-radius: 4px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">RAIZZ MEALS</h1>
            <p class="subtitle">Comanda de Cozinha & Entrega</p>
            <div style="font-size: 12px; margin-top: 5px;">Pedido: #${order.id ? order.id.slice(-6).toUpperCase() : 'N/A'}</div>
          </div>
          
          <div class="meta">
            <div><strong>Cliente:</strong> ${order.customerName}</div>
            <div><strong>Telefone:</strong> ${order.customerPhone}</div>
            <div><strong>Entrega:</strong> ${order.deliveryDate || 'Data padrão'} ${order.scheduledTime ? `• ${order.scheduledTime}` : ''}</div>
            <div><strong>Tipo:</strong> ${order.deliveryType === 'pickup' ? 'RETIRADA' : 'DELIVERY'}</div>
            ${order.address ? `<div><strong>Endereço:</strong> ${order.address} ${order.apt ? `(Apt ${order.apt})` : ''} - ${order.city || ''}</div>` : ''}
            <div style="font-size: 10px; color: #666; margin-top: 4px;">Criado em: ${formattedDate}</div>
          </div>

          <div class="section">
            <div style="font-weight: bold; font-size: 13px; text-transform: uppercase; margin-bottom: 6px;">Itens:</div>
            ${itemsHtml}
          </div>

          ${order.observations ? `
            <div class="obs">
              <strong>Observações:</strong> ${order.observations}
            </div>
          ` : ''}

          <div class="total">
            TOTAL: $ ${order.total.toFixed(2)}
          </div>

          <div style="text-align: center; margin-top: 20px; font-size: 11px; color: #888;">
            Impresso em ${new Date().toLocaleTimeString()}
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const generateKitchenSummary = () => {
    const summary: { [key: string]: number } = {};
    orders.forEach(order => {
      order.items.forEach(item => {
        const weekTag = item.week && order.menuMode === 'monthly' ? `[Semana ${item.week}] ` : '';
        const extraTag = item.isMonthlyExtra ? ' [EXTRA SEMANAL]' : '';
        const key = `${weekTag}${item.name}${extraTag}${item.exclusions?.length ? ` (Sem: ${item.exclusions.join(', ')})` : ''}${item.customizations?.length ? ` (Extras: ${item.customizations.map((c: any) => c.name).join(', ')})` : ''}`;
        summary[key] = (summary[key] || 0) + item.quantity;
      });
    });

    const text = Object.entries(summary)
      .map(([name, qty]) => `${qty}x ${name}`)
      .join('\n');

    if (!text) {
      toast.error('Nenhum pedido para resumir');
      return;
    }

    const blob = new Blob([`RESUMO PARA COZINHA\n\n${text}`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumo-cozinha-${new Date().toLocaleDateString()}.txt`;
    a.click();
    toast.success('Resumo gerado!');
  };

  // Helper to extract customer's birthday either from customer doc or linked orders
  const getCustomerBirthday = (customer: Customer): string => {
    if (customer.birthday && customer.birthday.trim()) return customer.birthday.trim();
    const relatedOrder = orders.find(o => o.customerPhone === customer.phone && o.customerBirthday);
    return relatedOrder?.customerBirthday?.trim() || '';
  };

  // Helper to check if a customer's birthday falls in the current week (Sunday to Saturday)
  const isBirthdayThisWeek = (birthdayStr?: string | null, refDate: Date = new Date()): boolean => {
    if (!birthdayStr || typeof birthdayStr !== 'string') return false;
    const clean = birthdayStr.trim();
    if (!clean) return false;

    // Extract numerical parts
    const parts = clean.split(/[/.-]/).map(p => parseInt(p, 10)).filter(n => !isNaN(n));
    if (parts.length < 2) return false;

    // Current week: Sunday to Saturday
    const currentDayOfWeek = refDate.getDay(); // 0 = Sun
    const startOfWeek = new Date(refDate);
    startOfWeek.setDate(refDate.getDate() - currentDayOfWeek);
    startOfWeek.setHours(0, 0, 0, 0);

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      weekDays.push({ month: d.getMonth() + 1, day: d.getDate() });
    }

    const candidates: { month: number; day: number }[] = [];

    if (parts.length === 2) {
      const [p1, p2] = parts;
      if (p1 > 12 && p2 <= 12) {
        candidates.push({ day: p1, month: p2 }); // DD/MM
      } else if (p2 > 12 && p1 <= 12) {
        candidates.push({ month: p1, day: p2 }); // MM/DD
      } else if (p1 <= 12 && p2 <= 31) {
        candidates.push({ month: p1, day: p2 }); // MM/DD
        if (p2 <= 12 && p1 <= 31 && p1 !== p2) {
          candidates.push({ month: p2, day: p1 }); // DD/MM
        }
      }
    } else if (parts.length >= 3) {
      if (parts[0] > 1900) {
        // YYYY-MM-DD
        candidates.push({ month: parts[1], day: parts[2] });
      } else if (parts[2] > 1900) {
        // DD/MM/YYYY or MM/DD/YYYY
        const [p1, p2] = parts;
        if (p1 > 12 && p2 <= 12) {
          candidates.push({ day: p1, month: p2 });
        } else if (p2 > 12 && p1 <= 12) {
          candidates.push({ month: p1, day: p2 });
        } else {
          candidates.push({ month: p1, day: p2 });
          if (p2 <= 12 && p1 !== p2) {
            candidates.push({ month: p2, day: p1 });
          }
        }
      }
    }

    return candidates.some(c => 
      weekDays.some(w => w.month === c.month && w.day === c.day)
    );
  };
  const saveResetConfig = async (type: 'vegetarian' | 'animal') => {
    try {
      await setDoc(doc(db, 'resetConfigs', type), resetConfigs[type]);
      toast.success(`Configuração ${type} salva!`);
    } catch (e) { toast.error('Erro ao salvar reset'); }
  };

  const moveItem = async (itemId: string, direction: 'up' | 'down', weekItems: MenuItem[]) => {
    const index = weekItems.findIndex(i => i.id === itemId);
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === weekItems.length - 1) return;

    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    const current = weekItems[index];
    const other = weekItems[otherIndex];

    try {
      await updateDoc(doc(db, 'menu', current.id), { order: other.order });
      await updateDoc(doc(db, 'menu', other.id), { order: current.order });
    } catch (e) { toast.error('Erro ao reordenar'); }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background Image for Admin Login */}
        <div 
          className="absolute inset-0 z-[-2] bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: 'url("https://i.ibb.co/ZZ3fqqq/1776116064918.png")' }}
        />
        <div className="absolute inset-0 z-[-1] bg-primary/80 backdrop-blur-xl" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="glass bg-primary/40 backdrop-blur-3xl p-12 rounded-[3rem] w-full max-w-md shadow-2xl border border-white/10 text-center"
        >
          <div className="w-24 h-24 bg-primary rounded-full flex items-center justify-center mx-auto mb-8 shadow-xl border-4 border-white/10">
            <img src="https://i.ibb.co/YH72yg9/patitour-2026-03-27-T080320-271.png" className="h-16" referrerPolicy="no-referrer" />
          </div>
          <h2 className="serif-italic text-accent text-4xl mb-2">Painel Admin</h2>
          <p className="text-bg-light/40 text-[10px] font-bold uppercase tracking-[0.3em] mb-8">Acesso Restrito</p>
          
          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-4">Senha</label>
              <input 
                type="password" 
                placeholder="••••••••" 
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30 transition-all" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
              />
            </div>
            <button className="w-full py-4 bg-accent text-primary font-bold rounded-2xl hover:bg-white transition-all shadow-lg shadow-accent/10 mt-4">
              Entrar no Sistema
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row relative z-10 md:overflow-hidden">
      {/* Sidebar */}
      <div className="w-full md:w-72 glass bg-primary/40 backdrop-blur-3xl border-r border-white/10 md:h-screen p-8 flex flex-col gap-12">
        <div className="flex flex-col items-center gap-6">
          <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center shadow-lg border-2 border-white/10">
            <img src="https://i.ibb.co/YH72yg9/patitour-2026-03-27-T080320-271.png" className="h-12" referrerPolicy="no-referrer" />
          </div>
          <div className="flex flex-col items-center">
            <span className="serif-italic text-accent text-4xl tracking-tight">Raizz</span>
            <span className="text-bg-light font-sans font-bold text-[9px] uppercase tracking-[0.4em] -mt-1 opacity-60">Painel Admin</span>
          </div>
        </div>
        <nav className="flex-1 space-y-2">
          <button onClick={() => setActiveTab('menu')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'menu' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Utensils size={16} /> Cardápio</button>
          <button onClick={() => setActiveTab('orders')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'orders' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Package size={16} /> Pedidos</button>
          <button onClick={() => setActiveTab('customizations')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'customizations' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Settings size={16} /> Customizações</button>
          <button onClick={() => setActiveTab('monthly_customizations')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'monthly_customizations' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Sparkles size={16} /> Extras (Weekly / Monthly)</button>
          <button onClick={() => setActiveTab('plans')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'plans' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Calendar size={16} /> Planos</button>
          <button onClick={() => setActiveTab('crm')} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] ${activeTab === 'crm' ? 'bg-accent text-primary shadow-md shadow-accent/10' : 'text-bg-light/40 hover:bg-white/5'}`}><Users size={16} /> Clientes</button>
          
          <div className="pt-6 mt-6 border-t border-white/10 space-y-2">
            <button onClick={copyMenuLink} className="w-full flex items-center gap-4 p-4 rounded-2xl text-accent hover:bg-white/5 transition-all font-bold tracking-widest uppercase text-[10px]">
              <Share2 size={16} /> Copiar Link
            </button>
          </div>
        </nav>
        <button onClick={() => setIsLoggedIn(false)} className="flex items-center gap-4 p-4 text-red-400 hover:bg-red-400/10 rounded-2xl transition-all font-bold tracking-widest uppercase text-[10px] mt-auto"><LogOut size={16} /> Sair</button>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 md:p-12 overflow-y-auto bg-transparent">
        {activeTab === 'menu' && (
          <div className="space-y-12">
            {/* Online Banner */}
            <div className="glass bg-primary/40 backdrop-blur-2xl p-8 rounded-[2rem] border border-white/10 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center md:text-left">
                <h3 className="text-accent font-bold text-xl">Seu Cardápio Digital está Online!</h3>
                <p className="text-bg-light/60 text-sm">Compartilhe o link abaixo com seus clientes:</p>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-2">
                  <code className="bg-white/5 px-3 py-1 rounded-lg text-bg-light/40 text-xs font-mono border border-white/5">
                    {`${window.location.origin}/#/order/${slug}`}
                  </code>
                  <button 
                    onClick={copyMenuLink}
                    className="text-accent font-bold text-[10px] uppercase tracking-widest hover:text-white transition-all"
                  >
                    COPIAR LINK
                  </button>
                </div>
              </div>
              <button 
                onClick={() => setIsPreviewOpen(true)}
                className="bg-accent text-primary px-8 py-4 rounded-2xl font-bold hover:bg-white transition-all shadow-lg shadow-accent/10 whitespace-nowrap"
              >
                Ver Cardápio
              </button>
            </div>

            {/* Notification Settings */}
            <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
              <h3 className="serif-italic text-accent text-2xl">Notificações de Pedidos (WhatsApp)</h3>
              <div className="flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Número USA para receber pedidos (Ex: +1 555 123 4567)</label>
                  <input 
                    type="text" 
                    placeholder="+1 (000) 000-0000" 
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" 
                    value={notificationPhone} 
                    onChange={e => setNotificationPhone(e.target.value)} 
                  />
                </div>
                <button onClick={saveNotificationPhone} className="bg-accent text-primary px-8 py-3 rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-white transition-all">Salvar Telefone</button>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="serif-italic text-accent text-5xl">Gerenciar Cardápio</h2>
              <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">Organize seus produtos e categorias por menu</p>
            </div>

            {/* Menu Mode Selector - 3 Big Buttons + Library */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <button 
                onClick={() => setMenuMode('library')}
                className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3 ${menuMode === 'library' ? 'bg-accent text-primary border-accent shadow-xl' : 'bg-primary/20 border-white/10 text-bg-light/40 hover:bg-white/5'}`}
              >
                <Utensils size={24} />
                <span className="font-bold uppercase tracking-widest text-[10px]">Biblioteca</span>
              </button>
              <button 
                onClick={() => { setMenuMode('weekly'); setActiveWeek(1); }}
                className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3 ${menuMode === 'weekly' ? 'bg-accent text-primary border-accent shadow-xl' : 'bg-primary/20 border-white/10 text-bg-light/40 hover:bg-white/5'}`}
              >
                <Calendar size={24} />
                <span className="font-bold uppercase tracking-widest text-[10px]">Weekly Menu</span>
              </button>
              <button 
                onClick={() => { setMenuMode('monthly'); setActiveWeek(1); }}
                className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3 ${menuMode === 'monthly' ? 'bg-accent text-primary border-accent shadow-xl' : 'bg-primary/20 border-white/10 text-bg-light/40 hover:bg-white/5'}`}
              >
                <Package size={24} />
                <span className="font-bold uppercase tracking-widest text-[10px]">Monthly Plan</span>
              </button>
              <button 
                onClick={() => setMenuMode('reset')}
                className={`p-6 rounded-[2rem] border transition-all flex flex-col items-center gap-3 ${menuMode === 'reset' ? 'bg-accent text-primary border-accent shadow-xl' : 'bg-primary/20 border-white/10 text-bg-light/40 hover:bg-white/5'}`}
              >
                <Smartphone size={24} />
                <span className="font-bold uppercase tracking-widest text-[10px]">RESET</span>
              </button>
            </div>

            {menuMode === 'library' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Category Management */}
                <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                  <h3 className="serif-italic text-accent text-2xl">Categorias</h3>
                  <div className="flex gap-2">
                    <input type="text" placeholder="Nome da Categoria" className="flex-1 bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newCategory.name} onChange={e => setNewCategory({...newCategory, name: e.target.value})} />
                    <button onClick={saveCategory} className="bg-accent text-primary p-3 rounded-xl hover:bg-white transition-all shadow-md shadow-accent/10"><Plus/></button>
                  </div>
                  <div className="space-y-2">
                    {categories.map((cat, idx) => (
                      <div key={cat.id} className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col gap-1">
                            <button onClick={() => moveCategory(cat.id, 'up')} disabled={idx === 0} className="text-bg-light/20 hover:text-accent disabled:opacity-0"><ChevronUp size={14}/></button>
                            <button onClick={() => moveCategory(cat.id, 'down')} disabled={idx === categories.length - 1} className="text-bg-light/20 hover:text-accent disabled:opacity-0"><ChevronDown size={14}/></button>
                          </div>
                          <span className="text-bg-light font-bold text-sm tracking-tight">{cat.name}</span>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setEditingCategory(cat)} className="p-2 text-accent hover:bg-white/10 rounded-lg transition-all"><Edit2 size={16}/></button>
                          <button onClick={() => deleteCategory(cat.id)} className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-all"><Trash2 size={16}/></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Menu Item Form */}
                <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                  <h3 className="serif-italic text-accent text-2xl">Novo Produto (Biblioteca)</h3>
                  <div className="space-y-4">
                    <input type="text" placeholder="Nome do Prato" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
                    <textarea placeholder="Descrição curta" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 h-24 focus:outline-none focus:border-accent/30" value={newItem.description} onChange={e => setNewItem({...newItem, description: e.target.value})} />
                    
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Ingredientes para Exclusão (separados por vírgula)</label>
                      <input type="text" placeholder="Ex: Cebola, Alho, Pimenta" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newItem.exclusions} onChange={e => setNewItem({...newItem, exclusions: e.target.value})} />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Customizações Disponíveis (Sides/Swaps dos outros menus)</label>
                      <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-white/5 rounded-xl border border-white/10">
                        {globalCustomizations.filter(c => !isExtraCustomization(c)).length === 0 ? (
                          <p className="text-[11px] text-bg-light/40 italic p-2 col-span-2">Nenhum side/swap regular cadastrado.</p>
                        ) : (
                          globalCustomizations.filter(c => !isExtraCustomization(c)).map(cust => (
                            <label key={cust.id} className="flex items-center gap-2 text-xs text-bg-light/70 cursor-pointer hover:text-accent transition-colors">
                              <input 
                                type="checkbox" 
                                className="accent-accent"
                                checked={newItem.customizationIds?.includes(cust.id)}
                                onChange={e => {
                                  const ids = newItem.customizationIds || [];
                                  if (e.target.checked) {
                                    setNewItem({...newItem, customizationIds: [...ids, cust.id]});
                                  } else {
                                    setNewItem({...newItem, customizationIds: ids.filter((id: string) => id !== cust.id)});
                                  }
                                }}
                              />
                              <span className="truncate">{cust.name} ({cust.type === 'side' ? 'Side' : 'Swap'})</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Novo Campo: Customizações Extras */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between ml-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-accent flex items-center gap-1.5">
                          <Sparkles size={12} /> Customizações Extras (Doces, Sobremesas & Upsells)
                        </label>
                        <span className="text-[9px] text-bg-light/40 uppercase">Cobrados à parte</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-white/5 rounded-xl border border-accent/20">
                        {globalCustomizations.filter(c => isExtraCustomization(c)).length === 0 ? (
                          <p className="text-[11px] text-bg-light/40 italic p-2 col-span-2">Nenhum adicional extra cadastrado. Crie na aba "Extras".</p>
                        ) : (
                          globalCustomizations.filter(c => isExtraCustomization(c)).map(cust => {
                            const isChecked = (newItem.monthlyCustomizationIds?.includes(cust.id)) || (newItem.customizationIds?.includes(cust.id));
                            return (
                              <label key={cust.id} className="flex items-center gap-2 text-xs text-bg-light/80 cursor-pointer hover:text-accent transition-colors p-1 rounded-lg hover:bg-white/5">
                                <input 
                                  type="checkbox" 
                                  className="accent-accent"
                                  checked={isChecked}
                                  onChange={e => {
                                    const mIds = newItem.monthlyCustomizationIds || [];
                                    const cIds = newItem.customizationIds || [];
                                    if (e.target.checked) {
                                      setNewItem({
                                        ...newItem,
                                        monthlyCustomizationIds: [...mIds, cust.id],
                                        customizationIds: [...cIds.filter(id => id !== cust.id), cust.id]
                                      });
                                    } else {
                                      setNewItem({
                                        ...newItem,
                                        monthlyCustomizationIds: mIds.filter((id: string) => id !== cust.id),
                                        customizationIds: cIds.filter((id: string) => id !== cust.id)
                                      });
                                    }
                                  }}
                                />
                                <span className="truncate font-medium">{cust.name}</span>
                                <span className="text-accent text-[10px] ml-auto font-bold">+${cust.price.toFixed(2)}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <input type="text" placeholder="Preço ($ 0,00)" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newItem.price} onChange={e => setNewItem({...newItem, price: e.target.value})} />
                      <select className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newItem.categoryId} onChange={e => setNewItem({...newItem, categoryId: e.target.value})}>
                        <option value="" className="bg-primary text-bg-light">Categoria</option>
                        {categories.map(cat => <option key={cat.id} value={cat.id} className="bg-primary text-bg-light">{cat.name}</option>)}
                      </select>
                    </div>
                    <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
                      <input
                        type="checkbox"
                        id="new-monthly-extra"
                        className="w-4 h-4 accent-accent cursor-pointer"
                        checked={newItem.isMonthlyExtra !== undefined ? newItem.isMonthlyExtra : false}
                        onChange={e => setNewItem({...newItem, isMonthlyExtra: e.target.checked})}
                      />
                      <label htmlFor="new-monthly-extra" className="text-xs text-bg-light cursor-pointer select-none">
                        <span className="font-bold text-accent">Extra no Plano Mensal</span>
                        <p className="text-[10px] text-bg-light/50">Cobrado à parte e não desconta refeições do plano</p>
                      </label>
                    </div>
                    <div className="flex flex-col gap-4">
                      <div className="h-40 border-2 border-dashed border-white/10 rounded-[2rem] flex flex-col items-center justify-center p-4 relative overflow-hidden bg-white/5 hover:bg-white/10 transition-all group">
                        {newItem.image ? <img src={newItem.image} className="absolute inset-0 w-full h-full object-cover" /> : <><Upload className="text-bg-light/20 mb-2 group-hover:scale-110 transition-transform" size={32} /><p className="text-bg-light/30 text-[10px] font-bold uppercase tracking-widest">Upload Imagem</p></>}
                        <input type="file" accept="image/*" onChange={e => handleImageUpload(e)} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </div>
                      <button onClick={saveMenuItem} className="py-4 bg-accent text-primary font-bold rounded-2xl hover:bg-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent/10"><Plus size={20} /> Adicionar à Biblioteca</button>
                    </div>
                  </div>
                </div>

                {/* Library List */}
                <div className="lg:col-span-2 space-y-6">
                  <h3 className="serif-italic text-accent text-2xl">Produtos Cadastrados</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {menuItems.map(item => (
                      <div key={item.id} className="glass bg-primary/30 backdrop-blur-xl p-4 rounded-[1.5rem] flex gap-4 items-center shadow-xl border border-white/10 hover:border-white/30 transition-all">
                        <img src={item.image} className="w-20 h-20 rounded-2xl object-cover shadow-sm border border-white/10" referrerPolicy="no-referrer" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-bg-light font-bold text-sm truncate">{item.name}</h4>
                          </div>
                          <p className="text-accent font-bold text-xs">$ {item.price.toFixed(2)}</p>
                          <p className="text-bg-light/40 text-[8px] font-bold uppercase tracking-[0.2em] mt-0.5 truncate">{categories.find(c => c.id === item.categoryId)?.name || 'Sem Categoria'}</p>
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() => toggleMonthlyExtra(item)}
                              title={isMonthlyExtraItem(item, categories, globalCustomizations) ? "Clique para tornar Prato Regular" : "Clique para tornar Extra Mensal"}
                              className={`px-2 py-0.5 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-all border ${
                                isMonthlyExtraItem(item, categories, globalCustomizations)
                                  ? 'bg-accent/20 text-accent border-accent/40 hover:bg-accent/30'
                                  : 'bg-white/5 text-bg-light/40 border-white/10 hover:text-bg-light/80 hover:bg-white/10'
                              }`}
                            >
                              {isMonthlyExtraItem(item, categories, globalCustomizations) ? '★ Extra Mensal (+$)' : 'Prato Regular'}
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button onClick={() => setEditingItem(item)} className="p-2 bg-white/5 text-bg-light/60 rounded-xl hover:bg-accent hover:text-primary transition-all"><Edit2 size={14}/></button>
                          <button onClick={() => deleteItem(item.id)} className="p-2 bg-red-500/20 text-red-400 rounded-xl hover:bg-red-500 hover:text-white transition-all"><Trash2 size={14}/></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {(menuMode === 'weekly' || menuMode === 'monthly') && (
              <div className="space-y-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-primary/20 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10">
                  <div className="space-y-2">
                    <h3 className="serif-italic text-accent text-3xl">
                      {menuMode === 'weekly' ? 'Weekly Menu' : `Monthly Plan - Semana ${activeWeek}`}
                    </h3>
                    <p className="text-bg-light/60 text-[10px] font-bold uppercase tracking-widest">
                      {menuMode === 'weekly' 
                        ? 'Cardápio de compras avulsas da semana (Independente)' 
                        : 'Selecione e ordene os pratos de cada semana'}
                    </p>
                  </div>

                  {menuMode === 'monthly' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] font-bold uppercase tracking-widest text-bg-light/40">Visualizar:</span>
                        {[1, 2, 3, 4].map(w => (
                          <button
                            key={w}
                            onClick={() => setActiveWeek(w)}
                            className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                              activeWeek === w ? 'bg-accent text-primary shadow-lg font-black' : 'bg-white/5 text-bg-light/40 hover:bg-white/10'
                            }`}
                          >
                            Semana {w}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Selection from Library */}
                  <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                    <h3 className="serif-italic text-accent text-2xl">Biblioteca de Pratos</h3>
                    <div className="space-y-3">
                      {menuItems.map(item => {
                        const isInCurrentMenu = menuMode === 'weekly'
                          ? Boolean(item.isWeekly)
                          : (Array.isArray(item.weeks) && item.weeks.includes(activeWeek));

                        return (
                          <div key={item.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${isInCurrentMenu ? 'bg-accent/10 border-accent/40' : 'bg-white/5 border-white/5 opacity-60'}`}>
                            <div className="flex items-center gap-4">
                              <img src={item.image} className="w-12 h-12 rounded-xl object-cover" />
                              <div>
                                <h4 className="text-bg-light font-bold text-sm">{item.name}</h4>
                                <p className="text-bg-light/40 text-[8px] uppercase tracking-widest">{categories.find(c => c.id === item.categoryId)?.name}</p>
                              </div>
                            </div>
                            <button 
                              onClick={() => menuMode === 'weekly' ? toggleWeeklyItem(item.id) : toggleItemInWeek(item.id, activeWeek)}
                              className={`p-2 rounded-xl transition-all ${isInCurrentMenu ? 'bg-accent text-primary' : 'bg-white/10 text-bg-light/40 hover:bg-white/20'}`}
                            >
                              {isInCurrentMenu ? <Check size={18} /> : <Plus size={18} />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Order in Menu */}
                  <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                    <h3 className="serif-italic text-accent text-2xl">Ordem no Cardápio</h3>
                    <div className="space-y-3">
                      {menuItems
                        .filter(item => {
                          if (menuMode === 'weekly') {
                            return Boolean(item.isWeekly);
                          }
                          return Array.isArray(item.weeks) && item.weeks.includes(activeWeek);
                        })
                        .sort((a, b) => (a.order || 0) - (b.order || 0))
                        .map((item, idx, arr) => (
                          <div key={item.id} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                            <div className="flex items-center gap-4">
                              <span className="text-accent font-bold text-xs opacity-40">#{idx + 1}</span>
                              <h4 className="text-bg-light font-bold text-sm">{item.name}</h4>
                            </div>
                            <div className="flex gap-2">
                              <button 
                                onClick={() => moveItem(item.id, 'up', arr)} 
                                disabled={idx === 0}
                                className="p-2 text-bg-light/20 hover:text-accent disabled:opacity-0"
                              >
                                <ChevronUp size={18} />
                              </button>
                              <button 
                                onClick={() => moveItem(item.id, 'down', arr)} 
                                disabled={idx === arr.length - 1}
                                className="p-2 text-bg-light/20 hover:text-accent disabled:opacity-0"
                              >
                                <ChevronDown size={18} />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {menuMode === 'reset' && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {['vegetarian', 'animal'].map((type) => (
                  <div key={type} className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[3rem] space-y-6 shadow-xl border border-white/10">
                    <h3 className="serif-italic text-accent text-3xl capitalize">{type === 'animal' ? 'Animal Protein Option - Gut Reset' : 'Vegetarian Option - Gut Reset'}</h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Imagem do Programa</label>
                        <div className="flex items-center gap-4">
                          {resetConfigs[type]?.image && (
                            <img src={resetConfigs[type].image} className="w-16 h-16 rounded-xl object-cover border border-white/10" alt="Preview" />
                          )}
                          <label className="flex-1 cursor-pointer bg-white/5 border border-white/10 border-dashed rounded-xl p-4 text-center hover:border-accent/40 transition-all">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40">
                              {resetConfigs[type]?.image ? 'Alterar Imagem' : 'Upload Imagem'}
                            </span>
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, `reset_${type}` as any)} />
                          </label>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Cardápio Completo (Texto Corrido)</label>
                        <textarea 
                          placeholder="Descreva o programa completo aqui..." 
                          className="w-full bg-white/5 border border-white/10 rounded-2xl p-6 text-bg-light placeholder:text-bg-light/20 h-96 focus:outline-none focus:border-accent/30 leading-relaxed" 
                          value={resetConfigs[type]?.text || ''} 
                          onChange={e => setResetConfigs({...resetConfigs, [type]: {...(resetConfigs[type] || {}), text: e.target.value}})} 
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Valor Total do Programa ($)</label>
                        <input 
                          type="text" 
                          placeholder="0,00" 
                          className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-bg-light focus:outline-none focus:border-accent/30 font-bold text-xl" 
                          value={resetConfigs[type]?.price || ''} 
                          onChange={e => setResetConfigs({...resetConfigs, [type]: {...(resetConfigs[type] || {}), price: e.target.value}})} 
                        />
                      </div>
                      <button 
                        onClick={() => saveResetConfig(type as 'vegetarian' | 'animal')}
                        className="w-full py-5 bg-accent text-primary font-bold rounded-2xl hover:bg-white transition-all shadow-lg shadow-accent/10 uppercase tracking-widest text-xs"
                      >
                        Salvar Configuração {type}
                      </button>
                    </div>
                  </div>
                ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="space-y-12">
            <div className="space-y-2">
              <h2 className="serif-italic text-accent text-5xl">Planos Mensais</h2>
              <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">Configure os planos de assinatura</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Plan Form */}
              <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                <h3 className="serif-italic text-accent text-2xl">Adicionar Plano</h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Nome do Plano</label>
                    <input type="text" placeholder="Ex: Light & Essential" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newPlan.name} onChange={e => setNewPlan({...newPlan, name: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Refeições/Semana</label>
                      <input type="number" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newPlan.mealsPerWeek} onChange={e => setNewPlan({...newPlan, mealsPerWeek: parseInt(e.target.value)})} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Preço Mensal ($)</label>
                      <input type="text" placeholder="0,00" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newPlan.price} onChange={e => setNewPlan({...newPlan, price: e.target.value})} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Economia (Texto)</label>
                    <input type="text" placeholder="Ex: (save $24/month)" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newPlan.savings} onChange={e => setNewPlan({...newPlan, savings: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Descrição Curta</label>
                    <input type="text" placeholder="Ex: Consistent meals, better value" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newPlan.description} onChange={e => setNewPlan({...newPlan, description: e.target.value})} />
                  </div>
                  <button onClick={savePlan} className="w-full bg-accent text-primary py-4 rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-white transition-all shadow-lg shadow-accent/10">Salvar Plano</button>
                </div>
              </div>

              {/* Plans List */}
              <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                <h3 className="serif-italic text-accent text-2xl">Planos Ativos</h3>
                <div className="space-y-4">
                  {planConfigs.map((plan, index) => (
                    <div key={plan.id} className="bg-white/5 p-6 rounded-2xl border border-white/5 flex justify-between items-center group">
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col gap-1">
                          <button onClick={() => movePlan(index, 'up')} disabled={index === 0} className="p-1 text-white/20 hover:text-accent disabled:opacity-0 transition-all"><ChevronUp size={14}/></button>
                          <button onClick={() => movePlan(index, 'down')} disabled={index === planConfigs.length - 1} className="p-1 text-white/20 hover:text-accent disabled:opacity-0 transition-all"><ChevronDown size={14}/></button>
                        </div>
                        <div>
                          <h4 className="text-accent font-bold uppercase tracking-widest text-xs mb-1">{plan.name}</h4>
                          <p className="text-bg-light/60 text-[10px] uppercase tracking-widest">{plan.mealsPerWeek} refeições/semana • ${plan.price}</p>
                          <p className="text-green-400/60 text-[9px] font-bold uppercase tracking-widest mt-1">{plan.savings}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingPlan(plan)} className="p-2 text-accent hover:bg-white/10 rounded-lg transition-all"><Edit2 size={16}/></button>
                        <button onClick={() => deletePlan(plan.id)} className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-all"><Trash2 size={16}/></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'customizations' && (
          <div className="space-y-12">
            <div className="space-y-2">
              <h2 className="serif-italic text-accent text-5xl">Customizações (Menus Regulares)</h2>
              <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">Gerencie Sides e Swaps dos cardápios tradicionais</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Customization Form */}
              <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                <h3 className="serif-italic text-accent text-2xl">Novo Acompanhamento / Troca</h3>
                <div className="space-y-4">
                  <input type="text" placeholder="Nome (Ex: Troca por Quinoa, Mix de Legumes)" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newCustomization.name} onChange={e => setNewCustomization({...newCustomization, name: e.target.value})} />

                  <div className="grid grid-cols-2 gap-4">
                    <select className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={newCustomization.type} onChange={e => setNewCustomization({...newCustomization, type: e.target.value as any})}>
                      <option value="side" className="bg-primary text-bg-light">Acompanhamento (Side)</option>
                      <option value="swap" className="bg-primary text-bg-light">Troca (Swap)</option>
                    </select>
                    <input type="text" placeholder="Valor Extra ($ 0,00)" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" value={newCustomization.price} onChange={e => setNewCustomization({...newCustomization, price: e.target.value})} />
                  </div>
                  <button onClick={saveCustomization} className="w-full py-4 bg-accent text-primary font-bold rounded-2xl hover:bg-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent/10"><Plus size={20} /> Salvar Customização</button>
                </div>
              </div>

              {/* Customization List */}
              <div className="space-y-4">
                <h3 className="serif-italic text-accent text-2xl">
                  Sides & Swaps Cadastrados ({globalCustomizations.filter(c => !isMonthlyCustomization(c)).length})
                </h3>
                {globalCustomizations.filter(c => !isMonthlyCustomization(c)).length === 0 ? (
                  <div className="glass bg-primary/20 p-8 rounded-[2rem] border border-white/10 text-center space-y-2">
                    <p className="text-bg-light/60 text-sm">Nenhum side ou swap regular cadastrado.</p>
                  </div>
                ) : (
                  globalCustomizations.filter(c => !isMonthlyCustomization(c)).map(cust => (
                    <div key={cust.id} className="glass bg-primary/30 backdrop-blur-xl p-6 rounded-[2rem] flex justify-between items-center border border-white/10">
                      <div className="flex items-center gap-4">
                        {cust.image && (
                          <img src={cust.image} className="w-12 h-12 rounded-xl object-cover border border-white/10" alt={cust.name} />
                        )}
                        <div>
                          <h4 className="text-bg-light font-bold text-lg">{cust.name}</h4>
                          <div className="flex gap-3 mt-1">
                            <span className="text-accent text-[10px] font-bold uppercase tracking-widest bg-accent/10 px-2 py-0.5 rounded-full">
                              {cust.type === 'side' ? 'Side' : 'Swap'}
                            </span>
                            <span className="text-bg-light/40 text-[10px] font-bold uppercase tracking-widest">+ ${cust.price.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingCustomization(cust)} className="p-2 text-bg-light/20 hover:text-accent transition-colors"><Edit2 size={18}/></button>
                        <button onClick={() => deleteCustomization(cust.id)} className="p-2 text-bg-light/20 hover:text-red-400 transition-colors"><Trash2 size={18}/></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* NOVA ABA: Customização Monthly */}
        {activeTab === 'monthly_customizations' && (
          <div className="space-y-10">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Sparkles className="text-accent size-8" />
                <h2 className="serif-italic text-accent text-5xl">Extras & Adicionais</h2>
              </div>
              <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">
                Cadastre doces, sobremesas, tortas, potes e adicionais para o Weekly Menu e Monthly Plan de forma 100% independente
              </p>
            </div>

            {/* Banner Informativo */}
            <div className="glass bg-accent/10 border border-accent/20 p-6 rounded-[2rem] flex items-start gap-4">
              <div className="p-3 bg-accent/20 text-accent rounded-2xl flex-shrink-0">
                <Sparkles size={22} />
              </div>
              <div className="space-y-1">
                <h4 className="text-accent font-bold text-sm">Gestão Unificada de Extras (Weekly & Monthly)</h4>
                <p className="text-bg-light/70 text-xs leading-relaxed">
                  Cadastre aqui docinhos, sobremesas, tortas inteiras ou em fatias, potes ou acompanhamentos com valores separados. 
                  Você escolhe com um clique se o item deve aparecer <strong>Apenas no Weekly Menu</strong>, <strong>Apenas no Monthly Plan</strong> (escolhendo as semanas) ou em <strong>Ambos</strong>!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Formulário Novo Extra */}
              <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[2rem] space-y-6 shadow-xl border border-white/10">
                <h3 className="serif-italic text-accent text-2xl flex items-center gap-2">
                  <Plus size={20} /> Novo Extra / Adicional
                </h3>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Nome do Adicional / Extra</label>
                    <input 
                      type="text" 
                      placeholder="Ex: Docinho de Chocolate, Torta no Pote, Spread de Cacau" 
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" 
                      value={newMonthlyCustomization.name} 
                      onChange={e => setNewMonthlyCustomization({...newMonthlyCustomization, name: e.target.value})} 
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Valor Extra Separado</label>
                      <input 
                        type="text" 
                        placeholder="Valor Extra ($ 0,00)" 
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" 
                        value={newMonthlyCustomization.price} 
                        onChange={e => setNewMonthlyCustomization({...newMonthlyCustomization, price: e.target.value})} 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Tipo de Extra</label>
                      <select 
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" 
                        value={newMonthlyCustomization.type} 
                        onChange={e => setNewMonthlyCustomization({...newMonthlyCustomization, type: e.target.value as any})}
                      >
                        <option value="monthly_extra" className="bg-primary text-bg-light">Adicional / Sobremesa / Upsell</option>
                        <option value="side" className="bg-primary text-bg-light">Acompanhamento Extra (Side)</option>
                        <option value="swap" className="bg-primary text-bg-light">Troca Especial (Swap)</option>
                      </select>
                    </div>
                  </div>

                  {/* Upload de Imagem */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Foto / Imagem do Extra</label>
                    <div className="flex items-center gap-4">
                      {newMonthlyCustomization.image ? (
                        <img src={newMonthlyCustomization.image} className="w-14 h-14 rounded-xl object-cover border border-white/10 shadow-md" alt="Preview" />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-white/5 border border-dashed border-white/10 flex items-center justify-center text-bg-light/20">
                          <Upload size={18} />
                        </div>
                      )}
                      <label className="flex-1 cursor-pointer bg-white/5 border border-white/10 border-dashed rounded-xl p-3.5 text-center hover:border-accent/40 transition-all">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-bg-light/50">
                          {newMonthlyCustomization.image ? 'Alterar Foto' : 'Carregar Foto do Extra'}
                        </span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'monthly_customization' as any)} />
                      </label>
                    </div>
                  </div>

                  {/* Descrição */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Descrição / Detalhes (Opcional)</label>
                    <input 
                      type="text" 
                      placeholder="Ex: Porção artesanal fresca embalada individualmente" 
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30" 
                      value={newMonthlyCustomization.description} 
                      onChange={e => setNewMonthlyCustomization({...newMonthlyCustomization, description: e.target.value})} 
                    />
                  </div>

                  {/* Onde este Extra estará disponível? */}
                  <div className="space-y-2 pt-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-accent ml-2 flex items-center gap-1.5">
                      <CalendarDays size={13} /> Onde este Extra estará disponível?
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewMonthlyCustomization({...newMonthlyCustomization, menuScope: 'weekly'})}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                          newMonthlyCustomization.menuScope === 'weekly'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-md shadow-emerald-500/10'
                            : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                        }`}
                      >
                        <Calendar size={16} />
                        <span className="text-xs">Apenas Weekly</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewMonthlyCustomization({...newMonthlyCustomization, menuScope: 'monthly'})}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                          newMonthlyCustomization.menuScope === 'monthly'
                            ? 'bg-accent text-primary border-accent font-bold shadow-md shadow-accent/10'
                            : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                        }`}
                      >
                        <Package size={16} />
                        <span className="text-xs">Apenas Monthly</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewMonthlyCustomization({...newMonthlyCustomization, menuScope: 'both'})}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                          newMonthlyCustomization.menuScope === 'both'
                            ? 'bg-gradient-to-r from-emerald-500/30 to-accent/30 border-accent text-accent font-bold shadow-md'
                            : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                        }`}
                      >
                        <Sparkles size={16} />
                        <span className="text-xs">Ambos (Weekly & Monthly)</span>
                      </button>
                    </div>
                  </div>

                  {/* Informação contextual de Weekly */}
                  {newMonthlyCustomization.menuScope === 'weekly' && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 size={16} className="flex-shrink-0" />
                      <span>Este extra ficará disponível na seção de Extras do <strong>Weekly Menu</strong> avulso.</span>
                    </div>
                  )}

                  {/* Semanas Aplicáveis para Monthly */}
                  {(newMonthlyCustomization.menuScope === 'monthly' || newMonthlyCustomization.menuScope === 'both') && (
                    <div className="space-y-2 pt-1 bg-white/5 p-3.5 rounded-xl border border-white/10">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/60 ml-1">
                        Disponível em quais Semanas do Monthly?
                      </label>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4].map(w => {
                          const isSelected = newMonthlyCustomization.applicableWeeks.includes(w);
                          return (
                            <button
                              key={w}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  if (newMonthlyCustomization.applicableWeeks.length > 1) {
                                    setNewMonthlyCustomization({
                                      ...newMonthlyCustomization,
                                      applicableWeeks: newMonthlyCustomization.applicableWeeks.filter(n => n !== w)
                                    });
                                  }
                                } else {
                                  setNewMonthlyCustomization({
                                    ...newMonthlyCustomization,
                                    applicableWeeks: [...newMonthlyCustomization.applicableWeeks, w].sort()
                                  });
                                }
                              }}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                                isSelected 
                                  ? 'bg-accent text-primary border-accent shadow-md shadow-accent/10' 
                                  : 'bg-white/5 text-bg-light/40 border-white/10 hover:border-white/20'
                              }`}
                            >
                              Semana {w}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button 
                    onClick={saveMonthlyCustomization} 
                    className="w-full py-4 bg-accent text-primary font-bold rounded-2xl hover:bg-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-accent/10 cursor-pointer"
                  >
                    <Plus size={20} /> Salvar Extra
                  </button>
                </div>
              </div>

              {/* Lista de Extras Cadastrados */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="serif-italic text-accent text-2xl">
                    Extras Cadastrados ({
                      globalCustomizations.filter(c => isExtraCustomization(c) || isMonthlyCustomization(c) || isWeeklyCustomization(c)).length
                    })
                  </h3>
                </div>

                {/* Filtro Rápido */}
                <div className="flex gap-2 bg-white/5 p-1.5 rounded-2xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setExtraFilter('all')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      extraFilter === 'all' ? 'bg-accent text-primary shadow' : 'text-bg-light/60 hover:text-white'
                    }`}
                  >
                    Todos ({globalCustomizations.filter(c => isExtraCustomization(c) || isMonthlyCustomization(c) || isWeeklyCustomization(c)).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtraFilter('weekly')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      extraFilter === 'weekly' ? 'bg-emerald-500 text-primary shadow' : 'text-bg-light/60 hover:text-white'
                    }`}
                  >
                    Weekly ({globalCustomizations.filter(c => isWeeklyCustomization(c)).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtraFilter('monthly')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      extraFilter === 'monthly' ? 'bg-accent text-primary shadow' : 'text-bg-light/60 hover:text-white'
                    }`}
                  >
                    Monthly ({globalCustomizations.filter(c => isMonthlyCustomization(c)).length})
                  </button>
                </div>

                {(() => {
                  const allExtras = globalCustomizations.filter(c => isExtraCustomization(c) || isMonthlyCustomization(c) || isWeeklyCustomization(c));
                  const displayedExtras = allExtras.filter(c => {
                    if (extraFilter === 'weekly') return isWeeklyCustomization(c);
                    if (extraFilter === 'monthly') return isMonthlyCustomization(c);
                    return true;
                  });

                  if (displayedExtras.length === 0) {
                    return (
                      <div className="glass bg-primary/20 p-8 rounded-[2rem] border border-white/10 text-center space-y-3">
                        <Sparkles className="mx-auto text-accent/40 size-8" />
                        <p className="text-bg-light/60 text-sm">Nenhum extra cadastrado neste filtro.</p>
                        <p className="text-bg-light/30 text-xs">Preencha o formulário ao lado para adicionar docinhos, sobremesas ou acompanhamentos.</p>
                      </div>
                    );
                  }

                  return displayedExtras.map(cust => {
                    const isWeekly = isWeeklyCustomization(cust);
                    const isMonthly = isMonthlyCustomization(cust);

                    return (
                      <div key={cust.id} className="glass bg-primary/30 backdrop-blur-xl p-5 rounded-[2rem] flex justify-between items-center border border-accent/20 hover:border-accent/40 transition-all">
                        <div className="flex items-center gap-4 min-w-0">
                          {cust.image ? (
                            <img src={cust.image} className="w-14 h-14 rounded-2xl object-cover border border-white/10 shadow-md flex-shrink-0" alt={cust.name} />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-accent flex-shrink-0">
                              <Sparkles size={20} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="text-bg-light font-bold text-lg truncate">{cust.name}</h4>
                            {cust.description && (
                              <p className="text-bg-light/50 text-xs line-clamp-1">{cust.description}</p>
                            )}
                            <div className="flex flex-wrap gap-2 mt-2 items-center">
                              {/* Price */}
                              <span className="text-accent font-bold text-sm bg-primary/40 px-2 py-0.5 rounded-lg border border-accent/30">
                                + ${cust.price.toFixed(2)}
                              </span>

                              {/* Badges de onde aparece */}
                              {isWeekly && (
                                <span className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                  <Calendar size={10} /> Weekly
                                </span>
                              )}
                              {isMonthly && (
                                <span className="text-accent text-[10px] font-bold uppercase tracking-widest bg-accent/10 px-2.5 py-0.5 rounded-full border border-accent/20 flex items-center gap-1">
                                  <Package size={10} /> Monthly ({cust.applicableWeeks && cust.applicableWeeks.length < 4 ? `Sem: ${cust.applicableWeeks.join(', ')}` : 'Todas as 4 Semanas'})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0 ml-4">
                          <button onClick={() => setEditingCustomization(cust)} className="p-2.5 text-bg-light/40 hover:text-accent hover:bg-white/5 rounded-xl transition-all" title="Editar"><Edit2 size={18}/></button>
                          <button onClick={() => deleteCustomization(cust.id)} className="p-2.5 text-bg-light/40 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all" title="Excluir"><Trash2 size={18}/></button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2">
                <h2 className="serif-italic text-accent text-5xl">Pedidos</h2>
                <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">Acompanhe as solicitações dos clientes</p>
              </div>
              
              <div className="flex flex-wrap items-center gap-4">
                <button 
                  onClick={() => {
                    setOrderFilter('all');
                    setDateRange({ start: '', end: '' });
                  }}
                  className={`px-6 py-4 rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all shadow-lg flex items-center gap-2 ${orderFilter === 'all' && !dateRange.start && !dateRange.end ? 'bg-accent text-primary' : 'bg-white/5 text-accent border border-accent/20'}`}
                >
                  <Package size={14} /> Todos Pedidos
                </button>
                <button 
                  onClick={() => setOrderFilter(orderFilter === 'best-sellers' ? 'all' : 'best-sellers')}
                  className={`px-6 py-4 rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all shadow-lg flex items-center gap-2 ${orderFilter === 'best-sellers' ? 'bg-accent text-primary' : 'bg-white/5 text-accent border border-accent/20'}`}
                >
                  <Utensils size={14} /> + Vendidos
                </button>
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10 flex items-center gap-4">
                  <div className="space-y-1">
                    <p className="text-[8px] font-bold uppercase tracking-widest text-bg-light/40">Filtrar Período</p>
                    <div className="flex items-center gap-2">
                      <input 
                        type="date" 
                        className="bg-transparent text-bg-light text-xs focus:outline-none" 
                        value={dateRange.start}
                        onChange={e => setDateRange({...dateRange, start: e.target.value})}
                      />
                      <span className="text-bg-light/20">até</span>
                      <input 
                        type="date" 
                        className="bg-transparent text-bg-light text-xs focus:outline-none" 
                        value={dateRange.end}
                        onChange={e => setDateRange({...dateRange, end: e.target.value})}
                      />
                    </div>
                  </div>
                </div>
                <button 
                  onClick={generateKitchenSummary}
                  className="bg-accent text-primary px-6 py-4 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-white transition-all shadow-lg flex items-center gap-2"
                >
                  <Utensils size={14} /> Resumo para Cozinha
                </button>
              </div>
            </div>

            {/* CRONOGRAMA DE ENTREGAS & RETIRADAS (CALENDÁRIO) */}
            {(() => {
              const weekDays = getWeekDays(calendarDate);
              const startOfWeek = new Date(weekDays[0]);
              startOfWeek.setHours(0, 0, 0, 0);
              const endOfWeek = new Date(weekDays[6]);
              endOfWeek.setHours(23, 59, 59, 999);

              const weekOrdersCount = orders.filter(o => {
                const d = getOrderDisplayDate(o);
                return d >= startOfWeek && d <= endOfWeek;
              }).length;

              return (
                <div className="glass bg-primary/25 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-6 md:p-8 space-y-6 shadow-2xl">
                  {/* Top Header */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-accent/20 border border-accent/30 text-accent flex items-center justify-center shadow-lg">
                        <Calendar size={24} />
                      </div>
                      <div>
                        <h3 className="serif text-2xl font-bold text-bg-light">Cronograma de Entregas & Retiradas</h3>
                        <p className="text-bg-light/60 text-[9px] font-bold uppercase tracking-[0.25em]">VISUALIZAÇÃO DINÂMICA DOS PEDIDOS AGENDADOS</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* View Mode Switcher */}
                      <div className="bg-white/5 p-1 rounded-2xl border border-white/10 flex gap-1">
                        <button
                          onClick={() => setCalendarView('week')}
                          className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${calendarView === 'week' ? 'bg-accent text-primary shadow-md' : 'text-bg-light/50 hover:text-bg-light'}`}
                        >
                          Semana (7 Colunas)
                        </button>
                        <button
                          onClick={() => setCalendarView('list')}
                          className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${calendarView === 'list' ? 'bg-accent text-primary shadow-md' : 'text-bg-light/50 hover:text-bg-light'}`}
                        >
                          Lista Detalhada
                        </button>
                        <button
                          onClick={() => setCalendarView('month')}
                          className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${calendarView === 'month' ? 'bg-accent text-primary shadow-md' : 'text-bg-light/50 hover:text-bg-light'}`}
                        >
                          Mensal
                        </button>
                      </div>

                      {/* Date Navigation Controls */}
                      <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-2xl border border-white/10">
                        <button
                          onClick={() => {
                            const delta = calendarView === 'month' ? 30 : 7;
                            setCalendarDate(new Date(calendarDate.getTime() - delta * 24 * 60 * 60 * 1000));
                          }}
                          className="p-2 rounded-xl text-bg-light/70 hover:text-accent hover:bg-white/5 transition-all"
                          title="Anterior"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          onClick={() => setCalendarDate(new Date())}
                          className="px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider text-bg-light/80 hover:text-accent hover:bg-white/5 transition-all"
                        >
                          Hoje
                        </button>
                        <button
                          onClick={() => {
                            const delta = calendarView === 'month' ? 30 : 7;
                            setCalendarDate(new Date(calendarDate.getTime() + delta * 24 * 60 * 60 * 1000));
                          }}
                          className="p-2 rounded-xl text-bg-light/70 hover:text-accent hover:bg-white/5 transition-all"
                          title="Próximo"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Subheader: Period Title & Counter Badge */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/5">
                    <h4 className="serif-italic text-accent text-xl">
                      {calendarView === 'month' 
                        ? calendarDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
                        : formatWeekPeriodTitle(weekDays[0], weekDays[6])}
                    </h4>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400 text-[10px] font-bold uppercase tracking-wider self-start sm:self-auto">
                      <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                      <span>{weekOrdersCount} {weekOrdersCount === 1 ? 'pedido no período' : 'pedidos no período'}</span>
                    </div>
                  </div>

                  {/* Week View (7 Columns) */}
                  {calendarView === 'week' && (
                    <div className="overflow-x-auto pb-2">
                      <div className="grid grid-cols-7 min-w-[860px] border border-white/10 rounded-2xl overflow-hidden divide-x divide-white/10 bg-black/20">
                        {weekDays.map((day, dIdx) => {
                          const dayName = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][day.getDay()];
                          const dayOrders = orders.filter(o => isSameDay(getOrderDisplayDate(o), day));
                          const isToday = isSameDay(day, new Date());
                          const dateString = `${String(day.getDate()).padStart(2, '0')}/${String(day.getMonth() + 1).padStart(2, '0')}`;

                          return (
                            <div key={dIdx} className="flex flex-col min-h-[360px] bg-primary/10">
                              {/* Column Header */}
                              <div className="p-3 text-center border-b border-white/10 space-y-1 bg-white/[0.02]">
                                <p className="text-[10px] font-bold tracking-widest text-bg-light/60 uppercase">{dayName}</p>
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${isToday ? 'bg-accent text-primary shadow-sm' : 'bg-white/5 text-bg-light border border-white/10'}`}>
                                  {dateString}
                                </span>
                                <p className="text-[9px] text-bg-light/40 font-medium">
                                  {dayOrders.length} {dayOrders.length === 1 ? 'pedido' : 'pedidos'}
                                </p>
                              </div>

                              {/* Column Cards */}
                              <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[440px]">
                                {dayOrders.length === 0 ? (
                                  <div className="h-full flex flex-col items-center justify-center py-12 text-bg-light/20 text-center gap-1.5">
                                    <Clock size={18} className="opacity-30" />
                                    <span className="text-[10px] font-medium tracking-wider">Sem pedidos</span>
                                  </div>
                                ) : (
                                  dayOrders.map(order => {
                                    const isDelivered = order.deliveryStatus === 'delivered' || order.status === 'delivered';
                                    const timeStr = order.scheduledTime || (order.deliveryDate && order.deliveryDate.includes(':') ? order.deliveryDate.split(' ').slice(-1)[0] : '06:00 PM');
                                    const itemsSummary = order.items.map(i => `${i.quantity}x ${i.name}`).join(', ');

                                    return (
                                      <div
                                        key={order.id}
                                        onClick={() => setViewingOrderDetails(order)}
                                        className="p-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 hover:border-accent/40 transition-all cursor-pointer shadow-md space-y-2 group"
                                      >
                                        <div className="flex items-center justify-between gap-1 text-[9px] font-bold">
                                          <span className={`px-2 py-0.5 rounded-md uppercase tracking-wider flex items-center gap-1 ${isDelivered ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'}`}>
                                            {isDelivered ? <Check size={10} /> : <Clock size={10} />}
                                            {isDelivered ? 'ENTREGUE' : 'PENDENTE'}
                                          </span>
                                          <span className="text-bg-light/60 flex items-center gap-1">
                                            <Clock size={10} /> {timeStr}
                                          </span>
                                        </div>

                                        <h5 className="font-bold text-xs text-bg-light group-hover:text-accent transition-colors line-clamp-1">
                                          {order.customerName}
                                        </h5>

                                        <p className="text-[10px] text-bg-light/50 line-clamp-2 leading-tight">
                                          {itemsSummary}
                                        </p>

                                        <div className="flex items-center justify-between pt-1.5 border-t border-white/5 text-[10px]">
                                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${order.paymentStatus === 'paid_100' ? 'text-green-400 bg-green-500/10' : order.paymentStatus === 'deposit_50' ? 'text-amber-400 bg-amber-500/10' : 'text-yellow-400 bg-yellow-500/10'}`}>
                                            {order.paymentStatus === 'paid_100' ? '🟢 100%' : order.paymentStatus === 'deposit_50' ? '🟡 50%' : '🪙 Pend'}
                                          </span>
                                          <span className="font-bold text-accent text-xs">
                                            $ {order.total.toFixed(2)}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Detailed List View */}
                  {calendarView === 'list' && (
                    <div className="space-y-3">
                      {orders
                        .filter(o => {
                          const d = getOrderDisplayDate(o);
                          return d >= startOfWeek && d <= endOfWeek;
                        })
                        .sort((a, b) => getOrderDisplayDate(a).getTime() - getOrderDisplayDate(b).getTime())
                        .map(order => {
                          const d = getOrderDisplayDate(order);
                          const isDelivered = order.deliveryStatus === 'delivered' || order.status === 'delivered';
                          const timeStr = order.scheduledTime || '06:00 PM';

                          return (
                            <div
                              key={order.id}
                              onClick={() => setViewingOrderDetails(order)}
                              className="p-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-accent/30 transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex flex-col items-center justify-center font-bold">
                                  <span className="text-xs">{String(d.getDate()).padStart(2, '0')}</span>
                                  <span className="text-[8px] uppercase">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d.getDay()]}</span>
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h5 className="font-bold text-sm text-bg-light">{order.customerName}</h5>
                                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${isDelivered ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                                      {isDelivered ? 'Entregue' : 'Pendente'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-bg-light/60 mt-0.5">{order.customerPhone} • {order.address || 'Retirada'}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-4 text-xs">
                                <span className="text-bg-light/60 flex items-center gap-1 font-mono">
                                  <Clock size={12} /> {timeStr}
                                </span>
                                <span className="font-bold text-accent text-sm">$ {order.total.toFixed(2)}</span>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setViewingOrderDetails(order); }}
                                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-accent hover:text-primary text-[10px] font-bold uppercase tracking-wider transition-all"
                                >
                                  Ver Detalhes
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      {orders.filter(o => {
                        const d = getOrderDisplayDate(o);
                        return d >= startOfWeek && d <= endOfWeek;
                      }).length === 0 && (
                        <p className="text-center py-8 text-xs text-bg-light/40">Nenhum pedido agendado nesta semana.</p>
                      )}
                    </div>
                  )}

                  {/* Monthly View */}
                  {calendarView === 'month' && (
                    <div className="grid grid-cols-7 gap-2 bg-black/20 p-4 rounded-2xl border border-white/10">
                      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((h, i) => (
                        <div key={i} className="text-center text-[10px] font-bold uppercase tracking-wider text-bg-light/40 pb-2 border-b border-white/10">
                          {h}
                        </div>
                      ))}
                      {(() => {
                        const year = calendarDate.getFullYear();
                        const month = calendarDate.getMonth();
                        const firstDay = new Date(year, month, 1).getDay();
                        const daysInMonth = new Date(year, month + 1, 0).getDate();
                        const cells = [];

                        for (let i = 0; i < firstDay; i++) {
                          cells.push(<div key={`empty-${i}`} className="p-2 min-h-[70px] rounded-xl opacity-20 bg-white/[0.01]" />);
                        }

                        for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
                          const currentDay = new Date(year, month, dayNum);
                          const dayOrders = orders.filter(o => isSameDay(getOrderDisplayDate(o), currentDay));
                          const isToday = isSameDay(currentDay, new Date());

                          cells.push(
                            <div
                              key={`day-${dayNum}`}
                              onClick={() => {
                                if (dayOrders.length > 0) {
                                  setViewingOrderDetails(dayOrders[0]);
                                }
                              }}
                              className={`p-2 min-h-[70px] rounded-xl border border-white/5 flex flex-col justify-between transition-all ${dayOrders.length > 0 ? 'bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer hover:border-accent/40' : 'bg-white/[0.02]'}`}
                            >
                              <div className="flex items-center justify-between">
                                <span className={`text-xs font-bold ${isToday ? 'w-5 h-5 rounded-full bg-accent text-primary flex items-center justify-center' : 'text-bg-light/70'}`}>
                                  {dayNum}
                                </span>
                                {dayOrders.length > 0 && (
                                  <span className="text-[9px] font-bold text-accent px-1.5 py-0.5 rounded bg-accent/20">
                                    {dayOrders.length}
                                  </span>
                                )}
                              </div>
                              {dayOrders.length > 0 && (
                                <p className="text-[9px] text-bg-light/60 truncate">
                                  {dayOrders[0].customerName}
                                </p>
                              )}
                            </div>
                          );
                        }

                        return cells;
                      })()}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-4">
              {orderFilter === 'best-sellers' ? (
                <div className="glass bg-primary/20 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10">
                  <h3 className="serif-italic text-accent text-3xl mb-8">Produtos Mais Vendidos</h3>
                  <div className="space-y-4">
                    {(() => {
                      const filteredOrders = orders.filter(o => {
                        if (!dateRange.start && !dateRange.end) return true;
                        const orderDate = o.createdAt?.seconds ? new Date(o.createdAt.seconds * 1000) : new Date();
                        const start = dateRange.start ? new Date(dateRange.start) : new Date(0);
                        const end = dateRange.end ? new Date(dateRange.end) : new Date();
                        return orderDate >= start && orderDate <= end;
                      });

                      const counts: { [key: string]: { name: string, qty: number } } = {};
                      filteredOrders.forEach(o => {
                        o.items.forEach(item => {
                          if (!counts[item.name]) counts[item.name] = { name: item.name, qty: 0 };
                          counts[item.name].qty += item.quantity;
                        });
                      });

                      return Object.values(counts)
                        .sort((a, b) => b.qty - a.qty)
                        .map((item, idx) => (
                          <div key={item.name} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                            <div className="flex items-center gap-4">
                              <span className="text-accent font-bold text-lg opacity-40">#{idx + 1}</span>
                              <span className="text-bg-light font-bold">{item.name}</span>
                            </div>
                            <span className="bg-accent text-primary px-4 py-1 rounded-full font-bold text-xs">{item.qty} vendidos</span>
                          </div>
                        ));
                    })()}
                  </div>
                </div>
              ) : orders.length === 0 ? (
                <div className="text-bg-light/30 text-center py-32 glass bg-primary/20 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/10">
                  <Package size={64} className="mx-auto mb-6 opacity-10" />
                  <p className="font-bold uppercase tracking-[0.2em] text-xs">Nenhum pedido encontrado</p>
                </div>
              ) : (
                orders
                  .sort((a, b) => {
                    const dateA = a.deliveryDate ? new Date(a.deliveryDate).getTime() : 0;
                    const dateB = b.deliveryDate ? new Date(b.deliveryDate).getTime() : 0;
                    return dateA - dateB;
                  })
                  .map(order => (
                  <div key={order.id} className="glass bg-primary/30 backdrop-blur-xl p-6 rounded-[2rem] border border-white/10 flex flex-col md:flex-row justify-between gap-6 hover:border-white/30 transition-all">
                    <div className="flex gap-6">
                      <div className="w-16 h-16 bg-accent/10 rounded-2xl flex items-center justify-center text-accent">
                        <Package size={32} />
                      </div>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h4 className="text-bg-light font-bold text-xl">{order.customerName}</h4>
                          <span className={`px-3 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest ${order.status === 'pending' ? 'bg-yellow-500/20 text-yellow-500' : 'bg-green-500/20 text-green-500'}`}>
                            {order.status}
                          </span>
                          {order.menuMode && (
                            <span className="px-2.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-widest bg-accent/20 text-accent">
                              {order.menuMode === 'monthly' ? 'Plano Mensal' : order.menuMode === 'reset' ? 'Gut Reset' : 'Cardápio Semanal'}
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-bg-light/60 mb-4 space-y-0.5">
                          <p><span className="text-bg-light/40 font-bold uppercase text-[9px] tracking-wider">Contato:</span> {order.customerPhone} {order.customerEmail ? `• ${order.customerEmail}` : ''}</p>
                          <p><span className="text-bg-light/40 font-bold uppercase text-[9px] tracking-wider">Endereço:</span> {order.address} {order.apt ? `(Apt ${order.apt})` : ''} - {order.city} ({order.zipCode})</p>
                          <p><span className="text-bg-light/40 font-bold uppercase text-[9px] tracking-wider">Entrega:</span> {order.deliveryDate || 'Não informada'}</p>
                        </div>

                        {/* Detalhamento dos Itens */}
                        <div className="space-y-3">
                          {(() => {
                            const isMonthlyOrHasWeeks = order.menuMode === 'monthly' || order.items.some(i => i.week && i.week > 0);
                            if (isMonthlyOrHasWeeks) {
                              const weeks = [1, 2, 3, 4];
                              const weekGroups = weeks.map(w => ({
                                week: w,
                                items: order.items.filter(i => (i.week || 1) === w)
                              })).filter(g => g.items.length > 0);

                              const extraItems = order.items.filter(i => i.week === 0 || (!i.week && order.menuMode !== 'monthly'));

                              return (
                                <div className="space-y-3">
                                  {weekGroups.map(group => (
                                    <div key={group.week} className="bg-white/[0.03] border border-white/5 rounded-2xl p-3">
                                      <p className="text-accent text-[10px] font-bold uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-accent"></span>
                                        Semana {group.week}
                                      </p>
                                      <div className="space-y-2 pl-3">
                                        {group.items.map((item, idx) => (
                                          <div key={idx} className="text-xs">
                                            <p className="text-bg-light font-medium">
                                              {item.quantity}x {item.name}
                                              {item.isMonthlyExtra && (
                                                <span className="ml-2 text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded bg-accent/20 text-accent">
                                                  Extra Semanal {item.price ? `(+$${(item.price * item.quantity).toFixed(2)})` : ''}
                                                </span>
                                              )}
                                            </p>
                                            {item.customizations && item.customizations.length > 0 && (
                                              <div className="space-y-0.5 mt-0.5">
                                                {item.customizations.map((c: any, cIdx: number) => {
                                                  const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
                                                  const label = isSwap ? 'Troca' : 'Extra';
                                                  return (
                                                    <p key={cIdx} className="text-[11px] text-accent/90 pl-3">
                                                      ↳ {label}: {c.name} {c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}
                                                    </p>
                                                  );
                                                })}
                                              </div>
                                            )}
                                            {item.exclusions && item.exclusions.length > 0 && (
                                              <p className="text-[11px] text-red-300/80 pl-3 mt-0.5">
                                                ↳ Sem: {item.exclusions.join(', ')}
                                              </p>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ))}

                                  {extraItems.length > 0 && (
                                    <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-3">
                                      <p className="text-accent text-[10px] font-bold uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-accent"></span>
                                        Extras / Adicionais
                                      </p>
                                      <div className="space-y-2 pl-3">
                                        {extraItems.map((item, idx) => (
                                          <div key={idx} className="text-xs">
                                            <p className="text-bg-light font-medium">{item.quantity}x {item.name}</p>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            } else {
                              return (
                                <div className="space-y-2">
                                  {order.items.map((item, i) => (
                                    <div key={i} className="text-xs">
                                      <p className="text-bg-light/90 font-medium">
                                        {item.quantity}x {item.name}
                                        {item.isMonthlyExtra && (
                                          <span className="ml-2 text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded bg-accent/20 text-accent">
                                            Extra {item.price ? `(+$${(item.price * item.quantity).toFixed(2)})` : ''}
                                          </span>
                                        )}
                                      </p>
                                      {item.customizations && item.customizations.length > 0 && (
                                        <div className="space-y-0.5 mt-0.5">
                                          {item.customizations.map((c: any, cIdx: number) => {
                                            const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
                                            const label = isSwap ? 'Troca' : 'Extra';
                                            return (
                                              <p key={cIdx} className="text-[11px] text-accent/90 pl-3">
                                                ↳ {label}: {c.name} {c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}
                                              </p>
                                            );
                                          })}
                                        </div>
                                      )}
                                      {item.exclusions && item.exclusions.length > 0 && (
                                        <p className="text-[11px] text-red-300/80 pl-3 mt-0.5">
                                          ↳ Sem: {item.exclusions.join(', ')}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              );
                            }
                          })()}
                        </div>

                        {order.observations && (
                          <p className="text-[11px] text-bg-light/60 mt-3 italic bg-white/5 p-2 rounded-xl">
                            <span className="text-accent font-semibold not-italic">Obs:</span> {order.observations}
                          </p>
                        )}
                      </div>
                    </div>
                      <div className="flex flex-col items-end justify-between">
                        <div className="text-right">
                          <p className="text-bg-light/30 text-[10px] font-bold uppercase tracking-widest">Total</p>
                          <p className="text-accent font-bold text-2xl">$ {order.total.toFixed(2)}</p>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => setViewingOrderDetails(order)}
                            className="p-3 bg-accent/15 text-accent rounded-xl hover:bg-accent hover:text-primary transition-all"
                            title="Ver Detalhes do Pedido"
                          >
                            <Eye size={18}/>
                          </button>
                          <button 
                            onClick={() => printOrderTicket(order)}
                            className="p-3 bg-white/5 text-bg-light/60 rounded-xl hover:bg-white/20 hover:text-white transition-all"
                            title="Imprimir Comanda"
                          >
                            <Printer size={18}/>
                          </button>
                          <button 
                            onClick={() => setEditingOrder(order)}
                            className="p-3 bg-white/5 text-bg-light/60 rounded-xl hover:bg-accent hover:text-primary transition-all"
                            title="Editar Pedido"
                          >
                            <Edit2 size={18}/>
                          </button>
                          <button 
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'orders', order.id), { status: 'confirmed' });
                                toast.success('Pedido confirmado!');
                              } catch (e) { toast.error('Erro ao confirmar pedido'); }
                            }}
                            className="p-3 bg-green-500/20 text-green-400 rounded-xl hover:bg-green-500 hover:text-white transition-all"
                            title="Confirmar Pedido"
                          >
                            <Check size={18}/>
                          </button>
                          <button 
                            onClick={() => deleteOrder(order.id)}
                            className="p-3 bg-red-500/10 text-red-400 rounded-xl hover:bg-red-500 hover:text-white transition-all"
                            title="Excluir Pedido"
                          >
                            <Trash2 size={18}/>
                          </button>
                        </div>
                      </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'crm' && (
          <div className="space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2">
                <h2 className="serif-italic text-accent text-5xl">Crm</h2>
                <p className="text-bg-light font-sans font-bold text-[10px] uppercase tracking-[0.4em] opacity-60">Gerencie seu negócio em tempo real</p>
              </div>
              <div className="bg-green-500/20 text-green-400 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 border border-green-500/10">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                Sincronizado
              </div>
            </div>
            
            <div className="glass bg-primary/20 backdrop-blur-2xl p-8 rounded-[3rem] space-y-8 shadow-2xl border border-white/10">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <h3 className="serif-italic text-accent text-3xl">Gestão de Clientes</h3>
                
                <div className="flex flex-wrap items-center gap-4">
                  <div className="bg-white/5 p-1 rounded-2xl flex gap-1 border border-white/5">
                    <button 
                      onClick={() => setCrmFilter('all')}
                      className={`px-6 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${crmFilter === 'all' ? 'bg-accent text-primary shadow-lg' : 'text-bg-light/40 hover:text-bg-light'}`}
                    >
                      Todos os Clientes
                    </button>
                    <button 
                      onClick={() => setCrmFilter('birthday')}
                      className={`px-6 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${crmFilter === 'birthday' ? 'bg-accent text-primary shadow-lg' : 'text-bg-light/40 hover:text-bg-light'}`}
                    >
                      <div className="flex items-center gap-2">
                        <Cake size={12} />
                        Aniversariantes da Semana
                        {(() => {
                          const count = customers.filter(c => isBirthdayThisWeek(getCustomerBirthday(c))).length;
                          if (count > 0) {
                            return (
                              <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${crmFilter === 'birthday' ? 'bg-primary text-accent' : 'bg-accent text-primary'}`}>
                                {count}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </button>
                  </div>

                  <div className="relative flex-1 lg:w-64">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-bg-light/20" size={18} />
                    <input 
                      type="text" 
                      placeholder="Buscar cliente..." 
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-bg-light placeholder:text-bg-light/20 focus:outline-none focus:border-accent/30 transition-all"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {crmFilter === 'birthday' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-accent/10 border border-accent/20 text-accent">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center text-accent shrink-0">
                      <Cake size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider">Filtrando Aniversariantes da Semana</p>
                      <p className="text-[11px] text-bg-light/70">
                        {(() => {
                          const now = new Date();
                          const start = new Date(now);
                          start.setDate(now.getDate() - now.getDay());
                          const end = new Date(start);
                          end.setDate(start.getDate() + 6);
                          return `Exibindo clientes com aniversário de ${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')} a ${String(end.getDate()).padStart(2, '0')}/${String(end.getMonth() + 1).padStart(2, '0')}`;
                        })()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setCrmFilter('all')}
                    className="self-start sm:self-auto text-[10px] font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-bg-light transition-all"
                  >
                    Ver Todos os Clientes
                  </button>
                </div>
              )}

              <div className="space-y-4">
                {/* Header Table */}
                <div className="grid grid-cols-12 px-6 text-[10px] font-bold uppercase tracking-[0.2em] text-bg-light/30">
                  <div className="col-span-4">Cliente</div>
                  <div className="col-span-3">Contato</div>
                  <div className="col-span-3">Último Pedido</div>
                  <div className="col-span-2 text-right">Ações</div>
                </div>

                {(() => {
                  const filteredCustomers = customers.filter(c => {
                    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                      c.phone.includes(searchTerm) || 
                      (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase()));
                    
                    if (crmFilter === 'birthday') {
                      const bday = getCustomerBirthday(c);
                      return matchesSearch && isBirthdayThisWeek(bday);
                    }
                    return matchesSearch;
                  });

                  if (filteredCustomers.length === 0) {
                    if (crmFilter === 'birthday') {
                      const now = new Date();
                      const start = new Date(now);
                      start.setDate(now.getDate() - now.getDay());
                      const end = new Date(start);
                      end.setDate(start.getDate() + 6);
                      const weekRange = `${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')} a ${String(end.getDate()).padStart(2, '0')}/${String(end.getMonth() + 1).padStart(2, '0')}`;

                      return (
                        <div className="text-center py-16 space-y-4 bg-white/[0.02] border border-white/5 rounded-3xl p-8">
                          <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 text-accent flex items-center justify-center mx-auto shadow-lg">
                            <Cake size={28} />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-lg font-bold text-bg-light">Nenhum aniversariante nesta semana</h4>
                            <p className="text-xs text-bg-light/50 max-w-md mx-auto">
                              Não encontramos clientes cadastrados com aniversário no período de <span className="text-accent font-semibold">{weekRange}</span>.
                            </p>
                          </div>
                          <button
                            onClick={() => setCrmFilter('all')}
                            className="px-5 py-2.5 rounded-xl bg-accent text-primary text-xs font-bold uppercase tracking-wider hover:bg-white transition-all shadow-md mt-2"
                          >
                            Ver Todos os Clientes
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div className="text-center py-12 text-bg-light/40 text-xs">
                        Nenhum cliente encontrado.
                      </div>
                    );
                  }

                  return filteredCustomers.map(customer => {
                    const customerBday = getCustomerBirthday(customer);
                    const isBdayWeek = isBirthdayThisWeek(customerBday);

                    return (
                      <div key={customer.id} className="glass bg-primary/30 backdrop-blur-xl rounded-[2rem] border border-white/10 overflow-hidden transition-all hover:border-white/30 shadow-xl">
                        <div className="grid grid-cols-12 items-center p-6 gap-2">
                          <div className="col-span-4 flex items-center gap-4">
                            <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center text-accent font-serif italic text-xl border border-white/5 shrink-0">
                              {customer.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-bg-light font-bold text-lg tracking-tight truncate">{customer.name}</h4>
                                {isBdayWeek && (
                                  <span className="px-2 py-0.5 rounded-full bg-accent/20 border border-accent/40 text-accent font-bold text-[8px] uppercase tracking-wider flex items-center gap-1 shrink-0 shadow-sm">
                                    <Cake size={10} /> Aniversariante
                                  </span>
                                )}
                              </div>
                              <p className="text-bg-light/40 text-[10px] lowercase truncate">{customer.email}</p>
                            </div>
                          </div>
                          <div className="col-span-3 flex items-center gap-3">
                            <div className="flex items-center gap-2 text-bg-light/60 font-bold text-sm">
                              <Phone size={14} className="text-accent" />
                              {customer.phone}
                            </div>
                            <a 
                              href={isBdayWeek 
                                ? `https://api.whatsapp.com/send?phone=${customer.phone.replace(/\D/g, '')}&text=${encodeURIComponent(`Olá ${customer.name}! 🎉 Desejamos um Feliz Aniversário da equipe Raizz! Que seu novo ciclo seja repleto de saúde e momentos especiais!`)}`
                                : `https://api.whatsapp.com/send?phone=${customer.phone.replace(/\D/g, '')}`
                              }
                              target="_blank" 
                              rel="noopener noreferrer"
                              title={isBdayWeek ? "Enviar Mensagem de Aniversário no WhatsApp" : "Conversar no WhatsApp"}
                              className={`p-2 rounded-full hover:scale-110 transition-transform shadow-lg ${isBdayWeek ? 'bg-accent text-primary shadow-accent/30 ring-2 ring-accent/50' : 'bg-green-500 text-white shadow-green-500/20'}`}
                            >
                              {isBdayWeek ? <Cake size={14} /> : <MessageCircle size={14} />}
                            </a>
                          </div>
                          <div className="col-span-3">
                            <div className="text-accent font-bold text-sm">${customer.lastOrderValue?.toFixed(2) || '0.00'}</div>
                            <div className="text-bg-light/30 text-[10px] font-bold uppercase tracking-widest">
                              {customer.lastOrderDate ? new Date(customer.lastOrderDate.seconds * 1000).toLocaleDateString() : '---'}
                            </div>
                          </div>
                          <div className="col-span-2 flex justify-end gap-2">
                            <button onClick={() => setEditingCustomer(customer)} className="p-2 text-bg-light/20 hover:text-accent transition-colors"><Edit2 size={18}/></button>
                            <button onClick={() => deleteCustomer(customer.id)} className="p-2 text-bg-light/20 hover:text-red-400 transition-colors"><Trash2 size={18}/></button>
                            <button 
                              onClick={() => setExpandedCustomer(expandedCustomer === customer.id ? null : customer.id)}
                              className={`p-2 transition-all ${expandedCustomer === customer.id ? 'rotate-180 text-accent' : 'text-bg-light/20'}`}
                            >
                              <ChevronDown size={18} />
                            </button>
                          </div>
                        </div>

                        <AnimatePresence>
                          {expandedCustomer === customer.id && (
                            <motion.div 
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="bg-white/5 border-t border-white/10 p-8"
                            >
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                                <div className="space-y-6">
                                  <div className="space-y-2">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-bg-light/30">Endereço Completo</p>
                                    <div className="flex items-start gap-3 text-bg-light/70 text-sm">
                                      <MapPin size={16} className="text-accent shrink-0 mt-1" />
                                      <p>{customer.address}, {customer.apt ? `Apt ${customer.apt}` : ''} - Zip Code: {customer.zipCode}</p>
                                    </div>
                                  </div>
                                </div>
                                <div className="space-y-6">
                                  <div className="space-y-2">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-bg-light/30">E-mail de Contato</p>
                                    <div className="flex items-center gap-3 text-bg-light/70 text-sm">
                                      <Mail size={16} className="text-accent" />
                                      <p>{customer.email}</p>
                                    </div>
                                  </div>
                                </div>
                                <div className="space-y-6">
                                  <div className="space-y-2">
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-bg-light/30">Data de Aniversário</p>
                                    <div className="flex items-center gap-3 text-bg-light/70 text-sm">
                                      <Cake size={16} className="text-accent" />
                                      <p className="font-semibold flex items-center gap-2">
                                        {customerBday || '---'}
                                        {isBdayWeek && (
                                          <span className="text-[9px] px-2 py-0.5 rounded bg-accent/20 text-accent font-bold uppercase">
                                            🎂 Esta semana!
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-12 pt-12 border-t border-white/10">
                                <div className="flex items-center gap-4 mb-8">
                                  <div className="h-px flex-1 bg-white/10" />
                                  <h5 className="text-[10px] font-bold uppercase tracking-[0.3em] text-bg-light/20">Histórico de Pedidos ({orders.filter(o => o.customerPhone === customer.phone).length})</h5>
                                  <div className="h-px flex-1 bg-white/10" />
                                </div>

                                <div className="space-y-4">
                                  {orders
                                    .filter(o => o.customerPhone === customer.phone)
                                .map(order => (
                                <div key={order.id} className="bg-white/5 p-6 rounded-3xl border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                                  <div className="flex items-center gap-6">
                                    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-bg-light/20 border border-white/5">
                                      <Package size={24} />
                                    </div>
                                    <div>
                                      <p className="text-bg-light/30 text-[10px] font-bold uppercase tracking-widest">{new Date(order.createdAt.seconds * 1000).toLocaleDateString()}</p>
                                      <div className="mt-1 space-y-1">
                                        {order.items.map((item, i) => (
                                          <p key={i} className="text-bg-light font-bold text-sm">• {item.quantity}x {item.name}</p>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-accent font-serif italic text-2xl">${order.total.toFixed(2)}</p>
                                  </div>
                                </div>
                              ))}
                              {orders.filter(o => o.customerPhone === customer.phone).length === 0 && (
                                <div className="text-center py-8 text-bg-light/20 text-[10px] font-bold uppercase tracking-widest">Nenhum pedido registrado</div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              });
            })()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODALS */}
      <AnimatePresence>
        {/* Edit Order Modal */}
        {editingOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingOrder(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-12 rounded-[3rem] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-start mb-8">
                <h2 className="serif-italic text-accent text-4xl">Editar Pedido</h2>
                {editingOrder.createdAt && (
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40">Data do Pedido</p>
                    <p className="text-bg-light font-bold">
                      {new Date(editingOrder.createdAt.seconds * 1000).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                )}
              </div>
              
              <div className="space-y-8">
                {/* Personal & Delivery Data */}
                <div className="space-y-4">
                  <h3 className="text-accent font-bold text-[10px] uppercase tracking-widest border-b border-white/10 pb-2">Dados do Cliente e Entrega</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Nome</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.customerName || ''} onChange={e => setEditingOrder({...editingOrder, customerName: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">WhatsApp</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.customerPhone || ''} onChange={e => setEditingOrder({...editingOrder, customerPhone: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">E-mail</label>
                      <input type="email" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.customerEmail || ''} onChange={e => setEditingOrder({...editingOrder, customerEmail: e.target.value})} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-1 md:col-span-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Endereço</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.address || ''} onChange={e => setEditingOrder({...editingOrder, address: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Apt / Suíte</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.apt || ''} onChange={e => setEditingOrder({...editingOrder, apt: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Cidade</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.city || ''} onChange={e => setEditingOrder({...editingOrder, city: e.target.value})} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Data de Entrega</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.deliveryDate || ''} onChange={e => setEditingOrder({...editingOrder, deliveryDate: e.target.value})} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Observações / Preferências</label>
                      <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30 text-xs" value={editingOrder.observations || ''} onChange={e => setEditingOrder({...editingOrder, observations: e.target.value})} />
                    </div>
                  </div>
                </div>

                {/* Order Details */}
                <div className="space-y-4">
                  <h3 className="text-accent font-bold text-[10px] uppercase tracking-widest border-b border-white/10 pb-2">Itens do Pedido</h3>
                  <div className="space-y-3">
                    {editingOrder.items.map((item, idx) => (
                      <div key={idx} className="bg-white/5 p-4 rounded-2xl border border-white/5 space-y-3">
                        <div className="flex items-center gap-4">
                          <div className="flex-1">
                            <label className="text-[8px] font-bold uppercase tracking-widest text-bg-light/40">Nome do Item</label>
                            <input 
                              type="text" 
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-bg-light font-bold text-xs focus:outline-none focus:border-accent/30" 
                              value={item.name} 
                              onChange={e => {
                                const newItems = [...editingOrder.items];
                                newItems[idx] = { ...item, name: e.target.value };
                                setEditingOrder({ ...editingOrder, items: newItems });
                              }}
                            />
                          </div>
                          <div className="w-20">
                            <label className="text-[8px] font-bold uppercase tracking-widest text-bg-light/40">Qtd</label>
                            <input 
                              type="number" 
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-bg-light text-center text-xs focus:outline-none" 
                              value={item.quantity} 
                              onChange={e => {
                                const newItems = [...editingOrder.items];
                                newItems[idx] = { ...item, quantity: parseInt(e.target.value) || 0 };
                                setEditingOrder({ ...editingOrder, items: newItems });
                              }}
                            />
                          </div>
                          <div className="w-28">
                            <label className="text-[8px] font-bold uppercase tracking-widest text-bg-light/40">Semana</label>
                            <select
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-bg-light text-xs focus:outline-none"
                              value={item.week || 0}
                              onChange={e => {
                                const newItems = [...editingOrder.items];
                                newItems[idx] = { ...item, week: parseInt(e.target.value) || 0 };
                                setEditingOrder({ ...editingOrder, items: newItems });
                              }}
                            >
                              <option value="0" className="bg-primary">Avulso / Geral</option>
                              <option value="1" className="bg-primary">Semana 1</option>
                              <option value="2" className="bg-primary">Semana 2</option>
                              <option value="3" className="bg-primary">Semana 3</option>
                              <option value="4" className="bg-primary">Semana 4</option>
                            </select>
                          </div>
                          <button 
                            onClick={() => {
                              const newItems = editingOrder.items.filter((_, i) => i !== idx);
                              setEditingOrder({ ...editingOrder, items: newItems });
                            }}
                            className="text-red-400 hover:text-red-300 p-2 mt-4"
                            title="Remover Item"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Exclusions and Customizations editing */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-white/5">
                          <div>
                            <label className="text-[8px] font-bold uppercase tracking-widest text-red-300/80">Sem (Exclusões - separadas por vírgula):</label>
                            <input
                              type="text"
                              placeholder="Ex: Cebola, Coentro"
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-1.5 text-[11px] text-red-200 focus:outline-none focus:border-red-400/40"
                              value={item.exclusions?.join(', ') || ''}
                              onChange={e => {
                                const val = e.target.value;
                                const newItems = [...editingOrder.items];
                                newItems[idx] = {
                                  ...item,
                                  exclusions: val ? val.split(',').map(s => s.trim()).filter(Boolean) : []
                                };
                                setEditingOrder({ ...editingOrder, items: newItems });
                              }}
                            />
                          </div>
                          <div>
                            <label className="text-[8px] font-bold uppercase tracking-widest text-accent/80">Trocas / Extras:</label>
                            <input
                              type="text"
                              placeholder="Ex: Arroz Integral, Frango Extra"
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-1.5 text-[11px] text-accent focus:outline-none focus:border-accent/40"
                              value={item.customizations?.map((c: any) => c.name).join(', ') || ''}
                              onChange={e => {
                                const val = e.target.value;
                                const names = val ? val.split(',').map(s => s.trim()).filter(Boolean) : [];
                                const newItems = [...editingOrder.items];
                                newItems[idx] = {
                                  ...item,
                                  customizations: names.map(n => {
                                    const existing = item.customizations?.find((c: any) => c.name.toLowerCase() === n.toLowerCase());
                                    return existing || { id: n, name: n, price: 0, type: 'swap' };
                                  })
                                };
                                setEditingOrder({ ...editingOrder, items: newItems });
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <button 
                      onClick={() => {
                        setEditingOrder({
                          ...editingOrder,
                          items: [...editingOrder.items, { id: 'custom-' + Date.now(), name: 'Novo Item', quantity: 1, price: 0, week: 1 }]
                        });
                      }}
                      className="w-full py-3 border border-dashed border-white/10 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-bg-light/40 hover:border-accent/40 hover:text-accent transition-all cursor-pointer"
                    >
                      + Adicionar Item
                    </button>
                  </div>
                </div>

                {/* Order Value & Status */}
                <div className="space-y-4">
                  <h3 className="text-accent font-bold text-[10px] uppercase tracking-widest border-b border-white/10 pb-2">Valores e Status</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Valor Total ($)</label>
                      <input 
                        type="number" 
                        step="0.01"
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" 
                        value={editingOrder.total} 
                        onChange={e => setEditingOrder({...editingOrder, total: parseFloat(e.target.value) || 0})} 
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Status</label>
                      <select 
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" 
                        value={editingOrder.status} 
                        onChange={e => setEditingOrder({...editingOrder, status: e.target.value as any})}
                      >
                        <option value="pending" className="bg-primary">Pendente</option>
                        <option value="confirmed" className="bg-primary">Confirmado</option>
                        <option value="delivered" className="bg-primary">Entregue</option>
                        <option value="cancelled" className="bg-primary">Cancelado</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 pt-8">
                <button 
                  onClick={() => deleteOrder(editingOrder.id)} 
                  className="py-4 px-6 bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> Excluir Pedido
                </button>
                <div className="flex-1 flex gap-4">
                  <button onClick={() => setEditingOrder(null)} className="flex-1 py-4 bg-white/5 text-bg-light font-bold rounded-2xl hover:bg-white/10 transition-all">Cancelar</button>
                  <button onClick={updateOrder} className="flex-1 py-4 bg-accent text-primary font-bold rounded-2xl shadow-lg shadow-accent/10 hover:bg-white transition-all">Salvar Alterações</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* View Order Details Modal (Cronograma & Pedidos) */}
        {viewingOrderDetails && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 md:p-6 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingOrderDetails(null)}
              className="fixed inset-0 bg-primary/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative glass bg-[#0F291E]/95 backdrop-blur-2xl border border-white/20 p-6 md:p-8 rounded-[2.5rem] w-full max-w-3xl shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto text-bg-light"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-[0.25em] text-accent/90 bg-accent/15 border border-accent/30 px-2.5 py-0.5 rounded-lg">
                      DETALHES DO PEDIDO
                    </span>
                    <span className="text-[10px] font-mono font-bold text-bg-light/50 bg-white/5 px-2 py-0.5 rounded-lg border border-white/10">
                      #{viewingOrderDetails.id.slice(-6).toUpperCase()}
                    </span>
                  </div>
                  <h3 className="serif text-3xl font-bold text-accent">
                    {viewingOrderDetails.customerName}
                  </h3>
                  <p className="text-[11px] text-bg-light/60 flex items-center gap-1.5">
                    <Calendar size={13} /> Criado em: {viewingOrderDetails.createdAt?.seconds 
                      ? new Date(viewingOrderDetails.createdAt.seconds * 1000).toLocaleString('pt-BR') 
                      : new Date().toLocaleString('pt-BR')}
                  </p>
                </div>

                <button
                  onClick={() => setViewingOrderDetails(null)}
                  className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/15 text-bg-light/60 hover:text-white transition-all border border-white/10"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Gerenciamento de Status em Tempo Real */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-5 space-y-4">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-bg-light/70 border-b border-white/5 pb-2">
                  <span className="flex items-center gap-1.5 text-accent">
                    <ShieldCheck size={14} /> Gerenciamento de Status em Tempo Real
                  </span>
                  <span className="text-[9px] text-bg-light/40 lowercase tracking-normal">
                    clique nos botões para alterar
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Status Pagamento */}
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/50">Status Pagamento</p>
                    <div>
                      {viewingOrderDetails.paymentStatus === 'paid_100' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          <CheckCircle2 size={12} /> PAGO 100%
                        </span>
                      ) : viewingOrderDetails.paymentStatus === 'deposit_50' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          🟡 50% SINAL
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-bg-light/80 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          ⚪ NÃO PAGO
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1 pt-1">
                      <button
                        onClick={() => handleUpdateOrderPaymentStatus(viewingOrderDetails.id, 'unpaid')}
                        className={`py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all ${(!viewingOrderDetails.paymentStatus || viewingOrderDetails.paymentStatus === 'unpaid') ? 'bg-white/20 text-white' : 'bg-white/5 text-bg-light/60 hover:bg-white/10'}`}
                      >
                        Não Pago
                      </button>
                      <button
                        onClick={() => handleUpdateOrderPaymentStatus(viewingOrderDetails.id, 'deposit_50')}
                        className={`py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all ${viewingOrderDetails.paymentStatus === 'deposit_50' ? 'bg-amber-500/30 text-amber-300 font-bold' : 'bg-white/5 text-bg-light/60 hover:bg-white/10'}`}
                      >
                        50% Sinal
                      </button>
                      <button
                        onClick={() => handleUpdateOrderPaymentStatus(viewingOrderDetails.id, 'paid_100')}
                        className={`py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all ${viewingOrderDetails.paymentStatus === 'paid_100' ? 'bg-green-500/30 text-green-300 font-bold' : 'bg-white/5 text-bg-light/60 hover:bg-white/10'}`}
                      >
                        Pago 100%
                      </button>
                    </div>
                  </div>

                  {/* Validação Produção */}
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/50">Validação Produção</p>
                    <div>
                      {viewingOrderDetails.productionStatus === 'ready' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          ✅ PRONTO
                        </span>
                      ) : viewingOrderDetails.productionStatus === 'in_progress' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-orange-500/20 border border-orange-500/30 text-orange-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          🔥 EM PREPARO
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          ⏳ PENDENTE
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleProductionStatus(viewingOrderDetails.id, viewingOrderDetails.productionStatus)}
                      className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-accent hover:text-primary font-bold text-[9px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                    >
                      <Utensils size={12} /> Alternar Produção
                    </button>
                  </div>

                  {/* Status da Entrega */}
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 space-y-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/50">Status da Entrega</p>
                    <div>
                      {(viewingOrderDetails.deliveryStatus === 'delivered' || viewingOrderDetails.status === 'delivered') ? (
                        <span className="px-2.5 py-1 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          ✅ ENTREGUE
                        </span>
                      ) : viewingOrderDetails.deliveryStatus === 'out_for_delivery' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          🚚 A CAMINHO
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 font-bold text-[10px] uppercase flex items-center gap-1.5 w-fit">
                          ⏳ A ENTREGAR
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleDeliveryStatus(viewingOrderDetails.id, viewingOrderDetails.deliveryStatus, viewingOrderDetails.status)}
                      className="w-full py-2 px-3 rounded-lg bg-white/10 hover:bg-accent hover:text-primary font-bold text-[9px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                    >
                      <Truck size={12} /> Alternar A Entregar
                    </button>
                  </div>
                </div>
              </div>

              {/* Opção de Entrega & Horário e Data Agendada */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
                    <Truck size={20} />
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-amber-400/80">Opção de Entrega</p>
                    <p className="text-sm font-bold text-bg-light">
                      {viewingOrderDetails.deliveryType === 'pickup' ? 'Retirada no Balcão' : 'Delivery (Entrega no Endereço)'}
                    </p>
                  </div>
                </div>

                <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <Clock size={20} />
                  </div>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-blue-400/80">Horário e Data Agendada</p>
                    <p className="text-sm font-bold text-bg-light">
                      {viewingOrderDetails.scheduledTime || '06:00 PM'} • {viewingOrderDetails.deliveryDate || 'Data padrão'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Dados do Cliente / Contato */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-bg-light/60 flex items-center gap-1.5">
                  <Users size={13} className="text-accent" /> Dados do Cliente / Contato
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/40">Nome do Cliente</p>
                    <p className="font-bold text-bg-light">{viewingOrderDetails.customerName}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/40">Telefone / WhatsApp</p>
                    <a
                      href={`https://wa.me/${viewingOrderDetails.customerPhone?.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-accent hover:underline flex items-center gap-1"
                    >
                      <Phone size={12} /> {viewingOrderDetails.customerPhone}
                    </a>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/40">E-mail</p>
                    <p className="font-bold text-bg-light/80">{viewingOrderDetails.customerEmail || 'Não informado'}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-bg-light/40">Aniversário</p>
                    <p className="font-bold text-bg-light/80">{viewingOrderDetails.customerBirthday || 'Não informado'}</p>
                  </div>
                </div>

                {viewingOrderDetails.address && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-start gap-3 mt-2">
                    <MapPin size={18} className="text-red-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-red-400">Endereço de Entrega</p>
                      <p className="text-xs font-semibold text-bg-light mt-0.5">
                        {viewingOrderDetails.address} {viewingOrderDetails.apt ? `, Apt ${viewingOrderDetails.apt}` : ''}
                      </p>
                      <p className="text-[11px] text-bg-light/60">
                        {viewingOrderDetails.city} {viewingOrderDetails.zipCode ? `- CEP: ${viewingOrderDetails.zipCode}` : ''}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Itens do Pedido */}
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-bg-light/70 flex items-center gap-1.5">
                  <Package size={14} className="text-accent" /> Itens do Pedido ({viewingOrderDetails.items.reduce((acc, i) => acc + i.quantity, 0)})
                </p>

                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {viewingOrderDetails.items.map((item, idx) => (
                    <div key={idx} className="bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-black text-white font-mono font-bold text-xs">
                            {item.quantity}x
                          </span>
                          <span className="font-bold text-sm text-bg-light">{item.name}</span>
                          {item.week && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-accent/20 text-accent">
                              Semana {item.week}
                            </span>
                          )}
                          {item.isMonthlyExtra && (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300">
                              Extra Semanal
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-sm text-accent">
                          $ {(item.price * item.quantity).toFixed(2)}
                        </span>
                      </div>

                      {/* Exclusions */}
                      {item.exclusions && item.exclusions.length > 0 && (
                        <div className="bg-emerald-950/40 border border-emerald-500/20 rounded-xl p-2.5 text-xs text-emerald-300 flex items-center gap-2">
                          <span className="font-bold uppercase text-[9px] tracking-wider text-emerald-400">Remover:</span>
                          <span>{item.exclusions.join(', ')}</span>
                        </div>
                      )}

                      {/* Customizations / Trocas */}
                      {item.customizations && item.customizations.length > 0 && (
                        <div className="bg-amber-950/30 border border-amber-500/20 rounded-xl p-2.5 text-xs text-amber-200 space-y-1">
                          <p className="font-bold uppercase text-[9px] tracking-wider text-amber-400">
                            Recheios Escolhidos / Trocas / Extras:
                          </p>
                          <p className="text-[11px]">
                            {item.customizations.map((c: any) => `${c.name} ${c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}`).join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Resumo Financeiro */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-bg-light/50">Total Geral do Pedido</p>
                  <p className="text-xs text-bg-light/60">Itens e opcionais inclusos</p>
                </div>
                <div className="text-right">
                  <p className="serif text-3xl font-bold text-accent">
                    $ {viewingOrderDetails.total.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/10">
                <button
                  onClick={() => setViewingOrderDetails(null)}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-bg-light flex items-center justify-center gap-2 transition-all"
                >
                  <Search size={14} /> Ver na Lista Geral
                </button>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={() => printOrderTicket(viewingOrderDetails)}
                    className="flex-1 sm:flex-initial px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-bg-light flex items-center justify-center gap-2 border border-white/10 transition-all"
                  >
                    <Printer size={14} /> Imprimir Comanda
                  </button>
                  <button
                    onClick={() => setViewingOrderDetails(null)}
                    className="flex-1 sm:flex-initial px-6 py-3 rounded-2xl bg-accent hover:bg-white text-primary font-bold text-xs uppercase tracking-wider transition-all"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Edit Customization Modal */}
        {editingCustomization && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingCustomization(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-10 rounded-[3rem] w-full max-w-lg shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                {isMonthlyCustomization(editingCustomization) && <Sparkles className="text-accent" size={24} />}
                <h2 className="serif-italic text-accent text-3xl">
                  {isMonthlyCustomization(editingCustomization) ? 'Editar Customização Monthly' : 'Editar Customização'}
                </h2>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Nome</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomization.name} onChange={e => setEditingCustomization({...editingCustomization, name: e.target.value})} />
                </div>
                
                {/* Imagem */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Foto / Imagem</label>
                  <div className="flex items-center gap-4">
                    {editingCustomization.image ? (
                      <img src={editingCustomization.image} className="w-14 h-14 rounded-xl object-cover border border-white/10" alt="Preview" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white/5 border border-dashed border-white/10 flex items-center justify-center text-bg-light/20">
                        <Upload size={18} />
                      </div>
                    )}
                    <label className="flex-1 cursor-pointer bg-white/5 border border-white/10 border-dashed rounded-xl p-3 text-center hover:border-accent/40 transition-all">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40">
                        {editingCustomization.image ? 'Alterar Imagem' : 'Upload Imagem'}
                      </span>
                      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'edit_customization')} />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Tipo</label>
                    <select className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomization.type} onChange={e => setEditingCustomization({...editingCustomization, type: e.target.value as any})}>
                      {(isExtraCustomization(editingCustomization) || isMonthlyCustomization(editingCustomization) || isWeeklyCustomization(editingCustomization)) ? (
                        <>
                          <option value="monthly_extra" className="bg-primary text-bg-light">Adicional / Sobremesa (Upsell)</option>
                          <option value="side" className="bg-primary text-bg-light">Acompanhamento Extra (Side)</option>
                          <option value="swap" className="bg-primary text-bg-light">Troca Especial (Swap)</option>
                        </>
                      ) : (
                        <>
                          <option value="side" className="bg-primary text-bg-light">Acompanhamento (Side)</option>
                          <option value="swap" className="bg-primary text-bg-light">Troca (Swap)</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Valor Extra ($)</label>
                    <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomization.price} onChange={e => setEditingCustomization({...editingCustomization, price: e.target.value as any})} />
                  </div>
                </div>

                {(isExtraCustomization(editingCustomization) || isMonthlyCustomization(editingCustomization) || isWeeklyCustomization(editingCustomization)) && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Descrição Curta</label>
                      <input type="text" placeholder="Descrição ou porção" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomization.description || ''} onChange={e => setEditingCustomization({...editingCustomization, description: e.target.value})} />
                    </div>

                    {/* Onde este Extra estará disponível? */}
                    <div className="space-y-2 pt-1">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-accent ml-2 flex items-center gap-1.5">
                        <CalendarDays size={13} /> Onde este Extra estará disponível?
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCustomization({...editingCustomization, menuScope: 'weekly'})}
                          className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                            editingCustomization.menuScope === 'weekly'
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                              : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                          }`}
                        >
                          <Calendar size={14} />
                          <span className="text-xs">Apenas Weekly</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingCustomization({...editingCustomization, menuScope: 'monthly'})}
                          className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                            editingCustomization.menuScope === 'monthly' || (!editingCustomization.menuScope && isMonthlyCustomization(editingCustomization))
                              ? 'bg-accent text-primary border-accent font-bold'
                              : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                          }`}
                        >
                          <Package size={14} />
                          <span className="text-xs">Apenas Monthly</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingCustomization({...editingCustomization, menuScope: 'both'})}
                          className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${
                            editingCustomization.menuScope === 'both'
                              ? 'bg-accent text-primary border-accent font-bold'
                              : 'bg-white/5 border-white/10 text-bg-light/50 hover:border-white/20'
                          }`}
                        >
                          <Sparkles size={14} />
                          <span className="text-xs">Ambos</span>
                        </button>
                      </div>
                    </div>

                    {(editingCustomization.menuScope === 'monthly' || editingCustomization.menuScope === 'both' || !editingCustomization.menuScope) && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Semanas Disponíveis (Monthly)</label>
                        <div className="flex gap-2">
                          {[1, 2, 3, 4].map(w => {
                            const weeks = editingCustomization.applicableWeeks || [1, 2, 3, 4];
                            const isSelected = weeks.includes(w);
                            return (
                              <button
                                key={w}
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    if (weeks.length > 1) {
                                      setEditingCustomization({
                                        ...editingCustomization,
                                        applicableWeeks: weeks.filter(n => n !== w)
                                      });
                                    }
                                  } else {
                                    setEditingCustomization({
                                      ...editingCustomization,
                                      applicableWeeks: [...weeks, w].sort()
                                    });
                                  }
                                }}
                                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                                  isSelected 
                                    ? 'bg-accent text-primary border-accent shadow-md' 
                                    : 'bg-white/5 text-bg-light/40 border-white/10'
                                }`}
                              >
                                Semana {w}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="flex gap-4 pt-4">
                  <button onClick={() => setEditingCustomization(null)} className="flex-1 py-4 bg-white/5 text-bg-light font-bold rounded-2xl">Cancelar</button>
                  <button onClick={updateCustomization} className="flex-1 py-4 bg-accent text-primary font-bold rounded-2xl shadow-lg shadow-accent/10">Salvar</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Edit Plan Modal */}
        {editingPlan && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingPlan(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-12 rounded-[3rem] w-full max-w-lg shadow-2xl">
              <h2 className="serif-italic text-accent text-4xl mb-8">Editar Plano</h2>
              <div className="space-y-4">
                <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingPlan.name} onChange={e => setEditingPlan({...editingPlan, name: e.target.value})} />
                <div className="grid grid-cols-2 gap-4">
                  <input type="number" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingPlan.mealsPerWeek} onChange={e => setEditingPlan({...editingPlan, mealsPerWeek: parseInt(e.target.value)})} />
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingPlan.price} onChange={e => setEditingPlan({...editingPlan, price: e.target.value})} />
                </div>
                <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingPlan.savings} onChange={e => setEditingPlan({...editingPlan, savings: e.target.value})} />
                <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingPlan.description} onChange={e => setEditingPlan({...editingPlan, description: e.target.value})} />
                <button onClick={updatePlan} className="w-full bg-accent text-primary py-4 rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-white transition-all">Atualizar Plano</button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Edit Menu Item Modal */}
        {editingItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingItem(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-12 rounded-[3rem] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
              <h2 className="serif-italic text-accent text-4xl mb-8">Editar Produto</h2>
              <div className="space-y-4">
                <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingItem.name} onChange={e => setEditingItem({...editingItem, name: e.target.value})} />
                <textarea className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light h-24 focus:outline-none focus:border-accent/30" value={editingItem.description} onChange={e => setEditingItem({...editingItem, description: e.target.value})} />
                
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Ingredientes para Exclusão</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingItem.exclusions || ''} onChange={e => setEditingItem({...editingItem, exclusions: e.target.value})} />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Customizações Disponíveis (Sides/Swaps dos outros menus)</label>
                  <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-white/5 rounded-xl border border-white/10">
                    {globalCustomizations.filter(c => !isExtraCustomization(c)).length === 0 ? (
                      <p className="text-[11px] text-bg-light/40 italic p-2 col-span-2">Nenhum side/swap regular cadastrado.</p>
                    ) : (
                      globalCustomizations.filter(c => !isExtraCustomization(c)).map(cust => (
                        <label key={cust.id} className="flex items-center gap-2 text-xs text-bg-light/70 cursor-pointer hover:text-accent transition-colors">
                          <input 
                            type="checkbox" 
                            className="accent-accent"
                            checked={editingItem.customizationIds?.includes(cust.id)}
                            onChange={e => {
                              const ids = editingItem.customizationIds || [];
                              if (e.target.checked) {
                                setEditingItem({...editingItem, customizationIds: [...ids, cust.id]});
                              } else {
                                setEditingItem({...editingItem, customizationIds: ids.filter((id: string) => id !== cust.id)});
                              }
                            }}
                          />
                          <span className="truncate">{cust.name} ({cust.type === 'side' ? 'Side' : 'Swap'})</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                {/* Customizações Extras */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between ml-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-accent flex items-center gap-1.5">
                      <Sparkles size={12} /> Customizações Extras (Doces, Sobremesas & Upsells)
                    </label>
                    <span className="text-[9px] text-bg-light/40 uppercase">Cobrados à parte</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-white/5 rounded-xl border border-accent/20">
                    {globalCustomizations.filter(c => isExtraCustomization(c)).length === 0 ? (
                      <p className="text-[11px] text-bg-light/40 italic p-2 col-span-2">Nenhum adicional extra cadastrado. Crie na aba "Extras".</p>
                    ) : (
                      globalCustomizations.filter(c => isExtraCustomization(c)).map(cust => {
                        const isChecked = (editingItem.monthlyCustomizationIds?.includes(cust.id)) || (editingItem.customizationIds?.includes(cust.id));
                        return (
                          <label key={cust.id} className="flex items-center gap-2 text-xs text-bg-light/80 cursor-pointer hover:text-accent transition-colors p-1 rounded-lg hover:bg-white/5">
                            <input 
                              type="checkbox" 
                              className="accent-accent"
                              checked={isChecked}
                              onChange={e => {
                                const mIds = editingItem.monthlyCustomizationIds || [];
                                const cIds = editingItem.customizationIds || [];
                                if (e.target.checked) {
                                  setEditingItem({
                                    ...editingItem,
                                    monthlyCustomizationIds: [...mIds, cust.id],
                                    customizationIds: [...cIds.filter(id => id !== cust.id), cust.id]
                                  });
                                } else {
                                  setEditingItem({
                                    ...editingItem,
                                    monthlyCustomizationIds: mIds.filter((id: string) => id !== cust.id),
                                    customizationIds: cIds.filter((id: string) => id !== cust.id)
                                  });
                                }
                              }}
                            />
                            <span className="truncate font-medium">{cust.name}</span>
                            <span className="text-accent text-[10px] ml-auto font-bold">+${cust.price.toFixed(2)}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingItem.price} onChange={e => setEditingItem({...editingItem, price: e.target.value})} />
                  <select className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingItem.categoryId} onChange={e => setEditingItem({...editingItem, categoryId: e.target.value})}>
                    {categories.map(cat => <option key={cat.id} value={cat.id} className="bg-primary text-bg-light">{cat.name}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
                  <input
                    type="checkbox"
                    id="edit-weekly-menu"
                    className="w-4 h-4 accent-accent cursor-pointer"
                    checked={Boolean(editingItem.isWeekly)}
                    onChange={e => setEditingItem({...editingItem, isWeekly: e.target.checked})}
                  />
                  <label htmlFor="edit-weekly-menu" className="text-xs text-bg-light cursor-pointer select-none">
                    <span className="font-bold text-accent">Disponível no Weekly Menu (Cardápio Semanal Avulso)</span>
                    <p className="text-[10px] text-bg-light/50">Exibe este prato no cardápio de compras avulsas semanais</p>
                  </label>
                </div>
                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
                  <input
                    type="checkbox"
                    id="edit-monthly-extra"
                    className="w-4 h-4 accent-accent cursor-pointer"
                    checked={Boolean(editingItem.isMonthlyExtra)}
                    onChange={e => setEditingItem({...editingItem, isMonthlyExtra: e.target.checked})}
                  />
                  <label htmlFor="edit-monthly-extra" className="text-xs text-bg-light cursor-pointer select-none">
                    <span className="font-bold text-accent">Extra no Plano Mensal</span>
                    <p className="text-[10px] text-bg-light/50">Cobrado à parte (+$) e não desconta das refeições semanais do plano</p>
                  </label>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Disponível em quais Semanas (Plano Mensal)?</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4].map(w => {
                      const currentWeeks: number[] = Array.isArray(editingItem.weeks) && editingItem.weeks.length > 0 
                        ? editingItem.weeks 
                        : (editingItem.week ? [editingItem.week] : [1, 2, 3, 4]);
                      const isSelected = currentWeeks.includes(w);
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => {
                            let updatedWeeks: number[];
                            if (isSelected) {
                              if (currentWeeks.length > 1) {
                                updatedWeeks = currentWeeks.filter((n: number) => n !== w);
                              } else {
                                updatedWeeks = currentWeeks;
                              }
                            } else {
                              updatedWeeks = [...currentWeeks, w].sort();
                            }
                            setEditingItem({ ...editingItem, weeks: updatedWeeks, week: updatedWeeks[0] });
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                            isSelected 
                              ? 'bg-accent text-primary border-accent shadow-md shadow-accent/10' 
                              : 'bg-white/5 text-bg-light/40 border-white/10 hover:border-white/20'
                          }`}
                        >
                          Semana {w}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-40 border-2 border-dashed border-white/10 rounded-[2rem] relative overflow-hidden bg-white/5">
                  <img src={editingItem.image} className="absolute inset-0 w-full h-full object-cover" />
                  <input type="file" accept="image/*" onChange={e => handleImageUpload(e, 'edit_item')} className="absolute inset-0 opacity-0 cursor-pointer" />
                </div>
                <div className="flex gap-4 pt-4">
                  <button onClick={() => setEditingItem(null)} className="flex-1 py-4 bg-white/5 text-bg-light font-bold rounded-2xl">Cancelar</button>
                  <button onClick={updateMenuItem} className="flex-1 py-4 bg-accent text-primary font-bold rounded-2xl shadow-lg shadow-accent/10">Salvar Alterações</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Edit Category Modal */}
        {editingCategory && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingCategory(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-12 rounded-[3rem] w-full max-w-md shadow-2xl">
              <h2 className="serif-italic text-accent text-4xl mb-8">Editar Categoria</h2>
              <div className="space-y-4">
                <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCategory.name} onChange={e => setEditingCategory({...editingCategory, name: e.target.value})} />
                <div className="flex gap-4 pt-4">
                  <button onClick={() => setEditingCategory(null)} className="flex-1 py-4 bg-white/5 text-bg-light font-bold rounded-2xl">Cancelar</button>
                  <button onClick={updateCategory} className="flex-1 py-4 bg-accent text-primary font-bold rounded-2xl shadow-lg shadow-accent/10">Salvar</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Edit Customer Modal */}
        {editingCustomer && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingCustomer(null)} className="absolute inset-0 bg-primary/80 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-12 rounded-[3rem] w-full max-w-2xl shadow-2xl overflow-y-auto max-h-[90vh]">
              <h2 className="serif-italic text-accent text-4xl mb-8">Editar Cliente</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Nome</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.name} onChange={e => setEditingCustomer({...editingCustomer, name: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">WhatsApp</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.phone} onChange={e => setEditingCustomer({...editingCustomer, phone: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">E-mail</label>
                  <input type="email" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.email} onChange={e => setEditingCustomer({...editingCustomer, email: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Aniversário</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.birthday || ''} onChange={e => setEditingCustomer({...editingCustomer, birthday: e.target.value})} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Endereço</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.address} onChange={e => setEditingCustomer({...editingCustomer, address: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Apto</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.apt} onChange={e => setEditingCustomer({...editingCustomer, apt: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Zip Code</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.zipCode} onChange={e => setEditingCustomer({...editingCustomer, zipCode: e.target.value})} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-bg-light/40 ml-2">Cidade</label>
                  <input type="text" className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-bg-light focus:outline-none focus:border-accent/30" value={editingCustomer.city} onChange={e => setEditingCustomer({...editingCustomer, city: e.target.value})} />
                </div>
              </div>
              <div className="flex gap-4 pt-8">
                <button onClick={() => setEditingCustomer(null)} className="flex-1 py-4 bg-white/5 text-bg-light font-bold rounded-2xl">Cancelar</button>
                <button onClick={updateCustomer} className="flex-1 py-4 bg-accent text-primary font-bold rounded-2xl shadow-lg shadow-accent/10">Salvar</button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Mobile Preview Simulator Modal */}
        {isPreviewOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsPreviewOpen(false)} className="absolute inset-0 bg-primary/90 backdrop-blur-md" />
            
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }} 
              className="relative z-10 w-full max-w-5xl h-full flex flex-col items-center justify-center"
            >
              {/* Header for the Preview */}
              <div className="w-full flex items-center justify-between mb-8 text-white">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white/10 rounded-2xl">
                    <Eye className="text-accent" />
                  </div>
                  <div>
                    <h3 className="serif-italic text-2xl">Visão do Cliente</h3>
                    <p className="text-white/40 text-xs uppercase tracking-widest">Simulador Mobile</p>
                  </div>
                </div>
                <button onClick={() => setIsPreviewOpen(false)} className="p-4 hover:bg-white/10 rounded-full transition-all">
                  <X size={32} />
                </button>
              </div>

              {/* iPhone Frame Simulator */}
              <div className="relative mx-auto border-primary dark:border-primary bg-primary border-[14px] rounded-[2.5rem] h-[700px] w-[340px] shadow-2xl overflow-hidden">
                <div className="h-[32px] w-[3px] bg-primary dark:bg-primary absolute -left-[17px] top-[72px] rounded-l-lg"></div>
                <div className="h-[46px] w-[3px] bg-primary dark:bg-primary absolute -left-[17px] top-[124px] rounded-l-lg"></div>
                <div className="h-[46px] w-[3px] bg-primary dark:bg-primary absolute -left-[17px] top-[178px] rounded-l-lg"></div>
                <div className="h-[64px] w-[3px] bg-primary dark:bg-primary absolute -right-[17px] top-[142px] rounded-r-lg"></div>
                
                {/* Screen Content */}
                <div className="rounded-[2rem] overflow-hidden w-full h-full bg-white relative">
                  {/* Notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 h-6 w-32 bg-primary rounded-b-2xl z-50 pointer-events-none"></div>
                  
                  {/* The actual Menu page via iframe to ensure identical experience including backgrounds and footer */}
                  <iframe 
                    src={`${window.location.origin}${window.location.pathname}#/order/${slug}`}
                    className="w-full h-full border-none"
                    title="Menu Preview"
                  />
                </div>
              </div>
              
              <p className="mt-8 text-white/30 text-sm flex items-center gap-2">
                <Smartphone size={16} /> Interaja com o simulador para testar a experiência do cliente
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
