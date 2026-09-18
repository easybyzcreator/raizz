import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, query, orderBy, addDoc, setDoc, doc, serverTimestamp } from 'firebase/firestore';
import { MenuItem, Category, Customization, CartItem, isMonthlyExtraItem, isMonthlyCustomization, isWeeklyCustomization } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { ShoppingCart, Plus, Minus, X, Users, Phone, Mail, Cake, MapPin, Hash, Calendar, FileText, Check, ArrowRight, Leaf, Sparkles, Sprout, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useParams } from 'react-router-dom';

export default function Menu() {
  const { slug } = useParams<{ slug: string }>();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [globalCustomizations, setGlobalCustomizations] = useState<Customization[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [menuMode, setMenuMode] = useState<'weekly' | 'monthly' | 'reset'>('weekly');
  const [resetConfigs, setResetConfigs] = useState<any>({});
  const [confirmationMethod, setConfirmationMethod] = useState<'whatsapp' | 'sms' | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'review' | 'registration'>('review');
  const [showUpsell, setShowUpsell] = useState(false);
  const [selectedUpsellItems, setSelectedUpsellItems] = useState<{id: string, quantity: number}[]>([]);
  const [showIntro, setShowIntro] = useState(true);
  const [introStep, setIntroStep] = useState<'welcome' | 'planType' | 'gutResetPlans' | 'monthlyPlanSelection'>('welcome');
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null);
  const [activeWeek, setActiveWeek] = useState<number>(1);
  const [planConfigs, setPlanConfigs] = useState<any[]>([]);
  const [notificationPhone, setNotificationPhone] = useState('+1');
  
  // Customization Modal State
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedDetailItem, setSelectedDetailItem] = useState<MenuItem | null>(null);
  const [selectedExclusions, setSelectedExclusions] = useState<string[]>([]);
  const [selectedCustomizations, setSelectedCustomizations] = useState<Customization[]>([]);

  const [customerInfo, setCustomerInfo] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('raizz_customer_info');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // ignore parsing errors
        }
      }
    }
    return { 
      name: '', 
      phone: '', 
      email: '',
      birthday: '',
      address: '',
      apt: '',
      zipCode: '',
      city: '',
      observations: ''
    };
  });

  useEffect(() => {
    localStorage.setItem('raizz_customer_info', JSON.stringify(customerInfo));
  }, [customerInfo]);

  useEffect(() => {
    if (showIntro) {
      document.body.classList.add('intro-active');
    } else {
      document.body.classList.remove('intro-active');
    }
    const event = new CustomEvent('intro-change', { detail: showIntro });
    window.dispatchEvent(event);
    
    return () => {
      document.body.classList.remove('intro-active');
      const event = new CustomEvent('intro-change', { detail: false });
      window.dispatchEvent(event);
    };
  }, [showIntro]);

  useEffect(() => {
    const isModalOpen = customizingItem !== null || selectedDetailItem !== null || isCartOpen;
    if (isModalOpen) {
      document.body.classList.add('modal-active');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('modal-active');
      document.body.style.overflow = '';
    }
    
    const event = new CustomEvent('modal-state-change', { detail: isModalOpen });
    window.dispatchEvent(event);

    return () => {
      document.body.classList.remove('modal-active');
      document.body.style.overflow = '';
      const event = new CustomEvent('modal-state-change', { detail: false });
      window.dispatchEvent(event);
    };
  }, [customizingItem, selectedDetailItem, isCartOpen]);

  useEffect(() => {
    // Simultaneous fetching using separate onSnapshot listeners
    const qCats = query(collection(db, 'categories'), orderBy('order'));
    const unsubCats = onSnapshot(qCats, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() } as Category)));
    });

    const qMenu = query(collection(db, 'menu'), orderBy('order'));
    const unsubMenu = onSnapshot(qMenu, (snap) => {
      const menuItems = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as MenuItem));
      setItems(menuItems.filter(item => item.available));
    });

    const unsubCusts = onSnapshot(collection(db, 'customizations'), (snap) => {
      setGlobalCustomizations(snap.docs.map(d => ({ id: d.id, ...d.data() } as Customization)));
    });

    const unsubPlans = onSnapshot(query(collection(db, 'planConfigs'), orderBy('order')), (snap) => {
      setPlanConfigs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubReset = onSnapshot(collection(db, 'resetConfigs'), (snap) => {
      const configs: any = {};
      snap.docs.forEach(d => configs[d.id] = d.data());
      setResetConfigs(configs);
    });

    const unsubSettings = onSnapshot(doc(db, 'settings', 'notifications'), (doc) => {
      if (doc.exists()) {
        setNotificationPhone(doc.data().phone || '+1');
      }
    });

    return () => {
      unsubCats();
      unsubMenu();
      unsubCusts();
      unsubPlans();
      unsubReset();
      unsubSettings();
    };
  }, []);

  const addToCart = (item: MenuItem) => {
    // If monthly plan, check if quota for active week is reached (only regular meals count)
    if (menuMode === 'monthly' && selectedPlan) {
      const isExtra = isMonthlyExtraItem(item, categories, globalCustomizations);
      if (!isExtra) {
        const regularItemsInActiveWeek = cart
          .filter(i => (i.addedForWeek || 1) === activeWeek && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
          .reduce((acc, curr) => acc + curr.quantity, 0);
        if (regularItemsInActiveWeek >= selectedPlan.mealsPerWeek) {
          toast.error(`You have already selected ${selectedPlan.mealsPerWeek} meals for Week ${activeWeek}.`);
          return;
        }
      }
    } else if (selectedPlan) {
      // Weekly plan limit
      const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
      if (totalItems >= selectedPlan.mealsPerWeek) {
        toast.error(`Your plan only allows ${selectedPlan.mealsPerWeek} meals.`);
        return;
      }
    }

    // If item has customizations, open modal
    if ((item.exclusions && item.exclusions.trim()) || (item.customizationIds && item.customizationIds.length > 0)) {
      setCustomizingItem(item);
      setSelectedExclusions([]);
      setSelectedCustomizations([]);
      return;
    }

    // Otherwise add directly
    confirmAddToCart(item, [], []);
  };

  const confirmAddToCart = (item: MenuItem, exclusions: string[], customizations: Customization[]) => {
    setCart(prev => {
      // Check if exact same item with same customizations exists
      const existing = prev.find(i => 
        i.item.id === item.id && 
        i.addedForWeek === activeWeek &&
        JSON.stringify(i.selectedExclusions.sort()) === JSON.stringify(exclusions.sort()) &&
        JSON.stringify(i.selectedCustomizations.map(c => c.id).sort()) === JSON.stringify(customizations.map(c => c.id).sort())
      );

      let newCart;
      if (existing) {
        newCart = prev.map(i => i === existing ? { ...i, quantity: i.quantity + 1 } : i);
      } else {
        newCart = [...prev, { item, quantity: 1, selectedExclusions: exclusions, selectedCustomizations: customizations, addedForWeek: activeWeek }];
      }

      // Automatic week progression logic for monthly mode
      if (menuMode === 'monthly' && selectedPlan) {
        const isExtra = isMonthlyExtraItem(item, categories, globalCustomizations);
        const regularItemsInActiveWeek = newCart
          .filter(i => (i.addedForWeek || 1) === activeWeek && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
          .reduce((acc, curr) => acc + curr.quantity, 0);
        const remaining = selectedPlan.mealsPerWeek - regularItemsInActiveWeek;

        if (isExtra) {
          toast.success(`${item.name} added as Extra for Week ${activeWeek}! ✨`, {
            icon: '✨',
            duration: 3500
          });
        } else if (regularItemsInActiveWeek === selectedPlan.mealsPerWeek) {
          if (activeWeek < 4) {
            toast.success(`Week ${activeWeek} complete! Click the button below to continue to Week ${activeWeek + 1}.`, {
              duration: 4000,
              icon: '✨'
            });
          } else {
            toast.success(`${item.name} added! Monthly plan complete! ✨`, { icon: '🎉', duration: 5000 });
          }
        } else {
          toast.success(`${item.name} added! ${remaining} meals remaining for Week ${activeWeek}.`, {
            icon: '🍽️',
            duration: 3000
          });
        }
      } else {
        toast.success(`${item.name} added to your order`);
      }

      return newCart;
    });
    setCustomizingItem(null);
  };

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const updateQuantity = (index: number, delta: number) => {
    const itemToUpdate = cart[index];
    if (!itemToUpdate) return;

    if (delta > 0) {
      if (menuMode === 'monthly' && selectedPlan) {
        const isExtra = isMonthlyExtraItem(itemToUpdate.item, categories, globalCustomizations);
        if (!isExtra) {
          const week = itemToUpdate.addedForWeek || 1;
          const regularItemsInWeek = cart
            .filter(i => (i.addedForWeek || 1) === week && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
            .reduce((acc, curr) => acc + curr.quantity, 0);
          if (regularItemsInWeek >= selectedPlan.mealsPerWeek) {
            toast.error(`Week ${week} meal limit reached (${selectedPlan.mealsPerWeek} meals).`);
            return;
          }
        }
      } else if (selectedPlan) {
        const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
        if (totalItems >= selectedPlan.mealsPerWeek) {
          toast.error(`Plan limit reached (${selectedPlan.mealsPerWeek} meals).`);
          return;
        }
      }
    }

    setCart(prev => {
      const targetItem = prev[index];
      if (!targetItem) return prev;
      const newQty = targetItem.quantity + delta;
      if (newQty <= 0) {
        return prev.filter((_, idx) => idx !== index);
      }
      return prev.map((i, idx) => {
        if (idx === index) {
          return { ...i, quantity: newQty };
        }
        return i;
      });
    });
  };

  const handleDecreaseItemQty = (item: MenuItem) => {
    setCart(prev => {
      const idx = prev.findIndex(i => i.item.id === item.id && (menuMode !== 'monthly' || (i.addedForWeek || 1) === activeWeek));
      if (idx === -1) return prev;
      
      const targetItem = prev[idx];
      if (targetItem.quantity > 1) {
        return prev.map((itemObj, k) => k === idx ? { ...itemObj, quantity: itemObj.quantity - 1 } : itemObj);
      } else {
        return prev.filter((_, k) => k !== idx);
      }
    });
  };

  const total = useMemo(() => {
    let baseTotal = 0;
    if (menuMode === 'monthly' && selectedPlan) {
      const planBase = parseFloat(selectedPlan.price) || 0;
      const customizationsTotal = cart.reduce((acc, curr) => {
        const itemCustomizations = curr.selectedCustomizations.reduce((sum, c) => sum + (c.price || 0), 0);
        return acc + (itemCustomizations * curr.quantity);
      }, 0);
      const monthlyExtrasTotal = cart.reduce((acc, curr) => {
        if (isMonthlyExtraItem(curr.item, categories, globalCustomizations)) {
          return acc + (curr.item.price * curr.quantity);
        }
        return acc;
      }, 0);
      baseTotal = planBase + customizationsTotal + monthlyExtrasTotal;
    } else {
      baseTotal = cart.reduce((acc, curr) => {
        const itemBasePrice = curr.item.price;
        const customizationsPrice = curr.selectedCustomizations.reduce((sum, c) => sum + c.price, 0);
        return acc + ((itemBasePrice + customizationsPrice) * curr.quantity);
      }, 0);
    }
    const upsellTotal = selectedUpsellItems.reduce((acc, curr) => {
      const extra = globalCustomizations.find(g => g.id === curr.id);
      return acc + (extra?.price || 0) * curr.quantity;
    }, 0);
    return baseTotal + upsellTotal;
  }, [cart, menuMode, selectedPlan, selectedUpsellItems, globalCustomizations, categories]);

  const isCheckoutDisabled = useMemo(() => {
    if (menuMode === 'monthly' && selectedPlan) {
      for (let w = 1; w <= 4; w++) {
        const regularCount = cart
          .filter(i => (i.addedForWeek || 1) === w && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
          .reduce((acc, curr) => acc + curr.quantity, 0);
        if (regularCount !== selectedPlan.mealsPerWeek) {
          return true;
        }
      }
      return false;
    }
    const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
    if (menuMode === 'weekly' && selectedPlan) {
      return totalItems !== selectedPlan.mealsPerWeek;
    }
    // Flexible weekly: min 4 items
    if (menuMode === 'weekly' && !selectedPlan) {
      return totalItems < 4;
    }
    // Reset: at least 1 item
    if (menuMode === 'reset') {
      return totalItems === 0;
    }
    return false;
  }, [cart, menuMode, selectedPlan, categories, globalCustomizations]);

  const handleCheckout = async () => {
    if (menuMode === 'monthly' && selectedPlan) {
      for (let w = 1; w <= 4; w++) {
        const regularCount = cart
          .filter(i => (i.addedForWeek || 1) === w && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
          .reduce((acc, curr) => acc + curr.quantity, 0);
        if (regularCount !== selectedPlan.mealsPerWeek) {
          toast.error(`Please select exactly ${selectedPlan.mealsPerWeek} meals for Week ${w}. Currently have ${regularCount}.`);
          return;
        }
      }
    } else if (selectedPlan) {
      const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
      if (totalItems !== selectedPlan.mealsPerWeek) {
        toast.error(`Please select exactly ${selectedPlan.mealsPerWeek} meals for your plan. You have ${totalItems}.`);
        return;
      }
    } else if (menuMode !== 'reset') {
      const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
      if (totalItems < 4) {
        toast.error('Please add at least 4 items to proceed with your nourishment journey.');
        return;
      }
    }

    if (!customerInfo.name || !customerInfo.phone || !customerInfo.address || !customerInfo.email || !customerInfo.zipCode || !customerInfo.city) {
      toast.error('Please fill in all required delivery details.');
      return;
    }

    if (!confirmationMethod) {
      toast.error('Please select a confirmation method.');
      return;
    }

    try {
      // 1. Save Order to Firestore
      const orderData = {
        customerName: customerInfo.name,
        customerPhone: customerInfo.phone,
        customerEmail: customerInfo.email,
        customerBirthday: customerInfo.birthday,
        address: customerInfo.address,
        apt: customerInfo.apt,
        zipCode: customerInfo.zipCode,
        city: customerInfo.city,
        observations: customerInfo.observations,
        items: [
          ...cart.map(i => {
            const isExtra = menuMode === 'monthly' && isMonthlyExtraItem(i.item, categories, globalCustomizations);
            return {
              id: i.item.id,
              name: i.item.name,
              quantity: i.quantity,
              price: i.item.price,
              week: i.addedForWeek || 1,
              isMonthlyExtra: isExtra,
              exclusions: i.selectedExclusions,
              customizations: i.selectedCustomizations.map(c => ({ 
                name: c.name, 
                price: c.price,
                type: c.type || 'swap'
              }))
            };
          }),
          ...selectedUpsellItems.map(item => {
            const extra = globalCustomizations.find(g => g.id === item.id);
            return {
              id: item.id,
              name: `EXTRA: ${extra?.name || 'Unknown'}`,
              quantity: item.quantity,
              price: extra?.price || 0,
              week: 0, // 0 for global extras
              isMonthlyExtra: true,
              exclusions: [],
              customizations: []
            };
          })
        ],
        total,
        status: 'pending',
        createdAt: serverTimestamp(),
        menuMode,
        confirmationMethod
      };

      await addDoc(collection(db, 'orders'), orderData);

      // 2. Save/Update Customer to Firestore
      const customerId = customerInfo.phone.replace(/\D/g, '');
      const customerRef = doc(db, 'customers', customerId);
      
      await setDoc(customerRef, {
        name: customerInfo.name,
        phone: customerInfo.phone,
        email: customerInfo.email,
        birthday: customerInfo.birthday,
        address: customerInfo.address,
        apt: customerInfo.apt,
        zipCode: customerInfo.zipCode,
        city: customerInfo.city,
        lastOrderValue: total,
        lastOrderDate: serverTimestamp(),
        totalOrders: 1 
      }, { merge: true });

      // 3. Prepare WhatsApp / SMS message
      let fullOrderDetails = '';

      if (menuMode === 'monthly') {
        const weeks = [1, 2, 3, 4];
        const weekSections = weeks.map(w => {
          const weekItems = cart.filter(i => (i.addedForWeek || 1) === w);
          if (weekItems.length === 0) return null;
          const itemsText = weekItems.map(i => {
            const isExtra = isMonthlyExtraItem(i.item, categories, globalCustomizations);
            let line = `${i.quantity}x ${i.item.name}`;
            if (isExtra) {
              const extraCost = i.item.price * i.quantity;
              line = `✨ ${line} [Extra: +$${extraCost.toFixed(2)}]`;
            }
            if (i.selectedExclusions.length > 0) {
              line += `\n   ↳ No: ${i.selectedExclusions.join(', ')}`;
            }
            if (i.selectedCustomizations.length > 0) {
              const custs = i.selectedCustomizations.map(c => {
                const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
                const label = isSwap ? 'Swap' : 'Extra';
                return `${label}: ${c.name}${c.price > 0 ? ` (+$${c.price.toFixed(2)})` : ''}`;
              }).join(', ');
              line += `\n   ↳ ${custs}`;
            }
            return line;
          }).join('\n\n');
          return `*— WEEK ${w} —*\n${itemsText}`;
        }).filter(Boolean).join('\n\n');

        fullOrderDetails = weekSections;
      } else {
        fullOrderDetails = cart.map(i => {
          let line = `${i.quantity}x ${i.item.name}`;
          if (i.selectedExclusions.length > 0) {
            line += `\n   ↳ No: ${i.selectedExclusions.join(', ')}`;
          }
          if (i.selectedCustomizations.length > 0) {
            const custs = i.selectedCustomizations.map(c => {
              const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
              const label = isSwap ? 'Swap' : 'Extra';
              return `${label}: ${c.name}${c.price > 0 ? ` (+$${c.price.toFixed(2)})` : ''}`;
            }).join(', ');
            line += `\n   ↳ ${custs}`;
          }
          const itemTotal = (i.item.price + i.selectedCustomizations.reduce((s, c) => s + c.price, 0)) * i.quantity;
          line += ` ($${itemTotal.toFixed(2)})`;
          return line;
        }).join('\n\n');
      }

      const upsellDetails = selectedUpsellItems.map(item => {
        const extra = globalCustomizations.find(g => g.id === item.id);
        return `${item.quantity}x ${extra?.name} ($${((extra?.price || 0) * item.quantity).toFixed(2)})`;
      }).join('\n');

      if (upsellDetails) {
        fullOrderDetails += `\n\n*— EXTRAS / ADD-ONS —*\n${upsellDetails}`;
      }

      let financialSummary = `*TOTAL: $${total.toFixed(2)}*`;
      if (menuMode === 'monthly' && selectedPlan) {
        const planBase = parseFloat(selectedPlan.price) || 0;
        const customizationsTotal = cart.reduce((acc, curr) => acc + curr.selectedCustomizations.reduce((sum, c) => sum + (c.price || 0), 0) * curr.quantity, 0);
        const monthlyExtrasTotal = cart.reduce((acc, curr) => {
          if (isMonthlyExtraItem(curr.item, categories, globalCustomizations)) {
            return acc + (curr.item.price * curr.quantity);
          }
          return acc;
        }, 0);
        const upsellTotal = selectedUpsellItems.reduce((acc, curr) => {
          const extra = globalCustomizations.find(g => g.id === curr.id);
          return acc + (extra?.price || 0) * curr.quantity;
        }, 0);
        
        const summaryParts = [`Plan: $${planBase.toFixed(2)}`];
        if (customizationsTotal > 0) summaryParts.push(`Swaps: +$${customizationsTotal.toFixed(2)}`);
        if (monthlyExtrasTotal > 0) summaryParts.push(`Extras: +$${monthlyExtrasTotal.toFixed(2)}`);
        if (upsellTotal > 0) summaryParts.push(`Add-ons: +$${upsellTotal.toFixed(2)}`);
        financialSummary = `*Summary:* ${summaryParts.join(' | ')}\n*TOTAL: $${total.toFixed(2)}*`;
      }

      const planHeader = selectedPlan ? `\n*Plan:* ${selectedPlan.name} (${menuMode === 'monthly' ? 'Monthly' : 'Weekly'})` : `\n*Order Type:* ${menuMode === 'reset' ? 'Gut Reset' : 'Weekly Menu'}`;

      const thankYouSubText = "Thank you for your order with Raizz 🤍 We’ll be in touch soon to arrange payment and coordinate your delivery or pickup details.";
      const message = `*NEW ORDER FROM RAIZZ*\n\n*Customer:* ${customerInfo.name}\n*Phone:* ${customerInfo.phone}\n*Email:* ${customerInfo.email}\n*Address:* ${customerInfo.address}, ${customerInfo.apt ? `Apt ${customerInfo.apt}` : ''} - ${customerInfo.city} (${customerInfo.zipCode})${planHeader}\n\n*Items:*\n${fullOrderDetails}\n\n${financialSummary}\n\n*Obs:* ${customerInfo.observations || 'None'}\n\n*Confirmation via:* ${confirmationMethod.toUpperCase()}\n\n${thankYouSubText}`;
      
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);

      if (confirmationMethod === 'whatsapp') {
        const cleanPhone = notificationPhone.replace(/\D/g, '');
        const formattedPhone = cleanPhone.length === 10 ? `1${cleanPhone}` : cleanPhone;
        const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
        
        if (isIOS) {
          window.location.href = whatsappUrl;
        } else {
          const link = document.createElement('a');
          link.href = whatsappUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else if (confirmationMethod === 'sms') {
        const cleanPhone = notificationPhone.replace(/\D/g, '');
        const formattedPhone = cleanPhone.length === 10 ? `1${cleanPhone}` : cleanPhone;
        const cleanSmsMessage = message.replace(/\*/g, '');
        const separator = isIOS ? '&' : '?';
        const smsUrl = `sms:${formattedPhone}${separator}body=${encodeURIComponent(cleanSmsMessage)}`;
        
        if (isIOS) {
          window.location.href = smsUrl;
        } else {
          const link = document.createElement('a');
          link.href = smsUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else {
        toast.success(thankYouSubText, { duration: 6000 });
      }
      
      setCart([]);
      setIsCartOpen(false);
      setShowIntro(true);
      setIntroStep('welcome');
      setConfirmationMethod(null);
      toast.success(thankYouSubText, { duration: 7000 });
    } catch (error) {
      console.error("Error during checkout:", error);
      toast.error('Failed to process order. Please try again.');
    }
  };

  const filteredItems = useMemo(() => {
    const normalize = (str: string) => (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

    if (menuMode === 'weekly') {
      // WEEKLY MENU: strictly separate from monthly!
      // 1. Regular weekly meals explicitly flagged for weekly (isWeekly === true)
      const regularWeeklyMeals = items.filter(item => {
        if (!item.isWeekly) return false;
        if (item.isMonthlyExtra || item.categoryId === 'cat-monthly-extras') return false;
        if (item.id && typeof item.id === 'string' && item.id.startsWith('monthly-extra-')) return false;
        return true;
      });

      // 2. Active extras configured for weekly (menuScope === 'weekly' || menuScope === 'both')
      const activeWeeklyExtras = globalCustomizations.filter(c => isWeeklyCustomization(c));
      const weeklyExtrasList: MenuItem[] = activeWeeklyExtras.map(c => ({
        id: `weekly-extra-${c.id}`,
        name: c.name,
        description: c.description || '',
        price: typeof c.price === 'number' ? c.price : parseFloat(c.price as any) || 0,
        categoryId: 'cat-weekly-extras',
        available: true,
        order: 995,
        image: c.image || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80',
        isWeekly: true
      }));

      return [...regularWeeklyMeals, ...weeklyExtrasList];
    }

    if (menuMode === 'monthly') {
      // MONTHLY MENU: strictly separate from weekly!
      
      // 1. Gather all active extras from "Customização Monthly" tab for activeWeek
      const activeMonthlyCustomizations = globalCustomizations
        .filter(c => isMonthlyCustomization(c))
        .filter(c => !c.applicableWeeks || c.applicableWeeks.length === 0 || c.applicableWeeks.includes(activeWeek));

      const monthlyExtrasList: MenuItem[] = activeMonthlyCustomizations.map(c => ({
        id: `monthly-extra-${c.id}`,
        name: c.name,
        description: c.description || '',
        price: typeof c.price === 'number' ? c.price : parseFloat(c.price as any) || 0,
        categoryId: 'cat-monthly-extras',
        available: true,
        order: 990,
        image: c.image || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80',
        isMonthlyExtra: true,
        weeks: c.applicableWeeks || [1, 2, 3, 4]
      }));

      // Set of names to avoid duplicate dishes from regular menu collection
      const extraNormalizedNames = new Set<string>(
        activeMonthlyCustomizations.map(c => normalize(c.name))
      );

      // 2. Regular plan meals for activeWeek
      const regularMeals = items.filter(item => {
        // Must be scheduled for this activeWeek in its weeks array
        if (!Array.isArray(item.weeks) || !item.weeks.includes(activeWeek)) {
          return false;
        }

        // Dedicated weekly items without explicit monthly scheduling do not appear in monthly
        if (item.isWeekly && (!item.weeks || !item.weeks.includes(activeWeek))) {
          return false;
        }

        // If item is marked as monthly extra, do not include in regular meals
        if (item.isMonthlyExtra || item.categoryId === 'cat-monthly-extras') {
          return false;
        }

        // If item has same name as one of the active monthly extras, exclude regular dish to prevent duplication!
        const itemName = normalize(item.name);
        if (extraNormalizedNames.has(itemName)) {
          return false;
        }
        for (const extraName of extraNormalizedNames) {
          if (extraName.length > 5 && (itemName.includes(extraName) || extraName.includes(itemName))) {
            return false;
          }
        }

        return true;
      });

      // 3. Any additional items in `items` explicitly marked with isMonthlyExtra: true for activeWeek
      const additionalMenuExtras = items.filter(item => {
        if (!item.isMonthlyExtra && item.categoryId !== 'cat-monthly-extras') return false;
        const hasActiveWeek = !item.weeks || item.weeks.length === 0 || item.weeks.includes(activeWeek);
        if (!hasActiveWeek) return false;
        const itemName = normalize(item.name);
        if (extraNormalizedNames.has(itemName)) return false;
        return true;
      });

      return [...regularMeals, ...monthlyExtrasList, ...additionalMenuExtras];
    }

    if (menuMode === 'reset') {
      return items.filter(item => {
        const cat = categories.find(c => c.id === item.categoryId);
        const catName = (cat?.name || '').toLowerCase();
        return catName.includes('reset') || item.categoryId === 'reset';
      });
    }

    return items;
  }, [items, activeWeek, menuMode, categories, globalCustomizations]);

  const groupedItems = useMemo(() => {
    const isExtra = (it: MenuItem) => isMonthlyExtraItem(it, categories, globalCustomizations);

    const groups = categories.reduce((acc, cat) => {
      // In monthly mode, regular categories ONLY contain regular meals (never extras)
      const catItems = filteredItems.filter(item => {
        if (item.categoryId !== cat.id) return false;
        if (menuMode === 'monthly' && isExtra(item)) return false;
        if (menuMode === 'weekly' && (item.categoryId === 'cat-weekly-extras' || (typeof item.id === 'string' && item.id.startsWith('weekly-extra-')))) return false;
        return true;
      });
      // Empty State: Only push if category has products
      if (catItems.length > 0) {
        acc.push({ category: cat.name, items: catItems });
      }
      return acc;
    }, [] as { category: string; items: MenuItem[] }[]);

    // Monthly extras group: gathers all monthly extras together
    if (menuMode === 'monthly') {
      const extraItems = filteredItems.filter(item => isExtra(item));
      if (extraItems.length > 0) {
        groups.push({ category: 'Extras (Sweets and Savory Brazilian Pie)', items: extraItems });
      }
    }

    // Weekly extras group: gathers all weekly extras together
    if (menuMode === 'weekly') {
      const weeklyExtraItems = filteredItems.filter(item => 
        item.categoryId === 'cat-weekly-extras' || 
        (typeof item.id === 'string' && item.id.startsWith('weekly-extra-'))
      );
      if (weeklyExtraItems.length > 0) {
        groups.push({ category: 'Extras (Sweets and Savory Brazilian Pie)', items: weeklyExtraItems });
      }
    }

    // Handle other uncategorized non-extra items
    const otherItems = filteredItems.filter(item => 
      item.categoryId !== 'cat-monthly-extras' && 
      item.categoryId !== 'cat-weekly-extras' &&
      !(typeof item.id === 'string' && item.id.startsWith('weekly-extra-')) &&
      !categories.find(c => c.id === item.categoryId) &&
      (menuMode !== 'monthly' || !isExtra(item))
    );
    if (otherItems.length > 0) {
      groups.push({ category: 'Others', items: otherItems });
    }

    return groups;
  }, [filteredItems, categories, menuMode, globalCustomizations]);

  const handlePlanSelect = (plan: any) => {
    setSelectedPlan(plan);
    setShowIntro(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 relative z-10 min-h-screen">
      {/* Intro Landing Screen */}
      <AnimatePresence initial={false}>
        {showIntro && (
          <motion.div
            key="welcome-screen"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-0 overflow-hidden"
          >
            {/* Background Image for Intro only */}
            <div 
              className="absolute inset-0 z-[-2] bg-cover bg-center bg-no-repeat"
              style={{ backgroundImage: 'url("https://i.ibb.co/ZZ3fqqq/1776116064918.png")' }}
            />
            {/* Glass Overlay for Intro - Conditional Opacity based on step */}
            <div 
              className={`absolute inset-0 z-[-1] backdrop-blur-xl transition-colors duration-700 ${
                introStep === 'welcome' ? 'bg-primary/80' : 'bg-primary/65'
              }`} 
            />
            
            {/* Subtle Texture/Effect Overlay */}
            <div className="absolute inset-0 bg-black/10" />

            {/* Background Texture/Leaves - Optional if assets available, using subtle gradients for now */}
            <div className="absolute top-0 left-0 w-64 h-64 bg-accent/5 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2" />
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-accent/5 rounded-full blur-[120px] translate-x-1/4 translate-y-1/4" />
            
            {/* Step 1: Welcome */}
            {introStep === 'welcome' && (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="relative h-full w-full flex flex-col items-center justify-between py-24 px-6 text-center max-w-lg mx-auto z-10"
              >
                {/* Top Section: Logo */}
                <div className="flex-shrink-0 bg-primary w-36 h-36 rounded-full flex items-center justify-center mx-auto shadow-2xl border border-accent/30 mt-8 overflow-hidden">
                  <img 
                    src="https://i.ibb.co/YH72yg9/patitour-2026-03-27-T080320-271.png" 
                    alt="RAIZZ" 
                    className="h-24 w-24 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Middle Section: Content */}
                <div className="w-full flex flex-col items-center">
                  <p className="text-white text-2xl md:text-3xl font-script tracking-normal normal-case opacity-90 mt-10">
                    From sacred nature to your plate
                  </p>

                  {/* Divider with dot - Refined to match Image 2 */}
                  <div className="flex items-center justify-center gap-3 w-full max-w-[240px] mx-auto mt-4">
                    <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-accent opacity-60" />
                    <div className="w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(219,192,95,0.6)]" />
                    <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-accent opacity-60" />
                  </div>

                  <h2 className="font-cormorant italic text-accent text-2xl md:text-3xl leading-tight tracking-tight px-4 mt-8">
                    Nourish your body,<br />mind, and soul.
                  </h2>
                </div>

                {/* Bottom Section: Button & Footer */}
                <div className="w-full space-y-12 mt-4">
                  <div className="space-y-2">
                    <button
                      onClick={() => setIntroStep('planType')}
                      className="bg-accent text-primary px-8 py-4 rounded-full font-bold text-[11px] uppercase tracking-[0.15em] hover:bg-white transition-all shadow-[0_4px_0_rgba(0,0,0,0.2)] active:translate-y-[2px] active:shadow-none w-full max-w-xs mx-auto block whitespace-nowrap border-b-2 border-black/10"
                    >
                      start your nourishment journey
                    </button>
                    <p className="text-white font-semibold tracking-[0.2em] text-[11.5px] md:text-xs uppercase">
                      100% gluten, dairy & sugar free
                    </p>
                  </div>
                  <p className="text-accent text-[9.5px] uppercase tracking-[0.3em] font-medium pb-4">
                    Made with love by Bruna Chamelette
                  </p>
                </div>
              </motion.div>
            )}

            {/* Step 2: Plan Type Selection */}
            {introStep === 'planType' && (
              <motion.div
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="relative glass bg-[#97b266]/80 backdrop-blur-2xl rounded-[3rem] p-8 md:p-12 max-w-md w-full text-center border border-white/10 shadow-2xl mx-4"
                style={{
                  backdropFilter: 'blur(40px)',
                  WebkitBackdropFilter: 'blur(40px)',
                }}
              >
                <h2 className="font-serif font-normal text-accent text-2xl md:text-3xl mb-3 leading-tight">
                  Choose Your<br />Nourishment Path
                </h2>
                <p className="font-sans text-bg-light/85 text-[13.5px] md:text-lg mb-10 font-normal leading-relaxed">
                  Tune into what your body<br />needs right now
                </p>
                <div className="space-y-4">
                  <button
                    onClick={() => { 
                      setMenuMode('weekly'); 
                      setSelectedPlan(null);
                      setShowIntro(false); 
                    }}
                    className="w-full bg-white/12 border-2 border-accent/60 p-6 md:p-8 rounded-[2rem] text-left transition-all group flex items-center gap-4 md:gap-6"
                  >
                    <div className="bg-accent/10 p-4 rounded-full flex-shrink-0">
                      <Leaf className="text-accent w-6 h-6" strokeWidth={1.2} />
                    </div>
                    <div>
                      <p className="font-serif text-accent text-xl md:text-2xl tracking-[0.05em] mb-1.5">This Week’s Menu</p>
                      <p className="font-sans font-light text-white/85 text-[14px] md:text-lg tracking-[0.05em]">(Flexible, no commitment)</p>
                    </div>
                  </button>

                  <button
                    onClick={() => { setIntroStep('monthlyPlanSelection'); }}
                    className="w-full bg-white/12 border-2 border-accent/60 p-6 md:p-8 rounded-[2rem] text-left transition-all group relative flex items-center gap-4 md:gap-6"
                  >
                    <div className="absolute -top-4 right-8 bg-accent text-primary text-[10px] md:text-[11.5px] font-bold px-4 py-1.5 rounded-full tracking-[0.15em] uppercase shadow-xl">
                      Recommended
                    </div>
                    <div className="bg-accent/10 p-4 rounded-full flex-shrink-0">
                      <Sparkles className="text-accent w-6 h-6" strokeWidth={1.2} />
                    </div>
                    <div>
                      <p className="font-serif text-accent text-xl md:text-2xl tracking-[0.05em] mb-1.5">Monthly Plan</p>
                      <p className="font-sans font-light text-white/85 text-[14px] md:text-lg tracking-[0.05em]">(Weekly meals with exclusive savings)</p>
                    </div>
                  </button>

                  <button
                    onClick={() => { 
                      setMenuMode('reset'); 
                      setSelectedPlan(null);
                      setShowIntro(false); 
                    }}
                    className="w-full bg-white/12 border-2 border-accent/60 p-6 md:p-8 rounded-[2rem] text-left transition-all group flex items-center gap-4 md:gap-6"
                  >
                    <div className="bg-accent/10 p-4 rounded-full flex-shrink-0">
                      <Sprout className="text-accent w-6 h-6" strokeWidth={1.2} />
                    </div>
                    <div>
                      <p className="font-serif text-accent text-xl md:text-2xl tracking-[0.05em] mb-1.5">Gut Reset</p>
                      <p className="font-sans font-light text-white/85 text-[14px] md:text-lg tracking-[0.05em]">(7-day guided Gut Reset with complete daily meals)</p>
                    </div>
                  </button>
                </div>
                <button
                  onClick={() => setIntroStep('welcome')}
                  className="mt-8 text-white/20 hover:text-white text-[10px] uppercase tracking-widest transition-colors"
                >
                  Back
                </button>
              </motion.div>
            )}

            {/* Step 3: Monthly Plan Selection */}
            {introStep === 'monthlyPlanSelection' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="relative glass bg-[#97b266]/80 backdrop-blur-2xl rounded-[3rem] p-8 md:p-12 max-w-md w-full text-center border border-white/10 shadow-2xl mx-4"
                style={{
                  backdropFilter: 'blur(40px)',
                  WebkitBackdropFilter: 'blur(40px)',
                }}
              >
                <div className="mb-8">
                  <h2 className="font-serif font-normal text-accent text-2xl md:text-3xl mb-3 leading-tight">Choose Your<br />Monthly Plan:</h2>
                  <p className="font-sans text-bg-light/80 text-[12px] md:text-base mb-10 font-normal">Consistent meals, better value<br />and less to think about it</p>
                </div>

                <div className="space-y-3">
                  {planConfigs.map((plan) => (
                    <button
                      key={plan.id}
                      onClick={() => {
                        setSelectedPlan(plan);
                        setMenuMode('monthly');
                        setShowIntro(false);
                        setActiveWeek(1);
                      }}
                      className="w-full bg-white/12 border-2 border-accent/60 p-5 rounded-2xl text-left transition-all group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <p className="font-serif font-bold text-accent text-xl md:text-2xl tracking-[0.05em] mb-1 capitalize">{plan.name}</p>
                        <div className="text-right">
                          <p className="text-accent font-bold text-base md:text-lg">$ {parseFloat(plan.price).toFixed(2)}</p>
                          {plan.savings && (
                            <p className="font-sans font-light text-accent/65 text-[11px] md:text-[13px] tracking-[0.05em] mt-0.5">(Save ${plan.savings.toString().replace(/ECONOMIA|ECONOMIZE/gi, '').trim()}/mo)</p>
                          )}
                        </div>
                      </div>
                      <p className="font-sans font-light text-white/75 text-[12px] md:text-[14px] tracking-[0.05em] mb-1.5 line-clamp-1 lowercase capitalize">{plan.description}</p>
                      <p className="font-sans font-light text-white/45 text-[11px] md:text-xs tracking-[0.05em]">{plan.mealsPerWeek} meals per week</p>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setIntroStep('planType')}
                  className="mt-8 text-white/20 hover:text-white text-[10px] tracking-widest transition-colors"
                >
                  Back
                </button>
              </motion.div>
            )}

            {/* Step 4: Gut Reset Plans */}
            {introStep === 'gutResetPlans' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="relative glass bg-[#97b266]/80 backdrop-blur-2xl rounded-[3rem] p-8 md:p-12 max-w-md w-full text-center border border-white/10 shadow-2xl mx-4"
                style={{
                  backdropFilter: 'blur(40px)',
                  WebkitBackdropFilter: 'blur(40px)',
                }}
              >
                <div className="mb-8">
                  <h2 className="font-serif font-normal text-accent text-2xl md:text-3xl mb-3 leading-tight">Choose Your Reset Plan:</h2>
                  <p className="font-sans text-bg-light/80 text-[11px] md:text-sm mb-10 font-normal">Consistent meals, better value and less to think about it</p>
                </div>

                <div className="space-y-3">
                  {['vegetarian', 'animal'].map((type) => {
                    const config = resetConfigs[type] || { price: 0, text: '' };
                    return (
                      <button
                        key={type}
                        onClick={() => {
                          const resetItem = {
                            item: {
                              id: `reset-${type}`,
                              name: config.name || `${type === 'animal' ? 'Animal Protein Option - Gut Reset' : 'Vegetarian Option - Gut Reset'}`,
                              price: parseFloat(config.price) || 0,
                              image: 'https://picsum.photos/seed/reset/800/600',
                              description: config.text,
                              available: true
                            },
                            quantity: 1,
                            selectedExclusions: [],
                            selectedCustomizations: []
                          };
                          
                          setCart(prev => {
                            const existing = prev.find(i => i.item.id === resetItem.item.id);
                            if (existing) {
                              return prev.map(i => i.item.id === resetItem.item.id ? { ...i, quantity: i.quantity + 1 } : i);
                            }
                            return [...prev, resetItem];
                          });
                          setMenuMode('reset');
                          setShowIntro(false);
                        }}
                        className="w-full bg-white/12 border-2 border-accent/60 p-5 rounded-2xl text-left transition-all group"
                      >
                        <div className="flex justify-between items-start mb-1">
                          <p className="font-serif text-accent text-sm tracking-[0.05em] mb-1 capitalize">{type === 'animal' ? 'Animal Protein' : 'Vegetarian Option'}</p>
                          <p className="text-accent font-bold text-sm">$ {parseFloat(config.price).toFixed(2)}</p>
                        </div>
                        <p className="font-sans font-light text-white/70 text-[9px] tracking-[0.05em] mb-1 line-clamp-1 lowercase capitalize">{config.text}</p>
                        <p className="font-sans font-light text-white/40 text-[8px] tracking-[0.05em]">Complete 7-day reset program</p>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setIntroStep('planType')}
                  className="mt-8 text-white/20 hover:text-white text-[10px] tracking-widest transition-colors"
                >
                  Back
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!showIntro && (
          <motion.div
            key="main-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* Header - Redesigned for Lightness */}
      <header className="mb-16 flex flex-col items-center text-center relative">
        {/* Back Button to Intro */}
        <button 
          onClick={() => setShowIntro(true)}
          className="absolute left-0 top-0 h-[44px] px-5 rounded-full border border-white/10 bg-[#121E15]/80 text-accent hover:text-white transition-all flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] shadow-lg hover:scale-[1.02] active:scale-95 cursor-pointer z-20"
          style={{
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          <ArrowLeft size={14} className="text-accent hover:text-white transition-colors" />
          <span>BACK</span>
        </button>

        {/* Logo Section - Circle with Brand Green */}
        <div className="bg-primary w-32 h-32 md:w-44 md:h-44 rounded-full flex items-center justify-center mb-8 relative z-10">
          <motion.img 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            src="https://i.ibb.co/YH72yg9/patitour-2026-03-27-T080320-271.png" 
            alt="RAIZZ" 
            className="h-24 md:h-32 object-contain"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Text Content Section - Clean and Light */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-6 w-full max-w-sm md:max-w-xl"
        >
          <div className="space-y-3">
            <p className="text-bg-light font-bold tracking-[0.22em] text-[11px] md:text-[13px] uppercase leading-relaxed opacity-90 px-4">
              ORGANIC | HOMEMADE<br />
              100% GLUTEN, SUGAR AND DAIRY FREE<br />
              TORRANCE - CALIFORNIA
            </p>
            
            <p className="serif-italic text-white text-sm md:text-base opacity-95">
              Meals have been infused with the energy of Reiki
            </p>

            {selectedPlan && (
              <div 
                className="bg-primary/80 backdrop-blur-md border border-white/20 rounded-2xl p-4 mt-4 shadow-xl"
                style={{
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                }}
              >
                <p className="font-sans text-accent font-bold text-[10px] uppercase tracking-widest">{selectedPlan.name || `${selectedPlan.mealsPerWeek} meals/week`}</p>
              </div>
            )}
          </div>

          {/* Title and Subtitle for Monthly Plan */}
          {menuMode === 'monthly' && (
            <div className="relative mx-4 max-w-md md:max-w-xl mx-auto pb-4">
              <div 
                className="bg-primary/25 backdrop-blur-xl border border-accent/20 rounded-[2.5rem] p-8 md:p-12 space-y-4 shadow-xl text-center"
                style={{
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                }}
              >
                <h1 className="font-serif text-accent text-2xl md:text-4xl tracking-tight">
                  Choose Your Meals For The Next Month
                </h1>
                <p className="font-sans text-bg-light/80 text-xs md:text-sm leading-relaxed max-w-md mx-auto">
                  Plan your meals ahead, stay consistent, and save.<br />
                  Pickups are available every Sunday.<br />
                  Delivery is available within the South Bay area for an additional fee.
                </p>
              </div>
            </div>
          )}

          {/* Title and Subtitle for Reset Plan */}
          {menuMode === 'reset' && (
            <div className="relative mx-4 max-w-md md:max-w-xl mx-auto pb-4">
              <div 
                className="bg-primary/25 backdrop-blur-xl border border-accent/20 rounded-[2.5rem] p-8 md:p-12 space-y-4 shadow-xl text-center"
                style={{
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                }}
              >
                <h1 className="font-serif text-accent text-2xl md:text-4xl tracking-tight leading-tight">
                  Reconnect With Your <br /> Body In 7-Days
                </h1>
                <p className="font-sans text-bg-light/80 text-xs md:text-sm leading-relaxed max-w-md mx-auto">
                  If you’ve been feeling bloated, tired or out of balance, this 7-day reset is a gentle pause to slow down, nourish, heal and support your gut, helping you reconnect, restore, and feel like yourself again.
                </p>
                <p className="text-accent font-sans text-sm md:text-base opacity-95 italic pt-2">
                  Let your body rest, restore and realign
                </p>
              </div>
            </div>
          )}

          {/* Info Box - Minimum Items */}
          {menuMode === 'weekly' && (
            <div className="relative mx-4 max-w-md md:max-w-xl mx-auto pb-4">
              <div 
                className="bg-primary/25 backdrop-blur-xl border border-accent/20 rounded-[2.5rem] p-8 md:p-12 space-y-4 shadow-xl text-center"
                style={{
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                }}
              >
                <h1 className="font-serif text-accent text-3xl md:text-5xl tracking-tight mb-2">
                  Menu Of This Week
                </h1>
                <p className="font-sans text-white/90 text-sm md:text-base tracking-[0.1em] font-medium uppercase">
                  Order By Friday
                </p>
                <p className="font-sans text-bg-light/80 text-xs md:text-sm leading-relaxed max-w-sm mx-auto">
                  Pickups are available every Sunday.<br />
                  Delivery is available within the South Bay area for an additional fee, and the time will be arranged after your order is confirmed.
                </p>
              </div>
              <div 
                className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-primary/80 backdrop-blur-md border border-white/10 px-6 py-2 rounded-xl text-white/80 text-[11px] md:text-xs font-sans tracking-[0.15em] font-medium uppercase z-20 shadow-xl whitespace-nowrap"
                style={{
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                }}
              >
                Minimum 4 items
              </div>
            </div>
          )}

          {/* Info Box - Monthly Plan Status removed as requested */}
        </motion.div>
      </header>

      {/* Main Glassmorphism Panel */}
      <div 
        className="glass bg-primary/30 backdrop-blur-3xl rounded-[2rem] md:rounded-[3rem] p-4 md:p-12 shadow-2xl border border-white/10 mb-12"
        style={{
          backdropFilter: 'blur(60px)',
          WebkitBackdropFilter: 'blur(60px)',
        }}
      >
        {menuMode === 'reset' ? (
          <div className="space-y-16">
            {Object.entries(resetConfigs)
              .sort(([a], [b]) => (a === 'vegetarian' ? -1 : 1))
              .map(([id, config]: [string, any]) => (
              <div key={id} className="space-y-10">
                <div className="text-center space-y-4">
                  <h2 className="font-serif text-accent text-xl md:text-3xl tracking-tight capitalize">
                    {config.name || `${id === 'animal' ? 'Animal Protein Option - Gut Reset' : 'Vegetarian Option - Gut Reset'}`}
                  </h2>
                  <div className="h-[1px] bg-accent/20 w-32 mx-auto" />
                </div>

                <div className="bg-primary/40 backdrop-blur-md rounded-[2.5rem] p-8 md:p-12 border border-white/10 shadow-2xl space-y-10 overflow-hidden">
                  {config.image && (
                    <div className="w-full h-48 md:h-64 rounded-2xl overflow-hidden mb-8">
                      <img src={config.image} className="w-full h-full object-cover" alt={config.name} referrerPolicy="no-referrer" />
                    </div>
                  )}
                  
                  <div className="space-y-6">
                    <h3 className="text-accent font-bold text-lg md:text-xl uppercase tracking-[0.2em]">
                      Whats included?
                    </h3>
                    <div className="prose prose-invert max-w-none">
                      <ul className="space-y-2 list-none p-0">
                        {(() => {
                          const lines = (config.text || '').split('\n').filter((l: string) => l.trim());
                          return lines.map((line: string, i: number) => {
                            const isLast = i === lines.length - 1;
                            return (
                              <li key={i} className={`flex items-start gap-4 text-bg-light/80 leading-relaxed text-sm md:text-lg font-light ${isLast ? 'justify-center text-center mt-6' : ''}`}>
                                {!isLast && (
                                  <div className="mt-2.5 flex-shrink-0">
                                    <div className="w-2 h-2 rounded-full bg-accent" />
                                  </div>
                                )}
                                <span className={isLast ? 'flex-1 italic font-medium text-accent' : 'flex-1'}>{line}</span>
                              </li>
                            );
                          });
                        })()}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-10 border-t border-white/10 flex flex-col items-center gap-8">
                    <button
                      onClick={() => {
                        const resetItem = {
                          item: {
                            id: `reset-${id}`,
                            name: config.name || `${id === 'animal' ? 'Animal Protein Option - Gut Reset' : 'Vegetarian Option - Gut Reset'}`,
                            price: parseFloat(config.price) || 0,
                            image: config.image || 'https://picsum.photos/seed/reset/800/600',
                            description: config.text || '',
                            categoryId: 'reset',
                            order: 0,
                            available: true
                          },
                          quantity: 1,
                          selectedExclusions: [],
                          selectedCustomizations: []
                        };
                        setCart([resetItem]);
                        setCheckoutStep('review');
                        setIsCartOpen(true);
                      }}
                      className="w-full max-w-md py-4 px-8 md:px-12 bg-accent text-primary font-bold rounded-full shadow-2xl shadow-accent/20 hover:bg-white transition-all uppercase tracking-normal text-[10px] sm:text-xs md:text-sm active:scale-95 flex flex-col items-center justify-center gap-1"
                    >
                      <span className="px-2 text-center leading-tight">Start my 7 days Reset Journey</span>
                      <span className="text-sm md:text-base font-extrabold">$ {(parseFloat(config.price) || 0).toFixed(2)}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Menu Sections - Rendering Loop */
          <div className="space-y-12 md:space-y-16">
            {menuMode === 'monthly' && (
              <div className="flex flex-col items-center gap-6 mb-12">
                <div className="flex items-center gap-4">
                  {[1, 2, 3, 4].map((w) => {
                    const regularMealsInWeek = cart
                      .filter(i => (i.addedForWeek || 1) === w && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
                      .reduce((acc, curr) => acc + curr.quantity, 0);
                    const extrasInWeek = cart
                      .filter(i => (i.addedForWeek || 1) === w && isMonthlyExtraItem(i.item, categories, globalCustomizations))
                      .reduce((acc, curr) => acc + curr.quantity, 0);
                    const isComplete = selectedPlan && regularMealsInWeek === selectedPlan.mealsPerWeek;
                    const isActive = activeWeek === w;
                    
                    return (
                      <button 
                        key={w} 
                        type="button"
                        onClick={() => {
                          if (selectedPlan && w > activeWeek) {
                            for (let prevW = 1; prevW < w; prevW++) {
                              const regularCount = cart
                                .filter(i => (i.addedForWeek || 1) === prevW && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
                                .reduce((acc, curr) => acc + curr.quantity, 0);
                              if (regularCount < selectedPlan.mealsPerWeek) {
                                const diff = selectedPlan.mealsPerWeek - regularCount;
                                toast.error(`Please select ${diff} more meal${diff > 1 ? 's' : ''} for Week ${prevW} before proceeding to Week ${w}. Extras do not count towards the plan's ${selectedPlan.mealsPerWeek} meals.`);
                                return;
                              }
                            }
                          }
                          setActiveWeek(w);
                        }}
                        className="flex flex-col items-center gap-2 cursor-pointer transition-all hover:opacity-90"
                      >
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all ${
                          isActive 
                            ? 'bg-accent border-accent text-primary shadow-lg shadow-accent/20 scale-110 font-bold' 
                            : isComplete
                              ? 'bg-accent/20 border-accent/40 text-accent font-semibold'
                              : 'bg-white/5 border-white/10 text-bg-light/40'
                        }`}>
                          {isComplete ? <Check size={16} strokeWidth={3} /> : <span className="text-xs">{w}</span>}
                        </div>
                        <span className={`text-[9px] uppercase tracking-widest font-bold ${isActive ? 'text-accent' : 'text-bg-light/40'}`}>
                          Week {w}
                        </span>
                        <span className="text-[8px] font-mono tracking-tighter text-white/50 -mt-1">
                          {regularMealsInWeek}/{selectedPlan?.mealsPerWeek || 6}
                          {extrasInWeek > 0 && <span className="text-accent ml-0.5">+{extrasInWeek}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedPlan && (
                  <div className="text-center space-y-1">
                    <p className="text-accent text-[11px] uppercase tracking-widest font-bold">
                      Step {activeWeek} of 4: Select {selectedPlan.mealsPerWeek} meals for Week {activeWeek}
                    </p>
                    {cart.filter(i => (i.addedForWeek || 1) === activeWeek && isMonthlyExtraItem(i.item, categories, globalCustomizations)).length > 0 && (
                      <p className="text-accent/80 text-[10px] uppercase tracking-wider font-semibold">
                        ✨ {cart.filter(i => (i.addedForWeek || 1) === activeWeek && isMonthlyExtraItem(i.item, categories, globalCustomizations)).reduce((s, c) => s + c.quantity, 0)} Extra(s) added for Week {activeWeek}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {groupedItems.map((group) => (
              <section key={group.category} className="space-y-6 md:space-y-8">
                <div className="relative pb-3 md:pb-4">
                  <h2 className="font-cormorant italic font-bold text-accent text-2xl md:text-4xl tracking-tight">{group.category}</h2>
                  <div className="absolute bottom-0 left-0 w-full h-[1px] bg-accent/20" />
                </div>
                
                <div className="grid grid-cols-1 gap-4 md:gap-6">
                  {group.items.map((item, index) => (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-primary/40 backdrop-blur-md rounded-[1.5rem] md:rounded-[2rem] p-3 md:p-4 flex items-center gap-4 md:gap-6 border border-white/10 hover:border-white/30 transition-all group relative overflow-hidden shadow-xl"
                    >
                      {/* Image Section */}
                      <div className="w-20 h-20 md:w-36 md:h-36 rounded-xl md:rounded-2xl overflow-hidden flex-shrink-0 border border-white/10 shadow-lg">
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                          referrerPolicy="no-referrer" 
                        />
                      </div>

                      {/* Content Section */}
                      <div className="flex-1 min-w-0 py-1 md:py-2">
                        <h3 className="font-sans font-medium text-bg-light text-[18px] md:text-xl mb-1 group-hover:text-accent transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-bg-light/60 text-[10px] md:text-xs uppercase tracking-widest mb-1 line-clamp-2 leading-relaxed font-light">
                          {item.description}
                        </p>
                        {item.description && item.description.length > 60 ? (
                          <button 
                            onClick={() => setSelectedDetailItem(item)}
                            className="text-[9px] md:text-[11px] font-bold text-accent hover:underline mb-2 md:mb-4 uppercase tracking-widest cursor-pointer inline-block text-left"
                          >
                            view details
                          </button>
                        ) : (
                          <div className="h-2" />
                        )}
                        
                        <div className="flex items-center justify-between">
                          {menuMode !== 'monthly' ? (
                            <p className="text-accent font-bold text-lg md:text-2xl">
                              $ {item.price.toFixed(2)}
                            </p>
                          ) : isMonthlyExtraItem(item, categories, globalCustomizations) ? (
                            <div className="flex flex-col">
                              <span className="text-[8px] md:text-[9px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-accent/20 text-accent border border-accent/30 w-fit">
                                Extra
                              </span>
                              <p className="text-accent font-bold text-base md:text-xl mt-0.5">
                                +${item.price.toFixed(2)}
                              </p>
                            </div>
                          ) : (
                            <div />
                          )}
                          
                          <div className="flex items-center gap-2">
                            {(() => {
                              const itemQtyInCart = cart
                                .filter(i => i.item.id === item.id && (menuMode !== 'monthly' || (i.addedForWeek || 1) === activeWeek))
                                .reduce((acc, curr) => acc + curr.quantity, 0);
                              
                              if (itemQtyInCart > 0) {
                                return (
                                  <div 
                                    className="flex items-center bg-primary/75 border border-accent/40 rounded-full h-[36px] md:h-[48px] px-1 md:px-2 shadow-lg gap-2 md:gap-3 transition-all"
                                    style={{
                                      backdropFilter: 'blur(8px)',
                                      WebkitBackdropFilter: 'blur(8px)',
                                    }}
                                  >
                                    <button
                                      onClick={() => handleDecreaseItemQty(item)}
                                      className="w-7 h-7 md:w-9 md:h-9 bg-transparent text-accent hover:text-white hover:bg-white/10 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95"
                                    >
                                      <Minus size={14} className="md:size-5" />
                                    </button>
                                    <span className="font-sans font-bold text-xs md:text-sm text-accent select-none min-w-[12px] md:min-w-[16px] text-center">
                                      {itemQtyInCart}
                                    </span>
                                    <button
                                      onClick={() => addToCart(item)}
                                      className="w-7 h-7 md:w-9 md:h-9 bg-transparent text-accent hover:text-white hover:bg-white/10 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95"
                                    >
                                      <Plus size={14} className="md:size-5" strokeWidth={2.5} />
                                    </button>
                                  </div>
                                );
                              } else {
                                return (
                                  <button 
                                    onClick={() => addToCart(item)}
                                    className="w-8 h-8 md:w-12 md:h-12 bg-transparent border border-accent/40 text-accent rounded-full flex items-center justify-center transition-all hover:bg-accent hover:text-primary active:scale-90 shadow-lg cursor-pointer"
                                  >
                                    <Plus size={16} className="md:hidden" />
                                    <Plus size={20} className="hidden md:block" />
                                  </button>
                                );
                              }
                            })()}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Fixed Bottom Order Bar */}
      <AnimatePresence>
        {cart.length > 0 && !isCartOpen && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-4 right-4 z-50 flex justify-center items-center gap-3 w-full max-w-lg mx-auto px-4"
          >
            <button
              onClick={() => {
                if (menuMode === 'monthly' && selectedPlan) {
                  const regularMealsInActiveWeek = cart
                    .filter(i => (i.addedForWeek || 1) === activeWeek && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
                    .reduce((acc, curr) => acc + curr.quantity, 0);
                  const requiredMeals = selectedPlan.mealsPerWeek;

                  if (regularMealsInActiveWeek < requiredMeals) {
                    const diff = requiredMeals - regularMealsInActiveWeek;
                    toast.error(`Please select ${diff} more meal${diff > 1 ? 's' : ''} for Week ${activeWeek}. Extras do not count towards the plan's ${requiredMeals} meals.`);
                    return;
                  }
                  if (regularMealsInActiveWeek > requiredMeals) {
                    toast.error(`You have selected ${regularMealsInActiveWeek} meals for Week ${activeWeek}. Your plan limit is ${requiredMeals} meals.`);
                    return;
                  }

                  if (activeWeek < 4) {
                    setActiveWeek(activeWeek + 1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    toast.success(`Week ${activeWeek} confirmed! Please select meals for Week ${activeWeek + 1}. ✨`);
                    return;
                  }

                  setCheckoutStep('review');
                  setIsCartOpen(true);
                  return;
                }
                setCheckoutStep('review');
                setIsCartOpen(true);
              }}
              className="bg-accent text-primary px-8 py-4 rounded-full shadow-2xl flex items-center justify-between flex-1 font-bold transition-all hover:scale-[1.02] active:scale-95 text-center justify-center gap-2"
            >
              {(() => {
                if (menuMode === 'monthly' && selectedPlan) {
                  const regularMealsInActiveWeek = cart
                    .filter(i => (i.addedForWeek || 1) === activeWeek && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
                    .reduce((acc, curr) => acc + curr.quantity, 0);
                  const extrasInActiveWeek = cart
                    .filter(i => (i.addedForWeek || 1) === activeWeek && isMonthlyExtraItem(i.item, categories, globalCustomizations))
                    .reduce((acc, curr) => acc + curr.quantity, 0);
                  const requiredMeals = selectedPlan.mealsPerWeek;
                  const isWeekComplete = regularMealsInActiveWeek === requiredMeals;
                  
                  if (isWeekComplete && activeWeek < 4) {
                    return (
                      <>
                        <span className="uppercase tracking-[0.2em] text-xs">
                          Next: Week {activeWeek + 1}
                          {extrasInActiveWeek > 0 ? ` (+${extrasInActiveWeek} extra${extrasInActiveWeek > 1 ? 's' : ''})` : ''}
                        </span>
                        <ArrowRight size={18} />
                      </>
                    );
                  }
                  
                  if (activeWeek === 4 && isWeekComplete) {
                    return (
                      <>
                        <span className="uppercase tracking-[0.2em] text-xs">
                          Review & Complete Order
                          {extrasInActiveWeek > 0 ? ` (+${extrasInActiveWeek} extra${extrasInActiveWeek > 1 ? 's' : ''})` : ''}
                        </span>
                        <ArrowRight size={18} />
                      </>
                    );
                  }

                  return (
                    <>
                      <span className="uppercase tracking-[0.2em] text-xs">
                        Week {activeWeek}: {regularMealsInActiveWeek}/{requiredMeals} meals
                        {extrasInActiveWeek > 0 && (
                          <span className="text-primary/75 ml-1 font-medium">(+{extrasInActiveWeek} extra{extrasInActiveWeek > 1 ? 's' : ''})</span>
                        )}
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className="uppercase tracking-[0.2em] text-xs">View Order</span>
                    <span className="text-sm md:text-base">$ {total.toFixed(2)}</span>
                  </>
                );
              })()}
            </button>

            {/* Option A: Floating / Secondary Cart Button to view current selections at any time */}
            {menuMode === 'monthly' && (
              <button
                onClick={() => {
                  setCheckoutStep('review');
                  setIsCartOpen(true);
                }}
                className="bg-[#121E15]/90 border border-accent/30 text-accent h-[52px] w-[52px] md:h-[56px] md:w-[56px] rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-[1.05] hover:bg-primary active:scale-95 cursor-pointer relative shrink-0 animate-in fade-in zoom-in duration-200"
                title="View current selections"
              >
                <ShoppingCart size={20} />
                <span className="absolute -top-1 -right-1 bg-accent text-primary text-[10px] rounded-full h-5 w-5 flex items-center justify-center font-bold border border-primary">
                  {cart.reduce((acc, curr) => acc + curr.quantity, 0)}
                </span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customization Modal */}
      <AnimatePresence>
        {customizingItem && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCustomizingItem(null)}
              className="absolute inset-0 bg-primary/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative glass bg-primary/40 backdrop-blur-3xl border border-white/10 p-8 md:p-12 rounded-[3rem] w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <div className="absolute top-6 right-6">
                <button onClick={() => setCustomizingItem(null)} className="text-white/20 hover:text-white transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="flex items-center gap-6 mb-8">
                <img src={customizingItem.image} className="w-24 h-24 rounded-2xl object-cover shadow-xl border border-white/10" referrerPolicy="no-referrer" />
                <div>
                  <h2 className="serif-italic text-accent text-3xl mb-1">{customizingItem.name}</h2>
                  {menuMode !== 'monthly' && (
                    <p className="text-bg-light/60 text-xs uppercase tracking-widest font-bold">$ {customizingItem.price.toFixed(2)}</p>
                  )}
                </div>
              </div>

              <div className="space-y-8 max-h-[50vh] overflow-y-auto pr-4 no-scrollbar">
                {/* Exclusions Section */}
                {customizingItem.exclusions && (
                  <div className="space-y-4">
                    <h3 className="text-bg-light font-bold text-[10px] uppercase tracking-[0.3em] opacity-40">Remove Ingredients</h3>
                    <div className="flex flex-wrap gap-2">
                      {customizingItem.exclusions.split(',').map(ex => {
                        const name = ex.trim();
                        const isSelected = selectedExclusions.includes(name);
                        return (
                          <button
                            key={name}
                            onClick={() => {
                              setSelectedExclusions(prev => 
                                isSelected ? prev.filter(i => i !== name) : [...prev, name]
                              );
                            }}
                            className={`px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border ${
                              isSelected 
                                ? 'bg-red-500/20 border-red-500/40 text-red-400' 
                                : 'bg-white/5 border-white/10 text-bg-light/40 hover:border-white/30'
                            }`}
                          >
                            No {name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Customizations (Sides/Swaps) Section */}
                {customizingItem.customizationIds && customizingItem.customizationIds.length > 0 && (() => {
                  const items = globalCustomizations.filter(c => 
                    customizingItem.customizationIds?.includes(c.id) &&
                    c.type !== 'monthly_extra'
                  );
                  const sides = items.filter(c => c.type?.toLowerCase().includes('side'));
                  const swaps = items.filter(c => c.type?.toLowerCase().includes('swap'));
                  const others = items.filter(c => !c.type?.toLowerCase().includes('side') && !c.type?.toLowerCase().includes('swap'));
                  
                  if (items.length === 0) return null;

                  return (
                    <div className="space-y-6">
                      {sides.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-bg-light font-bold text-[10px] uppercase tracking-[0.3em] opacity-40">Add Sides</h3>
                          <div className="space-y-2">
                            {sides.map(cust => {
                              const isSelected = selectedCustomizations.some(c => c.id === cust.id);
                              return (
                                <button
                                  key={cust.id}
                                  onClick={() => {
                                    setSelectedCustomizations(prev => 
                                      isSelected ? prev.filter(c => c.id !== cust.id) : [...prev, cust]
                                    );
                                  }}
                                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all border ${
                                    isSelected 
                                      ? 'bg-accent/20 border-accent/40 text-accent' 
                                      : 'bg-white/5 border-white/10 text-bg-light/60 hover:border-white/30'
                                  }`}
                                >
                                  <div className="flex flex-col items-start">
                                    <span className="text-xs font-bold uppercase tracking-widest">{cust.name}</span>
                                    <span className="text-[10px] opacity-60 uppercase tracking-widest text-[#97b266]">{cust.type}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {cust.price > 0 && (
                                      <span className="text-xs font-bold text-accent">+ ${cust.price.toFixed(2)}</span>
                                    )}
                                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected ? 'bg-accent border-accent text-primary' : 'border-white/20'
                                    }`}>
                                      {isSelected && <Check size={12} strokeWidth={4} />}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {swaps.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-bg-light font-bold text-[10px] uppercase tracking-[0.3em] opacity-40">Choose Swaps</h3>
                          <div className="space-y-2">
                            {swaps.map(cust => {
                              const isSelected = selectedCustomizations.some(c => c.id === cust.id);
                              return (
                                <button
                                  key={cust.id}
                                  onClick={() => {
                                    setSelectedCustomizations(prev => 
                                      isSelected ? prev.filter(c => c.id !== cust.id) : [...prev, cust]
                                    );
                                  }}
                                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all border ${
                                    isSelected 
                                      ? 'bg-accent/20 border-accent/40 text-accent' 
                                      : 'bg-white/5 border-white/10 text-bg-light/60 hover:border-white/30'
                                  }`}
                                >
                                  <div className="flex flex-col items-start">
                                    <span className="text-xs font-bold uppercase tracking-widest">{cust.name}</span>
                                    <span className="text-[10px] opacity-60 uppercase tracking-widest text-[#97b266]">{cust.type}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {cust.price > 0 && (
                                      <span className="text-xs font-bold text-accent">+ ${cust.price.toFixed(2)}</span>
                                    )}
                                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected ? 'bg-accent border-accent text-primary' : 'border-white/20'
                                    }`}>
                                      {isSelected && <Check size={12} strokeWidth={4} />}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {others.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-bg-light font-bold text-[10px] uppercase tracking-[0.3em] opacity-40">Add Options</h3>
                          <div className="space-y-2">
                            {others.map(cust => {
                              const isSelected = selectedCustomizations.some(c => c.id === cust.id);
                              return (
                                <button
                                  key={cust.id}
                                  onClick={() => {
                                    setSelectedCustomizations(prev => 
                                      isSelected ? prev.filter(c => c.id !== cust.id) : [...prev, cust]
                                    );
                                  }}
                                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all border ${
                                    isSelected 
                                      ? 'bg-accent/20 border-accent/40 text-accent' 
                                      : 'bg-white/5 border-white/10 text-bg-light/60 hover:border-white/30'
                                  }`}
                                >
                                  <div className="flex flex-col items-start">
                                    <span className="text-xs font-bold uppercase tracking-widest">{cust.name}</span>
                                    <span className="text-[10px] opacity-60 uppercase tracking-widest text-[#97b266]">{cust.type}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {cust.price > 0 && (
                                      <span className="text-xs font-bold text-accent">+ ${cust.price.toFixed(2)}</span>
                                    )}
                                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected ? 'bg-accent border-accent text-primary' : 'border-white/20'
                                    }`}>
                                      {isSelected && <Check size={12} strokeWidth={4} />}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="mt-10 pt-8 border-t border-white/10">
                {menuMode === 'monthly' ? (
                  selectedCustomizations.reduce((s, c) => s + (c.price || 0), 0) > 0 ? (
                    <div className="flex justify-between items-center mb-6">
                      <span className="text-bg-light/40 text-[10px] font-bold uppercase tracking-widest">Swaps for this item</span>
                      <span className="text-accent text-2xl font-bold">
                        +$ {selectedCustomizations.reduce((s, c) => s + (c.price || 0), 0).toFixed(2)}
                      </span>
                    </div>
                  ) : null
                ) : (
                  <div className="flex justify-between items-center mb-6">
                    <span className="text-bg-light/40 text-[10px] font-bold uppercase tracking-widest">Total for this item</span>
                    <span className="text-accent text-2xl font-bold">
                      $ {(customizingItem.price + selectedCustomizations.reduce((s, c) => s + c.price, 0)).toFixed(2)}
                    </span>
                  </div>
                )}
                <button
                  onClick={() => confirmAddToCart(customizingItem, selectedExclusions, selectedCustomizations)}
                  className="w-full py-5 bg-accent text-primary font-bold rounded-2xl shadow-xl shadow-accent/10 hover:bg-white transition-all uppercase tracking-[0.2em] text-xs"
                >
                  Add to Basket
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Details Modal */}
      <AnimatePresence>
        {selectedDetailItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDetailItem(null)}
              className="absolute inset-0 bg-primary/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.95, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 20, opacity: 0 }}
              className="relative w-full max-w-sm border border-white/10 rounded-[2.5rem] p-0 shadow-2xl z-[101] overflow-hidden no-scrollbar max-h-[85vh] flex flex-col animate-[fadeIn_0.5s_ease-out]"
              style={{
                background: 'linear-gradient(135deg, #10310b 0%, #061505 100%)',
              }}
            >
              {/* Product Cover Image with absolute positioning inside a relative container */}
              <div className="relative w-full h-56 md:h-64 flex-shrink-0">
                <img 
                  src={selectedDetailItem.image} 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer" 
                />
                {/* Overlay gradient to blend bottom of image with the green card body and add visual contrast */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#10310b] via-transparent to-black/30" />
                
                {/* Close Button top right of the image container */}
                <button 
                  onClick={() => setSelectedDetailItem(null)}
                  className="absolute top-4 right-4 p-2.5 bg-black/40 hover:bg-black/60 rounded-full text-white transition-colors cursor-pointer backdrop-blur-md z-10"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Body Content */}
              <div className="overflow-y-auto px-8 pt-6 pb-2 no-scrollbar flex-1 space-y-6">
                <div>
                  <h2 className="serif-italic text-accent text-2xl md:text-3xl mb-1.5 leading-tight">{selectedDetailItem.name}</h2>
                  {menuMode !== 'monthly' && (
                    <p className="text-bg-light/80 text-sm font-bold tracking-wide">$ {selectedDetailItem.price.toFixed(2)}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-accent text-[10px] font-bold uppercase tracking-[0.2em] border-b border-white/10 pb-1.5">Description</h3>
                  <p className="text-bg-light/95 text-xs md:text-sm leading-relaxed tracking-wide font-sans font-light whitespace-pre-line">
                    {selectedDetailItem.description}
                  </p>
                </div>

                {selectedDetailItem.exclusions && (
                  <div className="space-y-3 pt-1">
                    <h3 className="text-accent text-[10px] font-bold uppercase tracking-[0.2em] border-b border-white/10 pb-1.5">Swappable details / ingredients</h3>
                    <p className="text-bg-light/70 text-[11px] md:text-xs font-light tracking-wide leading-relaxed">
                      {selectedDetailItem.exclusions}
                    </p>
                  </div>
                )}
              </div>

              {/* Close Button at the bottom */}
              <div className="px-8 pb-8 pt-4 border-t border-white/5">
                <button
                  onClick={() => setSelectedDetailItem(null)}
                  className="w-full py-4 bg-accent text-primary font-bold rounded-2xl shadow-xl shadow-accent/10 hover:bg-white transition-all uppercase tracking-[0.2em] text-xs cursor-pointer"
                >
                  Close details
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upsell Modal */}
      <AnimatePresence>
        {showUpsell && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowUpsell(false)}
              className="absolute inset-0 bg-primary/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-primary/90 backdrop-blur-2xl p-8 rounded-[2.5rem] border border-white/10 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
              
              <div className="text-center space-y-4 mb-8">
                <h3 className="font-cormorant italic text-accent text-4xl">Enhance your journey</h3>
                <p className="text-bg-light/60 text-xs uppercase tracking-widest font-bold">Would you like to add any of these extras to your plan?</p>
              </div>

              <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 no-scrollbar">
                {globalCustomizations.filter(c => c.type === 'monthly_extra').map(extra => {
                  const upsellItem = selectedUpsellItems.find(i => i.id === extra.id);
                  const isSelected = !!upsellItem;
                  const quantity = upsellItem?.quantity || 0;

                  return (
                    <div
                      key={extra.id}
                      className={`w-full p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                        isSelected ? 'bg-accent border-accent shadow-lg shadow-accent/10' : 'bg-white/5 border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        {extra.image && (
                          <img src={extra.image} className="w-12 h-12 rounded-xl object-cover border border-white/10" alt={extra.name} referrerPolicy="no-referrer" />
                        )}
                        <div className="text-left">
                          <p className={`font-bold text-sm ${isSelected ? 'text-primary' : 'text-bg-light'}`}>{extra.name}</p>
                          <p className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${isSelected ? 'text-primary/60' : 'text-accent'}`}>+ ${extra.price.toFixed(2)}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        {isSelected ? (
                          <div className="flex items-center gap-3 bg-primary/20 rounded-full px-2 py-1 border border-primary/10">
                            <button 
                              onClick={() => {
                                if (quantity > 1) {
                                  setSelectedUpsellItems(selectedUpsellItems.map(i => i.id === extra.id ? { ...i, quantity: i.quantity - 1 } : i));
                                } else {
                                  setSelectedUpsellItems(selectedUpsellItems.filter(i => i.id !== extra.id));
                                }
                              }}
                              className="p-1 text-primary hover:scale-110 transition-transform"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="text-primary font-bold text-sm w-4 text-center">{quantity}</span>
                            <button 
                              onClick={() => {
                                setSelectedUpsellItems(selectedUpsellItems.map(i => i.id === extra.id ? { ...i, quantity: i.quantity + 1 } : i));
                              }}
                              className="p-1 text-primary hover:scale-110 transition-transform"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setSelectedUpsellItems([...selectedUpsellItems, { id: extra.id, quantity: 1 }])}
                            className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-bg-light hover:bg-accent hover:text-primary hover:border-accent transition-all"
                          >
                            <Plus size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-10 space-y-4">
                <button
                  onClick={() => {
                    setShowUpsell(false);
                    setCheckoutStep('registration');
                  }}
                  className="w-full py-5 bg-accent text-primary font-bold rounded-2xl shadow-xl shadow-accent/10 hover:bg-white transition-all uppercase tracking-[0.2em] text-xs"
                >
                  Continue to Registration
                </button>
                <button
                  onClick={() => setShowUpsell(false)}
                  className="w-full py-3 text-bg-light/40 hover:text-bg-light text-[10px] font-bold uppercase tracking-widest transition-colors"
                >
                  Back to Review
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cart Sidebar */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-primary/60 backdrop-blur-sm z-[60]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 h-full w-full max-w-md bg-primary/95 backdrop-blur-2xl z-[70] shadow-2xl p-8 flex flex-col border-l border-white/5"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="font-cormorant italic font-bold text-accent text-4xl">
                  {checkoutStep === 'review' ? 'Confirm Order' : 'Registration'}
                </h2>
                <button onClick={() => setIsCartOpen(false)} className="text-white/30 hover:text-white transition-colors"><X size={32} /></button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 mb-8 pr-2 no-scrollbar">
                {cart.length === 0 ? (
                  <div className="text-center py-12 text-white/50">
                    <ShoppingCart size={48} className="mx-auto mb-4 opacity-20" />
                    <p>Your basket is empty</p>
                  </div>
                ) : (
                  <>
                    {checkoutStep === 'review' ? (
                      <div className="space-y-6">
                        {/* Minimum Order Warning */}
                        {cart.reduce((acc, curr) => acc + curr.quantity, 0) < 4 && !selectedPlan && menuMode !== 'reset' && (
                          <div className="bg-red-500/20 border border-red-500/30 p-4 rounded-2xl text-center">
                            <p className="text-red-400 text-[10px] font-bold uppercase tracking-widest">
                              Minimum 4 orders required to proceed
                            </p>
                          </div>
                        )}
                        
                        {menuMode === 'monthly' ? (
                          [1, 2, 3, 4].map(weekNum => {
                            const weekItems = cart.filter(i => (i.addedForWeek || 1) === weekNum);
                            const regularItems = weekItems.filter(i => !isMonthlyExtraItem(i.item, categories, globalCustomizations));
                            const extraItems = weekItems.filter(i => isMonthlyExtraItem(i.item, categories, globalCustomizations));
                            const regularQty = regularItems.reduce((acc, curr) => acc + curr.quantity, 0);
                            const extrasQty = extraItems.reduce((acc, curr) => acc + curr.quantity, 0);
                            const requiredQty = selectedPlan?.mealsPerWeek || 6;
                            const isWeekUnder = regularQty < requiredQty;
                            const isWeekOver = regularQty > requiredQty;
                            
                            return (
                              <div key={`week-group-${weekNum}`} className="space-y-3 bg-white/[0.02] p-4 rounded-3xl border border-white/5">
                                <div className="flex items-center justify-between">
                                  <span className="text-accent font-bold text-[10px] uppercase tracking-[0.3em]">Week {weekNum}</span>
                                  <div className="text-right flex items-center gap-2">
                                    <span className={`text-[10px] uppercase font-mono tracking-wider font-bold ${regularQty === requiredQty ? 'text-accent' : 'text-amber-400'}`}>
                                      {regularQty} / {requiredQty} meals
                                    </span>
                                    {extrasQty > 0 && (
                                      <span className="text-[9px] uppercase tracking-wider text-accent font-bold bg-accent/10 px-1.5 py-0.5 rounded border border-accent/20">
                                        +{extrasQty} extra{extrasQty > 1 ? 's' : ''}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {weekItems.length > 0 ? (
                                  <div className="space-y-3">
                                    {weekItems.map(({ item, quantity, selectedExclusions, selectedCustomizations, addedForWeek }, idx) => {
                                      const isExtra = isMonthlyExtraItem(item, categories, globalCustomizations);
                                      // Find original index in cart for update/remove functions
                                      const originalIndex = cart.findIndex(ci => 
                                        ci.item.id === item.id && 
                                        ci.addedForWeek === addedForWeek &&
                                        JSON.stringify(ci.selectedExclusions.sort()) === JSON.stringify(selectedExclusions.sort()) &&
                                        JSON.stringify(ci.selectedCustomizations.map(c => c.id).sort()) === JSON.stringify(selectedCustomizations.map(c => c.id).sort())
                                      );
                                      return (
                                        <div key={`${item.id}-${idx}`} className="flex gap-4 items-start bg-white/5 p-4 rounded-2xl border border-white/5">
                                          <img src={item.image} className="w-16 h-16 rounded-xl object-cover shadow-lg" referrerPolicy="no-referrer" />
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <h4 className="text-white font-medium truncate">{item.name}</h4>
                                              {isExtra && (
                                                <span className="text-[8px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-accent/20 text-accent border border-accent/30">
                                                  Extra (+${(item.price * quantity).toFixed(2)})
                                                </span>
                                              )}
                                            </div>
                                            {selectedExclusions.length > 0 && (
                                              <p className="text-[9px] text-red-400/80 uppercase tracking-widest mt-1">
                                                ↳ No: {selectedExclusions.join(', ')}
                                              </p>
                                            )}
                                            {selectedCustomizations.length > 0 && (
                                              <div className="mt-1 space-y-0.5">
                                                {selectedCustomizations.map(c => {
                                                  const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
                                                  const label = isSwap ? 'Swap' : 'Extra';
                                                  return (
                                                    <p key={c.id} className="text-[9px] text-accent/80 uppercase tracking-widest">
                                                      ↳ {label}: {c.name} {c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}
                                                    </p>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                          <div className="flex flex-col items-end gap-2">
                                            <div className="flex items-center gap-2 bg-white/5 rounded-full px-2 py-1">
                                              <button onClick={() => updateQuantity(originalIndex, -1)} className="p-1 text-white/50 hover:text-white cursor-pointer"><Minus size={14}/></button>
                                              <span className="text-white text-xs w-4 text-center font-bold">{quantity}</span>
                                              <button onClick={() => updateQuantity(originalIndex, 1)} className="p-1 text-white/50 hover:text-white cursor-pointer"><Plus size={14}/></button>
                                            </div>
                                            <button onClick={() => removeFromCart(originalIndex)} className="text-white/20 hover:text-red-400 transition-colors cursor-pointer"><X size={16}/></button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-white/30 text-xs text-center py-2 italic font-mono uppercase tracking-widest text-[9px]">No meals selected yet</p>
                                )}

                                {isWeekUnder && (
                                  <div className="pt-1">
                                    <button
                                      onClick={() => {
                                        setActiveWeek(weekNum);
                                        setIsCartOpen(false);
                                      }}
                                      className="w-full py-2.5 bg-accent/15 hover:bg-white text-accent hover:text-primary border border-accent/30 font-bold rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider text-[10px]"
                                    >
                                      <span>Select {requiredQty - regularQty} more meal{requiredQty - regularQty > 1 ? 's' : ''} for Week {weekNum}</span>
                                    </button>
                                  </div>
                                )}
                                {isWeekOver && (
                                  <div className="pt-1">
                                    <p className="text-amber-400 text-[9px] uppercase tracking-widest font-bold text-center">
                                      Week {weekNum} has {regularQty} meals (Plan limit: {requiredQty}). Please adjust.
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          cart.map(({ item, quantity, selectedExclusions, selectedCustomizations }, index) => (
                            <div key={`${item.id}-${index}`} className="flex gap-4 items-start bg-white/5 p-4 rounded-2xl border border-white/5">
                              <img src={item.image} className="w-16 h-16 rounded-xl object-cover shadow-lg" referrerPolicy="no-referrer" />
                              <div className="flex-1 min-w-0">
                                <h4 className="text-white font-medium truncate">{item.name}</h4>
                                
                                {/* Exclusions Display */}
                                {selectedExclusions.length > 0 && (
                                  <p className="text-[9px] text-red-400/80 uppercase tracking-widest mt-1">
                                    ↳ No: {selectedExclusions.join(', ')}
                                  </p>
                                )}

                                {/* Customizations Display */}
                                {selectedCustomizations.length > 0 && (
                                  <div className="mt-1 space-y-0.5">
                                    {selectedCustomizations.map(c => {
                                      const isSwap = c.type === 'swap' || !c.type || c.type === 'side' || c.type === 'protein';
                                      const label = isSwap ? 'Swap' : 'Extra';
                                      return (
                                        <p key={c.id} className="text-[9px] text-accent/80 uppercase tracking-widest">
                                          ↳ {label}: {c.name} {c.price > 0 ? `(+$${c.price.toFixed(2)})` : ''}
                                        </p>
                                      );
                                    })}
                                  </div>
                                )}

                                {menuMode !== 'monthly' && (
                                  <p className="text-accent text-sm font-bold mt-1">
                                    ${((item.price + selectedCustomizations.reduce((s, c) => s + c.price, 0)) * quantity).toFixed(2)}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                <div className="flex items-center gap-2 bg-white/5 rounded-full px-2 py-1">
                                  <button onClick={() => updateQuantity(index, -1)} className="p-1 text-white/50 hover:text-white"><Minus size={14}/></button>
                                  <span className="text-white text-xs w-4 text-center font-bold">{quantity}</span>
                                  <button onClick={() => updateQuantity(index, 1)} className="p-1 text-white/50 hover:text-white"><Plus size={14}/></button>
                                </div>
                                <button onClick={() => removeFromCart(index)} className="text-white/20 hover:text-red-400 transition-colors"><X size={16}/></button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="pt-2">
                        {menuMode === 'weekly' && (
                          <div className="text-center space-y-4 mb-8">
                            <h3 className="font-serif italic text-accent text-2.5xl md:text-3xl">Your order is almost confirmed 🌿</h3>
                            <p className="text-white/80 text-sm sm:text-base leading-relaxed">
                              Your meals will be prepared on Saturday with care and intention. We’ll be in touch soon to coordinate payment and pickup or delivery details. Thank you for choosing to nourish yourself with us.
                            </p>
                            <p className="text-accent serif-italic text-sm md:text-base">With care and love, RAIZZ!</p>
                          </div>
                        )}
                        {menuMode === 'monthly' && (
                          <div className="text-center space-y-4 mb-8">
                            <h3 className="font-serif italic text-accent text-2.5xl md:text-3xl">Your monthly nourishment plan is almost confirmed 🌿</h3>
                            <p className="text-white/80 text-sm sm:text-base leading-relaxed">
                              You’ve chosen consistency and care for your body. Your meals will be prepared fresh each saturday, and we’ll reach out soon to arrange payment and pickup or delivery. We’re excited to support your journey.
                            </p>
                            <p className="text-accent serif-italic text-sm md:text-base">With care and love, RAIZZ!</p>
                          </div>
                        )}
                        {menuMode === 'reset' && (
                          <div className="text-center space-y-4 mb-8">
                            <h3 className="font-serif italic text-accent text-2.5xl md:text-3xl">Your Gut Reset program is confirmed ✨</h3>
                            <p className="text-white/80 text-sm sm:text-base leading-relaxed">
                              Your meals will be prepared to support you every step of the way. Thank you for taking this step towards your well-being. We’ll reach out soon to arrange payment and pickup or delivery. You’ll receive your Reset Guide (PDF) with the guidance you need to support your 7-day journey soon.
                            </p>
                            <p className="text-accent serif-italic text-sm md:text-base">With care and love, RAIZZ!</p>
                          </div>
                        )}
                        
                        <div className="space-y-3">
                          <div className="relative">
                            <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="text" 
                              placeholder="Full Name" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.name}
                              onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})}
                            />
                          </div>
                          <div className="relative">
                            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="text" 
                              placeholder="(000) 000-0000" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.phone}
                              onChange={e => setCustomerInfo({...customerInfo, phone: e.target.value})}
                            />
                          </div>
                          <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="email" 
                              placeholder="E-mail" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.email}
                              onChange={e => setCustomerInfo({...customerInfo, email: e.target.value})}
                            />
                          </div>
                          <div className="relative">
                            <Cake className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="text" 
                              placeholder="Birthday (MM/DD)" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.birthday}
                              onChange={e => {
                                let val = e.target.value.replace(/\D/g, '');
                                if (val.length > 4) val = val.slice(0, 4);
                                if (val.length > 2) {
                                  val = val.slice(0, 2) + '/' + val.slice(2);
                                }
                                setCustomerInfo({...customerInfo, birthday: val});
                              }}
                            />
                          </div>
                          <div className="relative">
                            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="text" 
                              placeholder="Full Address" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.address}
                              onChange={e => setCustomerInfo({...customerInfo, address: e.target.value})}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="relative">
                              <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                              <input 
                                type="text" 
                                placeholder="Apt/Suite" 
                                className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                                value={customerInfo.apt}
                                onChange={e => setCustomerInfo({...customerInfo, apt: e.target.value})}
                              />
                            </div>
                            <div className="relative">
                              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                              <input 
                                type="text" 
                                placeholder="Zip Code" 
                                className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                                value={customerInfo.zipCode}
                                onChange={e => setCustomerInfo({...customerInfo, zipCode: e.target.value})}
                              />
                            </div>
                          </div>
                          <div className="relative">
                            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                            <input 
                              type="text" 
                              placeholder="City" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all"
                              value={customerInfo.city}
                              onChange={e => setCustomerInfo({...customerInfo, city: e.target.value})}
                            />
                          </div>
                          <div className="relative">
                            <FileText className="absolute left-4 top-4 text-white/20" size={18} />
                            <textarea 
                              placeholder="Observations (Optional)" 
                              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-white/20 focus:outline-none focus:border-accent transition-all h-32 resize-none"
                              value={customerInfo.observations}
                              onChange={e => setCustomerInfo({...customerInfo, observations: e.target.value})}
                            />
                          </div>

                          <div className="pt-4 space-y-4">
                            <p className="text-bg-light/40 text-[10px] font-bold uppercase tracking-widest text-center">Confirm order via:</p>
                            <div className="grid grid-cols-2 gap-4">
                              <button 
                                onClick={() => setConfirmationMethod('whatsapp')}
                                className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-2 ${confirmationMethod === 'whatsapp' ? 'bg-accent text-primary border-accent' : 'bg-white/5 border-white/10 text-bg-light/40'}`}
                              >
                                <Phone size={24} />
                                <span className="text-[10px] font-bold uppercase tracking-widest">WhatsApp</span>
                              </button>
                              <button 
                                onClick={() => setConfirmationMethod('sms')}
                                className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-2 ${confirmationMethod === 'sms' ? 'bg-accent text-primary border-accent' : 'bg-white/5 border-white/10 text-bg-light/40'}`}
                              >
                                <Mail size={24} />
                                <span className="text-[10px] font-bold uppercase tracking-widest">SMS</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {cart.length > 0 && (
                <div className="pt-4 border-t border-white/10">
                  {menuMode === 'monthly' && selectedPlan && (
                    <div className="text-xs space-y-1.5 mb-4 text-white/70 bg-white/5 p-3 rounded-xl border border-white/5">
                      <div className="flex justify-between">
                        <span>Plan Base ({selectedPlan.name})</span>
                        <span className="font-semibold text-white">${(parseFloat(selectedPlan.price) || 0).toFixed(2)}</span>
                      </div>
                      {cart.some(i => i.selectedCustomizations.some(c => c.price > 0)) && (
                        <div className="flex justify-between text-accent">
                          <span>Swaps & Upgrades</span>
                          <span className="font-semibold">+${cart.reduce((acc, curr) => acc + curr.selectedCustomizations.reduce((sum, c) => sum + (c.price || 0), 0) * curr.quantity, 0).toFixed(2)}</span>
                        </div>
                      )}
                      {cart.some(i => isMonthlyExtraItem(i.item, categories, globalCustomizations)) && (
                        <div className="flex justify-between text-accent">
                          <span>Extras</span>
                          <span className="font-semibold">+${cart.reduce((acc, curr) => {
                            if (isMonthlyExtraItem(curr.item, categories, globalCustomizations)) {
                              return acc + (curr.item.price * curr.quantity);
                            }
                            return acc;
                          }, 0).toFixed(2)}</span>
                        </div>
                      )}
                      {selectedUpsellItems.length > 0 && (
                        <div className="flex justify-between text-accent">
                          <span>Add-ons / Extras</span>
                          <span className="font-semibold">+${selectedUpsellItems.reduce((acc, curr) => {
                            const extra = globalCustomizations.find(g => g.id === curr.id);
                            return acc + (extra?.price || 0) * curr.quantity;
                          }, 0).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between text-xl mb-6">
                    <span className="text-white/70">Total</span>
                    <span className="text-accent font-bold">
                      ${(total).toFixed(2)}
                    </span>
                  </div>
                  
                  {checkoutStep === 'review' ? (
                    <button 
                      onClick={() => {
                        if (menuMode === 'monthly' && selectedPlan) {
                          for (let w = 1; w <= 4; w++) {
                            const regularCount = cart
                              .filter(i => (i.addedForWeek || 1) === w && !isMonthlyExtraItem(i.item, categories, globalCustomizations))
                              .reduce((acc, curr) => acc + curr.quantity, 0);
                            if (regularCount !== selectedPlan.mealsPerWeek) {
                              toast.error(`Please select exactly ${selectedPlan.mealsPerWeek} meals for Week ${w}. You currently have ${regularCount}.`);
                              return;
                            }
                          }
                        } else if (selectedPlan) {
                          const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
                          if (totalItems !== selectedPlan.mealsPerWeek) {
                            toast.error(`Please select exactly ${selectedPlan.mealsPerWeek} meals for your plan. You have ${totalItems}.`);
                            return;
                          }
                        } else if (menuMode === 'weekly') {
                          const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
                          if (totalItems < 4) {
                            toast.error('Please add at least 4 items to proceed.');
                            return;
                          }
                        } else if (menuMode === 'reset') {
                          const totalItems = cart.reduce((acc, curr) => acc + curr.quantity, 0);
                          if (totalItems === 0) {
                            toast.error('Please select a Reset package to proceed.');
                            return;
                          }
                        }

                        setCheckoutStep('registration');
                      }}
                      disabled={isCheckoutDisabled}
                      className={`w-full py-5 font-bold rounded-2xl transition-all shadow-xl active:scale-95 uppercase tracking-widest text-sm ${
                        isCheckoutDisabled
                          ? 'bg-white/5 text-white/20 cursor-not-allowed'
                          : 'bg-accent hover:bg-white text-primary'
                      }`}
                    >
                      Next: Registration
                    </button>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <button 
                        onClick={handleCheckout}
                        className="w-full py-5 bg-accent hover:bg-white text-primary font-bold rounded-2xl transition-all shadow-xl active:scale-95 uppercase tracking-widest text-sm"
                      >
                        Confirm Order
                      </button>
                      <button 
                        onClick={() => setCheckoutStep('review')}
                        className="w-full py-3 text-white/50 hover:text-white text-xs uppercase tracking-widest transition-colors"
                      >
                        Back
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
