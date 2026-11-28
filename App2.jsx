import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingCart,
  Package,
  ClipboardList,
  BarChart3,
  BookOpen,
  BadgeDollarSign,
  Settings,
  Plus,
  Minus,
  Trash2,
  Search,
  Send,
  Copy,
  Check,
  X,
  UserCheck,
  Shield,
  LogOut,
  AlertCircle,
  CheckCircle2,
  ChefHat,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Store,
  Upload,
  Utensils,
  ExternalLink,
  Link2,
  Cloud,
  CloudOff,
  Database,
  RefreshCw,
  GripVertical
} from 'lucide-react';

// ============================================================================
// CONEXÃO SUPABASE (CONFIGURÁVEL PELO PAINEL ADM OU VIA VITE_SUPABASE_*)
// ============================================================================
const SUPABASE_CONFIG_KEY = 'henhouse_supabase_custom_config_v1';

function normalizeSupabaseUrl(rawUrl) {
  let cleaned = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  return cleaned;
}

function getStoredSupabaseConfig() {
  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          url: normalizeSupabaseUrl(parsed.url),
          anonKey: String(parsed.anonKey || '').trim()
        };
      }
    }
  } catch (_) {}

  try {
    const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
    return {
      url: normalizeSupabaseUrl(env.VITE_SUPABASE_URL),
      anonKey: String(env.VITE_SUPABASE_ANON_KEY || '').trim()
    };
  } catch (_) {
    return { url: '', anonKey: '' };
  }
}

function createRestSupabaseClient(customUrl, customKey) {
  const baseUrl = normalizeSupabaseUrl(customUrl);
  const apiKey = String(customKey || '').trim();
  if (!baseUrl || !apiKey) return null;

  const headers = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json'
  };

  return {
    baseUrl,
    async fetchMainState() {
      const res = await fetch(`${baseUrl}/rest/v1/app_state?id=eq.main&select=data`, {
        method: 'GET',
        headers
      });
      if (!res.ok) {
        let detail = '';
        try {
          const errJson = await res.json();
          detail = errJson?.message || errJson?.hint || errJson?.error || '';
        } catch (_) {}
        if (res.status === 404 || res.status === 400) {
          throw new Error(
            `Tabela "app_state" não encontrada no Supabase (${res.status}). Execute o script database_schema.sql no SQL Editor.`
          );
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            `Chave Anon Key inválida ou permissão RLS bloqueada (${res.status}).`
          );
        }
        throw new Error(`Erro HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
      }
      const rows = await res.json();
      return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    },
    async upsertMainState(payloadData) {
      const res = await fetch(`${baseUrl}/rest/v1/app_state?on_conflict=id`, {
        method: 'POST',
        headers: {
          ...headers,
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({
          id: 'main',
          data: payloadData,
          updated_at: new Date().toISOString()
        })
      });
      if (!res.ok) {
        let detail = '';
        try {
          const errJson = await res.json();
          detail = errJson?.message || errJson?.hint || errJson?.error || '';
        } catch (_) {}
        throw new Error(`Falha ao gravar no Supabase (${res.status})${detail ? `: ${detail}` : ''}`);
      }
      return true;
    }
  };
}

let supabase = null;

function initSupabaseClient(customUrl, customKey) {
  supabase = createRestSupabaseClient(customUrl, customKey);
  return supabase;
}

const initialSbCfg = getStoredSupabaseConfig();
if (initialSbCfg.url && initialSbCfg.anonKey) {
  initSupabaseClient(initialSbCfg.url, initialSbCfg.anonKey);
}

const STORAGE_KEY = 'henhouse_pdv_multi_store_v1';
const CUSTOM_DEFAULT_CATALOG_KEY = 'henhouse_custom_default_catalog_v1';

function getDefaultCatalogTemplate() {
  try {
    const raw = localStorage.getItem(CUSTOM_DEFAULT_CATALOG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.ingredients) && Array.isArray(parsed.products)) {
        return {
          categories: Array.isArray(parsed.categories)
            ? parsed.categories.map((c) => ({ ...c }))
            : INITIAL_CATEGORIES.map((c) => ({ ...c })),
          ingredients: parsed.ingredients.map((i) => ({ ...i, recipe: [...(i.recipe || [])] })),
          products: parsed.products.map((p) => ({ ...p, recipe: [...(p.recipe || [])] }))
        };
      }
    }
  } catch (_) {}
  return {
    categories: INITIAL_CATEGORIES.map((c) => ({ ...c })),
    ingredients: INITIAL_INGREDIENTS.map((i) => ({ ...i, recipe: [...(i.recipe || [])] })),
    products: INITIAL_PRODUCTS.map((p) => ({ ...p, recipe: [...(p.recipe || [])] }))
  };
}

const INITIAL_PORTAL_BRANDING = {
  title: 'Portal de Acesso',
  subtitle: 'Entre com usuário e senha para abrir sua loja',
  logoUrl: '',
  accentColor: '#ffffff',
  bgColor: '#09090b',
  cardColor: '#111113',
  globalUsers: []
};

const INITIAL_SITE_ADMIN_AUTH = {
  username: 'admin',
  password: '123'
};

const INITIAL_SETTINGS = {
  storeName: 'The Hen House',
  storeSubtitle: '',
  storeCode: 'hh-rp-8842-henhouse-city',
  logoUrl: '',
  menuPage: {
    headline: 'Cardápio Oficial — The Hen House',
    subheadline: 'Sabores artesanais preparados na hora para você',
    bannerUrl: '',
    footerNote: 'Faça seu pedido no balcão ou solicite entrega via rádio.',
    showPrices: true,
    showDescriptions: true,
    showImages: true,
    accentColor: '#facc15'
  },
  menuOrder: [
    'vendas',
    'estoque',
    'consumo',
    'pedidos',
    'colheita',
    'estatisticas',
    'catalogo',
    'comissoes',
    'configuracoes'
  ],
  commissionMode: 'auto',
  commissionDirection: 'store_to_seller',
  freightCommissionType: 'full',
  freightCommissionValue: 100,
  theme: {
    accentColor: '#f4f4f5',
    accentTextColor: '#09090b',
    bgColor: '#09090b',
    surfaceColor: '#121215',
    subSurfaceColor: '#18181b',
    headerColor: '#0e0e11',
    borderColor: '#27272a',
    textColor: '#fafafa',
    mutedTextColor: '#a1a1aa'
  },
  webhooks: {
    sales: {
      url: '',
      username: 'The Hen House • Vendas',
      avatarUrl: '',
      title: 'Nova Venda — The Hen House',
      description: '',
      color: '#facc15',
      fields: [
        { id: 'f1', name: 'Vendedor', source: 'sellerName', inline: true },
        { id: 'f2', name: 'Cliente', source: 'clientName', inline: true },
        { id: 'f3', name: 'Total a Cobrar', source: 'total', inline: true },
        { id: 'f4', name: 'Subtotal', source: 'subtotal', inline: true },
        { id: 'f5', name: 'Desconto', source: 'discountInfo', inline: true },
        { id: 'f6', name: 'Frete', source: 'freightInfo', inline: true },
        { id: 'f7', name: 'Custo Func. / Loja', source: 'costsSummary', inline: true },
        { id: 'f8', name: 'Comissão Func. / Loja', source: 'commissionsSummary', inline: true },
        { id: 'f9', name: 'Itens Vendidos', source: 'itemsList', inline: false }
      ]
    },
    stock: {
      url: '',
      username: 'The Hen House • Estoque',
      avatarUrl: '',
      title: 'Movimentação de Estoque — The Hen House',
      description: '',
      color: '#f59e0b',
      fields: [
        { id: 's1', name: 'Tipo', source: 'movementType', inline: true },
        { id: 's2', name: 'Responsável', source: 'userName', inline: true },
        { id: 's3', name: 'Insumo / Item', source: 'ingredientName', inline: true },
        { id: 's4', name: 'Quantidade', source: 'quantity', inline: true },
        { id: 's5', name: 'Saldo Atual', source: 'newBalance', inline: true },
        { id: 's6', name: 'Data / Hora', source: 'dateTime', inline: true },
        { id: 's7', name: 'Motivo', source: 'reason', inline: false }
      ]
    },
    supplies: {
      url: '',
      username: 'The Hen House • Pedidos',
      avatarUrl: '',
      title: 'Pedido de Insumos — The Hen House',
      description: '',
      color: '#3b82f6',
      fields: [
        { id: 'p1', name: 'Solicitante', source: 'requesterName', inline: true },
        { id: 'p2', name: 'Fornecedor', source: 'supplierName', inline: true },
        { id: 'p3', name: 'Custo Estimado', source: 'estimatedCost', inline: true },
        { id: 'p4', name: 'Data / Hora', source: 'dateTime', inline: true },
        { id: 'p5', name: 'Produtos', source: 'orderedProducts', inline: false },
        { id: 'p6', name: 'Insumos Necessários', source: 'ingredientsList', inline: false }
      ]
    },
    commissions: {
      url: '',
      username: 'The Hen House • Comissões',
      avatarUrl: '',
      title: 'Fechamento de Comissões — The Hen House',
      description: '',
      color: '#06b6d4',
      fields: [
        { id: 'c1', name: 'Data e Horário do Fechamento', source: 'closedAt', inline: true },
        { id: 'c2', name: 'Direção & Responsável', source: 'directionAndUser', inline: true },
        { id: 'c3', name: 'Valor Total Geral', source: 'totalSummary', inline: true },
        { id: 'c4', name: 'Lista por Funcionário', source: 'sellersList', inline: false }
      ]
    },
    readyProducts: {
      url: '',
      username: 'The Hen House • Baú',
      avatarUrl: '',
      title: 'Baú: Produtos Prontos Adicionados',
      description: 'Entrada de produtos finalizados no baú da loja.',
      color: '#10b981',
      fields: [
        { id: 'r1', name: 'Tipo', source: 'movementType', inline: true },
        { id: 'r2', name: 'Responsável', source: 'userName', inline: true },
        { id: 'r3', name: 'Data / Hora', source: 'dateTime', inline: true },
        { id: 'r4', name: 'Detalhes', source: 'itemsList', inline: false }
      ]
    },
    readyConsume: {
      url: '',
      username: 'The Hen House • Consumo',
      avatarUrl: '',
      title: 'Baú: Consumo de Produtos Prontos',
      description: 'Registro de consumo interno de itens do baú.',
      color: '#f59e0b',
      fields: [
        { id: 'rc1', name: 'Tipo', source: 'movementType', inline: true },
        { id: 'rc2', name: 'Responsável', source: 'userName', inline: true },
        { id: 'rc3', name: 'Data / Hora', source: 'dateTime', inline: true },
        { id: 'rc4', name: 'Detalhes', source: 'itemsList', inline: false }
      ]
    },
    readyLoss: {
      url: '',
      username: 'The Hen House • Perdas',
      avatarUrl: '',
      title: 'Baú: Perdas / Saídas de Produtos Prontos',
      description: 'Registro de perdas ou saídas avulsas de produtos prontos.',
      color: '#ef4444',
      fields: [
        { id: 'rl1', name: 'Tipo', source: 'movementType', inline: true },
        { id: 'rl2', name: 'Responsável', source: 'userName', inline: true },
        { id: 'rl3', name: 'Data / Hora', source: 'dateTime', inline: true },
        { id: 'rl4', name: 'Detalhes', source: 'itemsList', inline: false }
      ]
    }
  }
};

const INITIAL_ROLES = [
  { id: 'role-owner', name: 'Proprietário', commissionPct: 100, isManager: true, isDefault: true },
  { id: 'role-manager', name: 'Gerente', commissionPct: 70, isManager: true, isDefault: false },
  { id: 'role-staff', name: 'Funcionário', commissionPct: 50, isManager: false, isDefault: false }
];

const INITIAL_USERS = [
  {
    id: 'usr-1',
    name: 'Richard Santorini',
    username: 'richard',
    password: '123',
    roleId: 'role-owner',
    status: 'approved',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
  }
];

const INITIAL_CATEGORIES = [
  { id: 'cat-1', name: 'Pratos & Baldes', showOnMenu: true },
  { id: 'cat-2', name: 'Bebidas & Sobremesas', showOnMenu: true }
];

const INITIAL_INGREDIENTS = [
  {
    id: 'ing-onion-whole',
    name: 'Cebola Inteira',
    stock: 40,
    cost: 4,
    sourceType: 'farm_vineyard',
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-onion-sliced',
    name: 'Cebola Cortada',
    stock: 0,
    cost: 0.4,
    sourceType: 'farm_vineyard',
    isPreRecipe: true,
    yieldAmount: 20,
    recipe: [{ ingredientId: 'ing-onion-whole', qty: 2 }]
  },
  {
    id: 'ing-chicken',
    name: 'Peito de Frango',
    stock: 160,
    cost: 12,
    sourceType: 'farm_vineyard',
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-milk',
    name: 'Leite',
    stock: 40,
    cost: 5,
    sourceType: 'harvest',
    hasUnitsPerHarvest: true,
    itemsPerContainer: 10,
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-fruit-orange',
    name: 'Laranja',
    stock: 24,
    cost: 3,
    sourceType: 'harvest',
    hasUnitsPerHarvest: true,
    itemsPerContainer: 12,
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-fruit-strawberry',
    name: 'Morango',
    stock: 16,
    cost: 4,
    sourceType: 'harvest',
    hasUnitsPerHarvest: true,
    itemsPerContainer: 8,
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-flour',
    name: 'Farinha de Trigo',
    stock: 60,
    cost: 3,
    sourceType: 'farm_vineyard',
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-egg',
    name: 'Ovo Caipira',
    stock: 90,
    cost: 2,
    sourceType: 'farm_vineyard',
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-potato',
    name: 'Batata Inteira',
    stock: 50,
    cost: 3.5,
    sourceType: 'farm_vineyard',
    isPreRecipe: false,
    yieldAmount: 1,
    recipe: []
  },
  {
    id: 'ing-special-sauce',
    name: 'Molho Especial da Casa',
    stock: 4,
    cost: 1.5,
    sourceType: 'farm_vineyard',
    isPreRecipe: true,
    yieldAmount: 10,
    recipe: [
      { ingredientId: 'ing-egg', qty: 2 },
      { ingredientId: 'ing-onion-sliced', qty: 4 }
    ]
  }
];

const INITIAL_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'Balde Hen House Crocante',
    price: 120,
    employeeCost: 25,
    storeCost: 15,
    yieldAmount: 1,
    readyStock: 4,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-1',
    active: true,
    showOnMenu: true,
    featured: true,
    tags: [],
    description: 'Porção crocante com cebola cortada e temperos da casa.',
    image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500&auto=format&fit=crop&q=80',
    recipe: [
      { ingredientId: 'ing-chicken', qty: 2 },
      { ingredientId: 'ing-onion-sliced', qty: 5 }
    ]
  },
  {
    id: 'prod-2',
    name: 'Suco & Vitamina da Fazenda',
    price: 45,
    employeeCost: 8,
    storeCost: 5,
    yieldAmount: 1,
    readyStock: 2,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-2',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Preparado com leite fresco e frutas da colheita.',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=80',
    recipe: [
      { ingredientId: 'ing-milk', qty: 2 },
      { ingredientId: 'ing-fruit-orange', qty: 3 }
    ]
  },
  {
    id: 'prod-3',
    name: 'Combo Coxinha & Molho Especial',
    price: 95,
    employeeCost: 18,
    storeCost: 12,
    yieldAmount: 2,
    readyStock: 1,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-1',
    active: true,
    showOnMenu: true,
    featured: true,
    tags: [],
    description: 'Massa artesanal de frango acompanhada do molho especial da casa.',
    image: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=500&auto=format&fit=crop&q=80',
    recipe: [
      { ingredientId: 'ing-chicken', qty: 1 },
      { ingredientId: 'ing-flour', qty: 2 },
      { ingredientId: 'ing-special-sauce', qty: 3 }
    ]
  },
  {
    id: 'prod-4',
    name: 'Porção de Batata Rústica',
    price: 60,
    employeeCost: 10,
    storeCost: 8,
    yieldAmount: 1,
    readyStock: 0,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-1',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Batatas selecionadas com molho especial e cebola cortada.',
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500&auto=format&fit=crop&q=80',
    recipe: [
      { ingredientId: 'ing-potato', qty: 3 },
      { ingredientId: 'ing-special-sauce', qty: 2 }
    ]
  },
  {
    id: 'prod-5',
    name: 'Milkshake de Morango Cremoso',
    price: 55,
    employeeCost: 10,
    storeCost: 6,
    yieldAmount: 1,
    readyStock: 3,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-2',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Batido na hora com leite fresco e morangos selecionados.',
    image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80',
    recipe: [
      { ingredientId: 'ing-milk', qty: 2 },
      { ingredientId: 'ing-fruit-strawberry', qty: 4 }
    ]
  },
  {
    id: 'prod-6',
    name: 'Refrigerante Lata (Revenda)',
    price: 25,
    employeeCost: 0,
    storeCost: 8,
    yieldAmount: 1,
    readyStock: 25,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-2',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Produto comprado pronto do fornecedor — não precisa ser fabricado.',
    image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80',
    recipe: []
  },
  {
    id: 'prod-7',
    name: 'Água Mineral 500ml (Revenda)',
    price: 15,
    employeeCost: 0,
    storeCost: 4,
    yieldAmount: 1,
    readyStock: 30,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-2',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Produto comprado pronto do fornecedor — não precisa ser fabricado.',
    image: 'https://images.unsplash.com/photo-1560023907-5f339617ea30?w=500&auto=format&fit=crop&q=80',
    recipe: []
  },
  {
    id: 'prod-8',
    name: 'Energético Monster (Revenda)',
    price: 40,
    employeeCost: 0,
    storeCost: 14,
    yieldAmount: 1,
    readyStock: 15,
    commissionType: 'default',
    commissionValue: 0,
    categoryId: 'cat-2',
    active: true,
    showOnMenu: true,
    featured: false,
    tags: [],
    description: 'Produto comprado pronto do fornecedor — não precisa ser fabricado.',
    image: 'https://images.unsplash.com/photo-1622543925917-763c34d1a86e?w=500&auto=format&fit=crop&q=80',
    recipe: []
  }
];

const INITIAL_FREIGHTS = [
  { id: 'fr-1', name: 'Padrão', price: 300 },
  { id: 'fr-2', name: 'Entrega Expressa', price: 500 }
];

function formatMoney(val) {
  const num = Number(val) || 0;
  return `$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTime(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

async function copyTextSafely(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Boolean(ok);
  } catch (_) {
    return false;
  }
}

function processLocalImageFile(file, maxSize = 400) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem válido (PNG, JPG ou WEBP).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || maxSize) * scale));
        canvas.height = Math.max(1, Math.round((img.height || maxSize) * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

function HenHouseLogo({ className = 'w-10 h-10 rounded-xl' }) {
  return (
    <div
      className={`${className} bg-white border border-zinc-300 flex items-center justify-center text-zinc-950 font-extrabold text-xs shadow-inner select-none`}
    >
      HH
    </div>
  );
}

function createInitialStoreSnapshot({
  id = 'store-default',
  storeName = INITIAL_SETTINGS.storeName,
  storeCode = INITIAL_SETTINGS.storeCode,
  logoUrl = '',
  accentColor = INITIAL_SETTINGS.theme.accentColor,
  ownerName = 'Richard Santorini',
  ownerUsername = 'richard',
  ownerPassword = '123',
  withoutOwner = false,
  seedDemoCatalog = true
} = {}) {
  const cleanOwnerName = String(ownerName || '').trim();
  const cleanOwnerUsername = String(ownerUsername || '').trim().toLowerCase().replace(/^@/, '');
  const hasOwner = !withoutOwner && Boolean(cleanOwnerName && cleanOwnerUsername);
  const ownerUserId = hasOwner ? `usr-owner-${id}` : null;

  const storeUsers = hasOwner
    ? [
        {
          id: ownerUserId,
          name: cleanOwnerName,
          username: cleanOwnerUsername,
          password: String(ownerPassword || '123').trim() || '123',
          roleId: 'role-owner',
          isUniqueOwner: true,
          status: 'approved',
          avatar:
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
        }
      ]
    : [];

  const storeSettings = {
    ...INITIAL_SETTINGS,
    storeName,
    storeCode,
    logoUrl,
    theme: {
      ...INITIAL_SETTINGS.theme,
      accentColor
    },
    webhooks: {
      sales: { ...INITIAL_SETTINGS.webhooks.sales, fields: [...INITIAL_SETTINGS.webhooks.sales.fields] },
      stock: { ...INITIAL_SETTINGS.webhooks.stock, fields: [...INITIAL_SETTINGS.webhooks.stock.fields] },
      supplies: { ...INITIAL_SETTINGS.webhooks.supplies, fields: [...INITIAL_SETTINGS.webhooks.supplies.fields] },
      commissions: { ...INITIAL_SETTINGS.webhooks.commissions, fields: [...INITIAL_SETTINGS.webhooks.commissions.fields] },
      readyProducts: { ...INITIAL_SETTINGS.webhooks.readyProducts, fields: [...INITIAL_SETTINGS.webhooks.readyProducts.fields] },
      readyConsume: { ...INITIAL_SETTINGS.webhooks.readyConsume, fields: [...INITIAL_SETTINGS.webhooks.readyConsume.fields] },
      readyLoss: { ...INITIAL_SETTINGS.webhooks.readyLoss, fields: [...INITIAL_SETTINGS.webhooks.readyLoss.fields] }
    }
  };

  const defaultCatalog = seedDemoCatalog ? getDefaultCatalogTemplate() : null;

  return {
    id,
    ownerId: ownerUserId,
    status: 'active',
    settings: storeSettings,
    roles: INITIAL_ROLES.map((r) => ({ ...r })),
    users: storeUsers,
    categories: defaultCatalog ? defaultCatalog.categories : [],
    ingredients: defaultCatalog ? defaultCatalog.ingredients : [],
    products: defaultCatalog ? defaultCatalog.products : [],
    freights: INITIAL_FREIGHTS.map((f) => ({ ...f })),
    sales: [],
    stockMovements: [],
    supplyOrders: [],
    logs: [
      {
        id: `log-init-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        date: new Date().toISOString(),
        action: 'Loja inicializada',
        by: hasOwner ? storeUsers[0].name : 'ADM do Site',
        details: `${storeSettings.storeName} (${storeSettings.storeCode})${
          hasOwner ? '' : ' • Sem proprietário inicial'
        }`
      }
    ]
  };
}

function buildDefaultAppState() {
  const mainStore = createInitialStoreSnapshot({
    id: 'store-default',
    storeName: INITIAL_SETTINGS.storeName,
    storeCode: INITIAL_SETTINGS.storeCode,
    ownerName: 'Richard Santorini',
    ownerUsername: 'richard',
    ownerPassword: '123',
    seedDemoCatalog: true
  });

  const adminTestStore = createInitialStoreSnapshot({
    id: 'store-admin-test',
    storeName: 'Loja Teste ADM',
    storeCode: 'loja-teste-adm',
    ownerName: 'Administrador',
    ownerUsername: 'admin',
    ownerPassword: '123',
    seedDemoCatalog: true
  });

  if (adminTestStore.users[0]) {
    adminTestStore.users[0].isSiteAdmin = true;
  }

  return {
    stores: [mainStore, adminTestStore],
    portalBranding: {
      ...INITIAL_PORTAL_BRANDING,
      globalUsers: [
        {
          id: 'usr-admin-root',
          name: 'Administrador',
          username: 'admin',
          password: '123',
          roleId: 'role-owner',
          status: 'approved',
          isSiteAdmin: true,
          avatar:
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
        }
      ]
    },
    siteAdminAuth: { ...INITIAL_SITE_ADMIN_AUTH }
  };
}

// ============================================================================
// ABA 4C: COLHEITA (CALCULADORA DE CESTAS DE FRUTAS & BALDES DE LEITE)
// ============================================================================
function HarvestTab({ ingredients, notify }) {
  const harvestIngredients = useMemo(
    () =>
      ingredients.filter(
        (i) =>
          !i.isPreRecipe &&
          (i.sourceType === 'harvest' ||
            i.sourceType === 'milk_bucket' ||
            i.sourceType === 'fruit_basket')
      ),
    [ingredients]
  );

  const [selectedHarvestId, setSelectedHarvestId] = useState(harvestIngredients[0]?.id || '');
  const [neededQty, setNeededQty] = useState(10);
  const [calcList, setCalcList] = useState([]);

  useEffect(() => {
    if (!harvestIngredients.some((item) => item.id === selectedHarvestId)) {
      setSelectedHarvestId(harvestIngredients[0]?.id || '');
    }
  }, [harvestIngredients, selectedHarvestId]);

  const selectedItem = useMemo(
    () =>
      harvestIngredients.find((item) => item.id === selectedHarvestId) ||
      harvestIngredients[0] ||
      null,
    [harvestIngredients, selectedHarvestId]
  );

  const resolveUnitsPerHarvest = (ing) => {
    if (!ing) return 1;
    const usesMultiple =
      ing.hasUnitsPerHarvest !== undefined
        ? Boolean(ing.hasUnitsPerHarvest)
        : (Number(ing.itemsPerContainer) || 1) > 1;
    if (!usesMultiple) return 1;
    return Math.max(1, Number(ing.itemsPerContainer) || 1);
  };

  const resolveContainerKind = (ing) => {
    if (!ing) return 'basket';
    if (ing.harvestContainerKind === 'bucket' || ing.sourceType === 'milk_bucket') {
      return 'bucket';
    }
    if (ing.harvestContainerKind === 'basket' || ing.sourceType === 'fruit_basket') {
      return 'basket';
    }
    const lowerName = String(ing.name || '').toLowerCase();
    if (lowerName.includes('leite') || lowerName.includes('balde')) {
      return 'bucket';
    }
    return 'basket';
  };

  const formatContainerLabel = (kind, plural = false) => {
    if (kind === 'bucket') return plural ? 'baldes' : 'balde';
    return plural ? 'cestas' : 'cesta';
  };

  const lockedUnitsPerHarvest = resolveUnitsPerHarvest(selectedItem);
  const selectedKind = resolveContainerKind(selectedItem);
  const selectedKindLabel = formatContainerLabel(selectedKind, false);
  const cleanNeededPreview = Math.max(1, parseInt(neededQty, 10) || 1);
  const previewHarvestsNeeded = Math.max(
    1,
    Math.ceil(cleanNeededPreview / lockedUnitsPerHarvest)
  );

  const handleAddToCalcList = (e) => {
    e.preventDefault();
    if (!selectedItem) {
      notify('Cadastre um insumo de origem "Colheita" no Estoque primeiro.', 'error');
      return;
    }

    const cleanNeeded = Math.max(1, parseInt(neededQty, 10) || 1);
    const lockedPerHarvest = resolveUnitsPerHarvest(selectedItem);
    const containerKind = resolveContainerKind(selectedItem);
    const harvestsNeeded = Math.ceil(cleanNeeded / lockedPerHarvest);

    setCalcList((prev) => {
      const existing = prev.find((entry) => entry.ingredientId === selectedItem.id);
      if (existing) {
        const nextTotalNeeded = existing.neededQty + cleanNeeded;
        const nextHarvests = Math.ceil(nextTotalNeeded / lockedPerHarvest);
        return prev.map((entry) =>
          entry.ingredientId === selectedItem.id
            ? {
                ...entry,
                containerKind,
                neededQty: nextTotalNeeded,
                perHarvest: lockedPerHarvest,
                harvestsNeeded: nextHarvests,
                yieldedQty: nextHarvests * lockedPerHarvest
              }
            : entry
        );
      }

      return [
        ...prev,
        {
          ingredientId: selectedItem.id,
          name: selectedItem.name,
          containerKind,
          neededQty: cleanNeeded,
          perHarvest: lockedPerHarvest,
          harvestsNeeded,
          yieldedQty: harvestsNeeded * lockedPerHarvest
        }
      ];
    });

    setNeededQty(10);
  };

  const handleRemoveCalcItem = (ingId) => {
    setCalcList((prev) => prev.filter((entry) => entry.ingredientId !== ingId));
  };

  const handleClearList = () => {
    setCalcList([]);
    notify('Lista de cálculo limpa.');
  };

  const summaryTotals = useMemo(() => {
    return calcList.reduce(
      (acc, entry) => {
        const latestIng = ingredients.find((i) => i.id === entry.ingredientId);
        const perH = latestIng ? resolveUnitsPerHarvest(latestIng) : entry.perHarvest;
        const kind = latestIng ? resolveContainerKind(latestIng) : entry.containerKind;
        const count = Math.ceil(entry.neededQty / perH);
        if (kind === 'bucket') {
          acc.buckets += count;
        } else {
          acc.baskets += count;
        }
        return acc;
      },
      { buckets: 0, baskets: 0 }
    );
  }, [calcList, ingredients]);

  return (
    <div className="space-y-6">
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-white">
              Calculadora de Colheita (Baldes & Cestas)
            </h2>
            <p className="text-xs text-zinc-400">
              Calcule separadamente quantos baldes e quantas cestas você precisa pegar. As unidades por {selectedKindLabel} são travadas no cadastro do Estoque.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold shrink-0">
            {lockedUnitsPerHarvest} / {selectedKindLabel} (travado)
          </span>
        </div>

        <form onSubmit={handleAddToCalcList} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs text-zinc-400 mb-1">Insumo de Colheita</label>
            <select
              value={selectedHarvestId}
              onChange={(e) => setSelectedHarvestId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {harvestIngredients.map((item) => {
                const perH = resolveUnitsPerHarvest(item);
                const kLabel = formatContainerLabel(resolveContainerKind(item), false);
                return (
                  <option key={item.id} value={item.id}>
                    {item.name} ({perH}/{kLabel} • Est: {item.stock || 0})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Un./{selectedKindLabel}</label>
            <input
              type="number"
              readOnly
              disabled
              value={lockedUnitsPerHarvest}
              title="Valor travado no cadastro do Estoque"
              className="w-full bg-zinc-950/70 border border-zinc-800/80 rounded-xl px-2.5 py-2 text-xs font-bold text-emerald-300 text-center cursor-not-allowed"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-zinc-400 mb-1">Precisa</label>
            <input
              type="number"
              min={1}
              value={neededQty}
              onChange={(e) => setNeededQty(parseInt(e.target.value, 10) || 1)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-white text-center"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={harvestIngredients.length === 0}
              className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              + Na Lista
            </button>
          </div>
        </form>

        {selectedItem && (
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400">
              Para <strong className="text-white">{cleanNeededPreview}</strong>{' '}
              {selectedItem.name} (trava: <strong className="text-emerald-300">{lockedUnitsPerHarvest}</strong>/{selectedKindLabel}):
            </span>
            <span className="font-extrabold text-emerald-300">
              Pegar {previewHarvestsNeeded}{' '}
              {formatContainerLabel(selectedKind, previewHarvestsNeeded !== 1)} ({previewHarvestsNeeded * lockedUnitsPerHarvest} un.)
            </span>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Lista de Cálculo ({calcList.length})
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              {calcList.length > 0 && (
                <>
                  <span className="text-xs font-extrabold text-cyan-300">
                    Total de baldes: {summaryTotals.buckets}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-300">
                    Total de cestas: {summaryTotals.baskets}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearList}
                    className="text-xs text-zinc-400 hover:text-red-400 cursor-pointer"
                  >
                    Limpar lista
                  </button>
                </>
              )}
            </div>
          </div>

          {calcList.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
              Nenhum item na lista de cálculo. Selecione um insumo acima e informe quanto você precisa.
            </div>
          ) : (
            <div className="space-y-2">
              {calcList.map((entry) => {
                const latestIng = ingredients.find((i) => i.id === entry.ingredientId);
                const perHarvest = latestIng
                  ? resolveUnitsPerHarvest(latestIng)
                  : entry.perHarvest;
                const containerKind = latestIng
                  ? resolveContainerKind(latestIng)
                  : entry.containerKind;
                const harvestsNeeded = Math.ceil(entry.neededQty / perHarvest);
                const yieldedQty = harvestsNeeded * perHarvest;
                const singleLabel = formatContainerLabel(containerKind, false);
                const countLabel = formatContainerLabel(containerKind, harvestsNeeded !== 1);

                return (
                  <div
                    key={entry.ingredientId}
                    className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 px-4 py-3 rounded-xl text-xs"
                  >
                    <div>
                      <p className="font-bold text-white text-sm">{entry.name}</p>
                      <p className="text-zinc-400">
                        Precisa: <strong className="text-white">{entry.neededQty}</strong> •{' '}
                        {perHarvest} un./{singleLabel} → rende{' '}
                        <strong className="text-zinc-200">{yieldedQty}</strong> un.
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-extrabold">
                        Pegar {harvestsNeeded} {countLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCalcItem(entry.ingredientId)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        title="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ABA 5: ESTATÍSTICAS (FATURAMENTO, VENDAS, LUCROS & HISTÓRICO)
// ============================================================================
function StatsTab({ sales, setSales, users, isManagerOrOwner, addLog, notify }) {
  const [periodFilter, setPeriodFilter] = useState('all');
  const [sellerFilter, setSellerFilter] = useState('all');
  const [confirmClearSales, setConfirmClearSales] = useState(false);

  const filteredSales = useMemo(() => {
    const now = new Date();
    return (Array.isArray(sales) ? sales : []).filter((s) => {
      if (sellerFilter !== 'all' && s.sellerId !== sellerFilter) return false;
      if (periodFilter === 'all') return true;
      const d = new Date(s.createdAt);
      if (Number.isNaN(d.getTime())) return true;
      const diffMs = now.getTime() - d.getTime();
      if (periodFilter === 'today') {
        return d.toDateString() === now.toDateString();
      }
      if (periodFilter === '7d') {
        return diffMs <= 7 * 24 * 60 * 60 * 1000;
      }
      if (periodFilter === '30d') {
        return diffMs <= 30 * 24 * 60 * 60 * 1000;
      }
      return true;
    });
  }, [sales, periodFilter, sellerFilter]);

  const metrics = useMemo(() => {
    return filteredSales.reduce(
      (acc, s) => {
        acc.revenue += Number(s.total) || 0;
        acc.employeeCost += Number(s.totalEmployeeCost) || 0;
        acc.storeCost += Number(s.totalStoreCost) || 0;
        acc.sellerCommission += Number(s.sellerCommission) || 0;
        acc.storeProfit += Number(s.storeCommission) || 0;
        acc.itemsCount += (s.items || []).reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
        return acc;
      },
      {
        revenue: 0,
        employeeCost: 0,
        storeCost: 0,
        sellerCommission: 0,
        storeProfit: 0,
        itemsCount: 0
      }
    );
  }, [filteredSales]);

  const topProducts = useMemo(() => {
    const map = new Map();
    filteredSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const key = it.name || it.productId;
        const prev = map.get(key) || { name: key, qty: 0, revenue: 0 };
        prev.qty += Number(it.qty) || 0;
        prev.revenue += (Number(it.price) || 0) * (Number(it.qty) || 0);
        map.set(key, prev);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [filteredSales]);

  const handleDeleteSale = (saleId) => {
    const target = sales.find((s) => s.id === saleId);
    setSales((prev) => prev.filter((s) => s.id !== saleId));
    addLog('Venda removida do histórico', `${target?.clientName || saleId}`);
    notify('Registro de venda removido.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-white">Estatísticas & Desempenho</h2>
            <p className="text-xs text-zinc-400">
              Acompanhe faturamento, custos de produção, comissões e histórico detalhado de vendas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'Todo Período' },
              { id: 'today', label: 'Hoje' },
              { id: '7d', label: '7 dias' },
              { id: '30d', label: '30 dias' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodFilter(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  periodFilter === p.id
                    ? 'bg-white text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}

            <select
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-white"
            >
              <option value="all">Todos os vendedores</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Faturamento Bruto</p>
            <p className="text-xl font-extrabold text-white mt-1">{formatMoney(metrics.revenue)}</p>
            <p className="text-[11px] text-zinc-400 mt-1">
              {filteredSales.length} venda(s) • {metrics.itemsCount} item(ns)
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Lucro Líquido da Loja</p>
            <p className="text-xl font-extrabold text-emerald-400 mt-1">
              {formatMoney(metrics.storeProfit)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Custo loja: {formatMoney(metrics.storeCost)}
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Comissões de Vendedores</p>
            <p className="text-xl font-extrabold text-cyan-300 mt-1">
              {formatMoney(metrics.sellerCommission)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Repasse direto aos atendentes
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4">
            <p className="text-xs text-zinc-400">Custo Produção (Funcionário)</p>
            <p className="text-xl font-extrabold text-yellow-300 mt-1">
              {formatMoney(metrics.employeeCost)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Reembolso de insumos por venda
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold text-white">Produtos Mais Vendidos</h3>
          {topProducts.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhuma venda registrada no período selecionado.</p>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 bg-zinc-900/80 border border-zinc-800 px-3.5 py-2.5 rounded-xl text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-zinc-800 text-zinc-200 font-bold flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-white truncate">{item.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-yellow-300">{item.qty} un.</p>
                    <p className="text-[11px] text-zinc-400">{formatMoney(item.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              Histórico de Vendas ({filteredSales.length})
            </h3>
            {isManagerOrOwner && sales.length > 0 && (
              <div>
                {confirmClearSales ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSales([]);
                        setConfirmClearSales(false);
                        addLog('Histórico de vendas limpo', 'Todos os registros removidos');
                        notify('Histórico de vendas limpo.');
                      }}
                      className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirmar Limpeza
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearSales(false)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearSales(true)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 text-xs text-zinc-400 hover:text-red-300 cursor-pointer"
                  >
                    Limpar Histórico
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredSales.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhuma venda registrada ainda.</p>
          ) : (
            <div className="space-y-2.5 max-h-[28rem] overflow-y-auto pr-1">
              {filteredSales.map((s) => (
                <div
                  key={s.id}
                  className="bg-zinc-900/80 border border-zinc-800 p-3.5 rounded-xl text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white text-sm">{s.clientName}</span>
                      <span className="text-zinc-400 ml-2">
                        • Vendedor: <strong className="text-zinc-200">{s.sellerName}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-yellow-300 text-sm">
                        {formatMoney(s.total)}
                      </span>
                      {isManagerOrOwner && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSale(s.id)}
                          className="p-1 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          title="Excluir venda"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-zinc-400">
                    {(s.items || []).map((it) => `${it.qty}x ${it.name}`).join(', ')}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1 border-t border-zinc-800/80">
                    <span>{formatDateTime(s.createdAt)}</span>
                    <span>
                      Comissão Func: {formatMoney(s.sellerCommission)} • Loja:{' '}
                      {formatMoney(s.storeCommission)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ABA 6: CATÁLOGO (PRODUTOS, CATEGORIAS, RECEITAS & CARDÁPIO)
// ============================================================================
function CatalogTab({
  categories,
  setCategories,
  products,
  setProducts,
  ingredients,
  isManagerOrOwner,
  getRecipeSummary,
  addLog,
  notify
}) {
  const [catalogView, setCatalogView] = useState('products');
  const [newCatName, setNewCatName] = useState('');
  const [editingProductId, setEditingProductId] = useState(null);

  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState(50);
  const [prodEmployeeCost, setProdEmployeeCost] = useState(0);
  const [prodStoreCost, setProdStoreCost] = useState(0);
  const [prodYield, setProdYield] = useState(1);
  const [prodCategoryId, setProdCategoryId] = useState(categories[0]?.id || 'cat-1');
  const [prodCommissionType, setProdCommissionType] = useState('default');
  const [prodCommissionValue, setProdCommissionValue] = useState(0);
  const [prodDescription, setProdDescription] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodRecipe, setProdRecipe] = useState([]);
  const [recipeIngId, setRecipeIngId] = useState(ingredients[0]?.id || '');
  const [recipeIngQty, setRecipeIngQty] = useState(1);
  const [draggedProductIdx, setDraggedProductIdx] = useState(null);
  const [dragOverProductIdx, setDragOverProductIdx] = useState(null);
  const [draggedCategoryIdx, setDraggedCategoryIdx] = useState(null);
  const [dragOverCategoryIdx, setDragOverCategoryIdx] = useState(null);

  useEffect(() => {
    if (!categories.some((c) => c.id === prodCategoryId)) {
      setProdCategoryId(categories[0]?.id || '');
    }
  }, [categories, prodCategoryId]);

  useEffect(() => {
    if (!ingredients.some((i) => i.id === recipeIngId)) {
      setRecipeIngId(ingredients[0]?.id || '');
    }
  }, [ingredients, recipeIngId]);

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdPrice(50);
    setProdEmployeeCost(0);
    setProdStoreCost(0);
    setProdYield(1);
    setProdCategoryId(categories[0]?.id || 'cat-1');
    setProdCommissionType('default');
    setProdCommissionValue(0);
    setProdDescription('');
    setProdImage('');
    setProdRecipe([]);
    setRecipeIngQty(1);
  };

  const handleStartEditProduct = (prod) => {
    setEditingProductId(prod.id);
    setProdName(prod.name || '');
    setProdPrice(Number(prod.price) || 0);
    setProdEmployeeCost(Number(prod.employeeCost) || 0);
    setProdStoreCost(Number(prod.storeCost) || 0);
    setProdYield(Math.max(1, Number(prod.yieldAmount) || 1));
    setProdCategoryId(prod.categoryId || categories[0]?.id || '');
    setProdCommissionType(prod.commissionType || 'default');
    setProdCommissionValue(Number(prod.commissionValue) || 0);
    setProdDescription(prod.description || '');
    setProdImage(prod.image || '');
    setProdRecipe(Array.isArray(prod.recipe) ? prod.recipe.map((r) => ({ ...r })) : []);
  };

  const handleProductImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processLocalImageFile(file, 520);
      setProdImage(dataUrl);
      notify('Imagem do produto carregada!');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleAddRecipeIngredient = () => {
    const qty = Math.max(1, parseInt(recipeIngQty, 10) || 1);
    if (!recipeIngId || qty <= 0) return;
    setProdRecipe((prev) => {
      const exists = prev.find((r) => r.ingredientId === recipeIngId);
      if (exists) {
        return prev.map((r) =>
          r.ingredientId === recipeIngId ? { ...r, qty: r.qty + qty } : r
        );
      }
      return [...prev, { ingredientId: recipeIngId, qty }];
    });
    setRecipeIngQty(1);
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    if (!isManagerOrOwner) return;
    const cleanName = prodName.trim();
    if (!cleanName) {
      notify('Informe o nome do produto.', 'error');
      return;
    }

    const payload = {
      name: cleanName,
      price: Math.max(0, parseFloat(prodPrice) || 0),
      employeeCost: Math.max(0, parseFloat(prodEmployeeCost) || 0),
      storeCost: Math.max(0, parseFloat(prodStoreCost) || 0),
      yieldAmount: Math.max(1, parseInt(prodYield, 10) || 1),
      categoryId: prodCategoryId || categories[0]?.id || 'cat-1',
      commissionType: prodCommissionType,
      commissionValue: Math.max(0, parseFloat(prodCommissionValue) || 0),
      description: prodDescription.trim(),
      image:
        prodImage.trim() ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&auto=format&fit=crop&q=80',
      recipe: prodRecipe
    };

    if (editingProductId) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editingProductId ? { ...p, ...payload } : p))
      );
      addLog('Produto atualizado no catálogo', cleanName);
      notify(`Produto "${cleanName}" atualizado!`);
    } else {
      const created = {
        id: `prod-${Date.now()}`,
        readyStock: 0,
        active: true,
        showOnMenu: true,
        featured: false,
        tags: [],
        ...payload
      };
      setProducts((prev) => [...prev, created]);
      addLog('Produto criado no catálogo', cleanName);
      notify(`Produto "${cleanName}" adicionado ao catálogo!`);
    }

    resetProductForm();
  };

  const handleCreateCategory = (e) => {
    e.preventDefault();
    if (!isManagerOrOwner) return;
    const clean = newCatName.trim();
    if (!clean) return;
    const created = { id: `cat-${Date.now()}`, name: clean, showOnMenu: true };
    setCategories((prev) => [...prev, created]);
    setNewCatName('');
    addLog('Categoria criada', clean);
    notify(`Categoria "${clean}" criada!`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCatalogView('products')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            catalogView === 'products'
              ? 'bg-white text-zinc-950'
              : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
          }`}
        >
          Produtos & Receitas ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setCatalogView('categories')}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            catalogView === 'categories'
              ? 'bg-white text-zinc-950'
              : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
          }`}
        >
          Categorias ({categories.length})
        </button>
      </div>

      {catalogView === 'categories' ? (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-white">Categorias do Catálogo</h2>
              <p className="text-xs text-zinc-400">
                Organize os produtos da vitrine de vendas em categorias.
                {isManagerOrOwner && ' Arraste os cards para alterar a ordem exibida nas Vendas.'}
              </p>
            </div>
          </div>

          {isManagerOrOwner && (
            <form onSubmit={handleCreateCategory} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Nome da nova categoria..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                + Criar Categoria
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {categories.map((cat, idx) => (
              <div
                key={cat.id}
                draggable={isManagerOrOwner}
                onDragStart={(e) => {
                  if (!isManagerOrOwner) return;
                  setDraggedCategoryIdx(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  if (!isManagerOrOwner) return;
                  e.preventDefault();
                  if (dragOverCategoryIdx !== idx) setDragOverCategoryIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverCategoryIdx === idx) setDragOverCategoryIdx(null);
                }}
                onDrop={(e) => {
                  if (!isManagerOrOwner) return;
                  e.preventDefault();
                  if (draggedCategoryIdx !== null && draggedCategoryIdx !== idx) {
                    const reordered = [...categories];
                    const [moved] = reordered.splice(draggedCategoryIdx, 1);
                    reordered.splice(idx, 0, moved);
                    setCategories(reordered);
                    addLog('Ordem das categorias alterada', moved.name);
                    notify('Ordem das categorias atualizada!');
                  }
                  setDraggedCategoryIdx(null);
                  setDragOverCategoryIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedCategoryIdx(null);
                  setDragOverCategoryIdx(null);
                }}
                className={`flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border p-3.5 rounded-xl text-xs transition ${
                  dragOverCategoryIdx === idx
                    ? 'border-yellow-300 bg-zinc-800/90'
                    : draggedCategoryIdx === idx
                    ? 'opacity-50 border-zinc-700'
                    : 'border-zinc-800'
                } ${isManagerOrOwner ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                  {isManagerOrOwner && (
                    <GripVertical className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                  <span className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-bold text-zinc-300 shrink-0">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    disabled={!isManagerOrOwner}
                    value={cat.name}
                    onChange={(e) =>
                      setCategories((prev) =>
                        prev.map((c) => (c.id === cat.id ? { ...c, name: e.target.value } : c))
                      )
                    }
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white font-bold"
                  />
                </div>
                {isManagerOrOwner && categories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const fallback = categories.find((c) => c.id !== cat.id)?.id || '';
                      setProducts((prev) =>
                        prev.map((p) =>
                          p.categoryId === cat.id ? { ...p, categoryId: fallback } : p
                        )
                      );
                      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
                      notify('Categoria removida.');
                    }}
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isManagerOrOwner && (
            <form
              onSubmit={handleSaveProduct}
              className="lg:col-span-5 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">
                  {editingProductId ? 'Editar Produto' : 'Novo Produto'}
                </h3>
                {editingProductId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nome do Produto</label>
                <input
                  type="text"
                  placeholder="Ex: Combo Família Hen House"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Preço de Venda ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Categoria</label>
                  <select
                    value={prodCategoryId}
                    onChange={(e) => setProdCategoryId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Custo Func. ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={prodEmployeeCost}
                    onChange={(e) => setProdEmployeeCost(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Custo Loja ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={prodStoreCost}
                    onChange={(e) => setProdStoreCost(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Rendimento (un.)</label>
                  <input
                    type="number"
                    min={1}
                    value={prodYield}
                    onChange={(e) => setProdYield(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Comissão do Produto</label>
                  <select
                    value={prodCommissionType}
                    onChange={(e) => setProdCommissionType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="default">Padrão do Cargo (%)</option>
                    <option value="variable">Porcentagem Fixa (%)</option>
                    <option value="fixed">Valor Fixo ($/un.)</option>
                  </select>
                </div>
                {prodCommissionType !== 'default' && (
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      {prodCommissionType === 'fixed' ? 'Valor ($)' : 'Porcentagem (%)'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={prodCommissionValue}
                      onChange={(e) => setProdCommissionValue(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Descrição</label>
                <input
                  type="text"
                  placeholder="Descrição exibida na vitrine..."
                  value={prodDescription}
                  onChange={(e) => setProdDescription(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Imagem (URL ou Upload PC)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="https://..."
                    value={prodImage}
                    onChange={(e) => setProdImage(e.target.value)}
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <label className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center gap-1 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>PC</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-zinc-300">Receita / Insumos Necessários</p>
                <div className="flex gap-2">
                  <select
                    value={recipeIngId}
                    onChange={(e) => setRecipeIngId(e.target.value)}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={recipeIngQty}
                    onChange={(e) => setRecipeIngQty(e.target.value)}
                    className="w-16 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-xs text-white text-center"
                  />
                  <button
                    type="button"
                    onClick={handleAddRecipeIngredient}
                    className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {prodRecipe.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {prodRecipe.map((r) => {
                      const ing = ingredients.find((i) => i.id === r.ingredientId);
                      return (
                        <span
                          key={r.ingredientId}
                          className="inline-flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200"
                        >
                          {r.qty}x {ing?.name || 'Insumo'}
                          <button
                            type="button"
                            onClick={() =>
                              setProdRecipe((prev) =>
                                prev.filter((item) => item.ingredientId !== r.ingredientId)
                              )
                            }
                            className="text-zinc-500 hover:text-red-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-extrabold text-xs cursor-pointer"
              >
                {editingProductId ? 'Salvar Alterações' : 'Cadastrar Produto'}
              </button>
            </form>
          )}

          <div
            className={`${
              isManagerOrOwner ? 'lg:col-span-7' : 'lg:col-span-12'
            } bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">
                Produtos Cadastrados ({products.length})
              </h3>
              {isManagerOrOwner && products.length > 1 && (
                <span className="text-xs text-zinc-400">
                  Arraste os itens para ordenar na vitrine de Vendas
                </span>
              )}
            </div>

            <div className="space-y-3">
              {products.map((prod, idx) => {
                const cat = categories.find((c) => c.id === prod.categoryId);
                return (
                  <div
                    key={prod.id}
                    draggable={isManagerOrOwner}
                    onDragStart={(e) => {
                      if (!isManagerOrOwner) return;
                      setDraggedProductIdx(idx);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (!isManagerOrOwner) return;
                      e.preventDefault();
                      if (dragOverProductIdx !== idx) setDragOverProductIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverProductIdx === idx) setDragOverProductIdx(null);
                    }}
                    onDrop={(e) => {
                      if (!isManagerOrOwner) return;
                      e.preventDefault();
                      if (draggedProductIdx !== null && draggedProductIdx !== idx) {
                        const reordered = [...products];
                        const [moved] = reordered.splice(draggedProductIdx, 1);
                        reordered.splice(idx, 0, moved);
                        setProducts(reordered);
                        addLog('Ordem dos produtos alterada', moved.name);
                        notify('Ordem dos produtos atualizada!');
                      }
                      setDraggedProductIdx(null);
                      setDragOverProductIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedProductIdx(null);
                      setDragOverProductIdx(null);
                    }}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-900/80 border p-3.5 rounded-xl text-xs transition ${
                      dragOverProductIdx === idx
                        ? 'border-yellow-300 bg-zinc-800/90'
                        : draggedProductIdx === idx
                        ? 'opacity-50 border-zinc-700'
                        : 'border-zinc-800'
                    } ${isManagerOrOwner ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isManagerOrOwner && (
                        <GripVertical className="w-4 h-4 text-zinc-500 shrink-0" />
                      )}
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 bg-zinc-950"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-bold text-zinc-400">
                            #{idx + 1}
                          </span>
                          <p className="font-bold text-white text-sm truncate">{prod.name}</p>
                          <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] text-zinc-300">
                            {cat?.name || 'Sem categoria'}
                          </span>
                          {!prod.active && (
                            <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                              Inativo
                            </span>
                          )}
                        </div>
                        <p className="text-yellow-300 font-extrabold mt-0.5">
                          {formatMoney(prod.price)} • Baú: {prod.readyStock || 0} un.
                        </p>
                        <p className="text-zinc-400 truncate mt-0.5">{getRecipeSummary(prod)}</p>
                      </div>
                    </div>

                    {isManagerOrOwner && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setProducts((prev) =>
                              prev.map((p) =>
                                p.id === prod.id ? { ...p, active: !p.active } : p
                              )
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                        >
                          {prod.active ? 'Desativar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEditProduct(prod)}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProducts((prev) => prev.filter((p) => p.id !== prod.id));
                            addLog('Produto removido', prod.name);
                            notify('Produto removido do catálogo.');
                          }}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ABA 6B: COMISSÕES (REPASSES, FECHAMENTO & DISCORD)
// ============================================================================
function CommissionsTab({
  sales,
  setSales,
  users,
  roles,
  settings,
  setSettings,
  currentUser,
  isManagerOrOwner,
  addLog,
  notify,
  sendDiscordWebhook
}) {
  const isSellerToStore = settings.commissionDirection === 'seller_to_store';

  const unpaidSales = useMemo(
    () => (Array.isArray(sales) ? sales.filter((s) => !s.commissionPaid) : []),
    [sales]
  );

  const groupedBySeller = useMemo(() => {
    const map = new Map();
    unpaidSales.forEach((s) => {
      const key = s.sellerId || s.sellerName;
      const prev = map.get(key) || {
        sellerId: s.sellerId,
        sellerName: s.sellerName || 'Vendedor',
        salesCount: 0,
        totalSales: 0,
        sellerCommission: 0,
        storeCommission: 0,
        employeeCost: 0,
        storeCost: 0
      };
      prev.salesCount += 1;
      prev.totalSales += Number(s.total) || 0;
      prev.sellerCommission += Number(s.sellerCommission) || 0;
      prev.storeCommission += Number(s.storeCommission) || 0;
      prev.employeeCost += Number(s.totalEmployeeCost) || 0;
      prev.storeCost += Number(s.totalStoreCost) || 0;
      map.set(key, prev);
    });
    return Array.from(map.values());
  }, [unpaidSales]);

  const getSellerTransferAmount = (item) =>
    isSellerToStore
      ? item.storeCommission + item.storeCost
      : item.sellerCommission + item.employeeCost;

  const totalPendingTransfer = useMemo(
    () => groupedBySeller.reduce((acc, g) => acc + getSellerTransferAmount(g), 0),
    [groupedBySeller, isSellerToStore]
  );

  const handleCloseCommissions = async () => {
    if (unpaidSales.length === 0) {
      notify('Não há comissões pendentes para fechar.', 'error');
      return;
    }

    const closedAt = formatDateTime(new Date().toISOString());
    const sellersLines = groupedBySeller
      .map((g) => {
        const transferVal = getSellerTransferAmount(g);
        return isSellerToStore
          ? `• ${g.sellerName}: Parte da Loja ${formatMoney(g.storeCommission)} + Custo Loja ${formatMoney(
              g.storeCost
            )} = **${formatMoney(transferVal)}** a repassar à loja (${g.salesCount} venda(s))`
          : `• ${g.sellerName}: Comissão ${formatMoney(g.sellerCommission)} + Custo ${formatMoney(
              g.employeeCost
            )} = **${formatMoney(transferVal)}** a receber (${g.salesCount} venda(s))`;
      })
      .join('\n');

    setSales((prev) => prev.map((s) => ({ ...s, commissionPaid: true })));
    addLog(
      'Fechamento de comissões realizado',
      `${isSellerToStore ? 'Funcionário → Loja' : 'Loja → Funcionário'} • Total: ${formatMoney(
        totalPendingTransfer
      )}`
    );

    const whRes = await sendDiscordWebhook(settings.webhooks?.commissions, {
      closedAt,
      directionAndUser: `${
        isSellerToStore ? 'Funcionário → Loja' : 'Loja → Funcionário'
      } • Por ${currentUser?.name || 'Gerência'}`,
      totalSummary: formatMoney(totalPendingTransfer),
      sellersList: sellersLines || 'Sem pendências'
    });

    if (whRes.sent) {
      notify('Fechamento concluído e enviado ao Discord!');
    } else {
      notify('Comissões fechadas e marcadas como pagas!');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-white">Gestão de Comissões</h2>
            <p className="text-xs text-zinc-400">
              {isSellerToStore
                ? 'O funcionário recebe a venda e repassa a comissão/parte da loja.'
                : 'A loja recebe a venda e paga a comissão/reembolso ao funcionário.'}
            </p>
          </div>

          {isManagerOrOwner && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      commissionDirection: 'store_to_seller'
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    !isSellerToStore
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Loja → Funcionário
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      commissionDirection: 'seller_to_store'
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    isSellerToStore
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Funcionário → Loja
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    commissionMode: prev.commissionMode === 'auto' ? 'manual' : 'auto'
                  }))
                }
                className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Modo: {settings.commissionMode === 'auto' ? 'Automático (na venda)' : 'Manual (fechamento)'}
              </button>

              {unpaidSales.length > 0 && (
                <button
                  type="button"
                  onClick={handleCloseCommissions}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Fechar & Quitar ({formatMoney(totalPendingTransfer)})
                </button>
              )}
            </div>
          )}
        </div>

        {groupedBySeller.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
            Nenhuma comissão pendente de fechamento no momento.
          </div>
        ) : (
          <div className="space-y-2.5">
            {groupedBySeller.map((item) => {
              const userObj = users.find((u) => u.id === item.sellerId);
              const roleObj = roles.find((r) => r.id === userObj?.roleId);
              const transferAmount = getSellerTransferAmount(item);

              return (
                <div
                  key={item.sellerId || item.sellerName}
                  className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 p-4 rounded-xl text-xs"
                >
                  <div>
                    <p className="font-bold text-white text-sm">
                      {item.sellerName}{' '}
                      {roleObj && (
                        <span className="text-xs font-normal text-zinc-400">({roleObj.name})</span>
                      )}
                    </p>
                    <p className="text-zinc-400 mt-0.5">
                      {isSellerToStore ? (
                        <>
                          {item.salesCount} venda(s) • Total vendido: {formatMoney(item.totalSales)} •
                          Parte da loja: {formatMoney(item.storeCommission)} + Custo loja:{' '}
                          {formatMoney(item.storeCost)}
                        </>
                      ) : (
                        <>
                          {item.salesCount} venda(s) • Total vendido: {formatMoney(item.totalSales)} •
                          Comissão: {formatMoney(item.sellerCommission)} + Reembolso custo:{' '}
                          {formatMoney(item.employeeCost)}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-zinc-400">
                      {isSellerToStore ? 'Total a Pagar para a Loja' : 'Total a Receber da Loja'}
                    </p>
                    <p className="text-base font-extrabold text-yellow-300">
                      {formatMoney(transferAmount)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// ABA 7: CONFIGURAÇÕES (PERFIL, EQUIPE, CARGOS, FRETES, WEBHOOKS & LOGS)
// ============================================================================
function SettingsTab({
  settings,
  setSettings,
  users,
  setUsers,
  roles,
  setRoles,
  freights,
  setFreights,
  logs,
  currentUser,
  isManagerOrOwner,
  isUniqueStoreOwner,
  onTransferOwnership,
  addLog,
  notify,
  sendDiscordWebhook
}) {
  const [subTab, setSubTab] = useState('perfil');
  const [webhookSub, setWebhookSub] = useState('sales');
  const [copiedCode, setCopiedCode] = useState(false);

  const [editingMemberId, setEditingMemberId] = useState(null);
  const [editingMemberPassword, setEditingMemberPassword] = useState('');
  const [transferTargetId, setTransferTargetId] = useState('');
  const [unlinkAfterTransfer, setUnlinkAfterTransfer] = useState(true);
  const [confirmTransferOpen, setConfirmTransferOpen] = useState(false);

  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePct, setNewRolePct] = useState(50);
  const [newRoleManager, setNewRoleManager] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [editingRoleName, setEditingRoleName] = useState('');
  const [editingRolePct, setEditingRolePct] = useState(50);
  const [editingRoleManager, setEditingRoleManager] = useState(false);
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState(null);

  const [newWebhookFieldSource, setNewWebhookFieldSource] = useState('sellerName');
  const [newWebhookFieldLabel, setNewWebhookFieldLabel] = useState('');
  const [draggedWebhookFieldIdx, setDraggedWebhookFieldIdx] = useState(null);
  const [dragOverWebhookFieldIdx, setDragOverWebhookFieldIdx] = useState(null);

  const pendingUsers = useMemo(
    () => users.filter((u) => u.status === 'pending'),
    [users]
  );
  const approvedUsers = useMemo(
    () => users.filter((u) => u.status === 'approved'),
    [users]
  );

  const isProtectedOwnerRole = (roleObj) =>
    Boolean(roleObj && (roleObj.id === 'role-owner' || roleObj.isDefault));

  const isUniqueOwnerUser = (userObj) => {
    if (!userObj) return false;
    if (typeof userObj.isUniqueOwner === 'boolean') {
      return userObj.isUniqueOwner;
    }
    if (userObj.roleId === 'role-owner') {
      const hasExplicitUniqueOwner = approvedUsers.some((u) => u.isUniqueOwner === true);
      if (!hasExplicitUniqueOwner) {
        const firstOwner = approvedUsers.find((u) => u.roleId === 'role-owner');
        return Boolean(firstOwner && firstOwner.id === userObj.id);
      }
    }
    return false;
  };

  const transferCandidates = useMemo(
    () => approvedUsers.filter((u) => u.id !== currentUser?.id),
    [approvedUsers, currentUser?.id]
  );

  useEffect(() => {
    if (!transferCandidates.some((u) => u.id === transferTargetId)) {
      setTransferTargetId(transferCandidates[0]?.id || '');
    }
  }, [transferCandidates, transferTargetId]);

  const handleConfirmOwnershipTransfer = () => {
    if (!isUniqueStoreOwner || !transferTargetId || typeof onTransferOwnership !== 'function') {
      return;
    }
    onTransferOwnership(transferTargetId, unlinkAfterTransfer);
    setConfirmTransferOpen(false);
  };

  const handleCopyStoreCode = async () => {
    const ok = await copyTextSafely(settings.storeCode || '');
    if (ok) {
      setCopiedCode(true);
      notify('Código da loja copiado!');
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleStoreLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processLocalImageFile(file, 320);
      setSettings((prev) => ({ ...prev, logoUrl: dataUrl }));
      addLog('Logo da loja atualizada', 'Arquivo enviado do PC');
      notify('Logo da loja atualizada!');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleResetTheme = () => {
    setSettings((prev) => ({
      ...prev,
      storeSubtitle: INITIAL_SETTINGS.storeSubtitle,
      theme: { ...INITIAL_SETTINGS.theme }
    }));
    addLog('Tema da loja restaurado', 'Padrão preto e branco');
    notify('Tema padrão restaurado!');
  };

  const handleApproveUser = (userId, roleId) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, status: 'approved', roleId: roleId || u.roleId } : u
      )
    );
    addLog('Acesso aprovado', target?.name || userId);
    notify(`Acesso de ${target?.name || 'usuário'} aprovado!`);
  };

  const handleApproveUserAsOwner = (userId) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const ownerRoleId = roles.find((r) => r.id === 'role-owner' || r.isDefault)?.id || 'role-owner';
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, status: 'approved', roleId: ownerRoleId, isUniqueOwner: true }
          : { ...u, isUniqueOwner: false }
      )
    );
    setSettings((prev) => ({
      ...prev,
      ownerId: userId
    }));
    addLog('Solicitação aprovada como Dono', `${target.name} (@${target.username})`);
    notify(`${target.name} aprovado e definido como Dono da loja!`);
  };

  const handleRejectUser = (userId) => {
    const target = users.find((u) => u.id === userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    addLog('Membro / solicitação removido', target?.name || userId);
    notify('Usuário removido.');
  };

  const handleToggleMemberPasswordEdit = (userObj) => {
    setEditingMemberId(userObj.id);
    setEditingMemberPassword(userObj.password || '123');
  };

  const handleSaveMemberPassword = (userId) => {
    const cleanPass = editingMemberPassword.trim();
    if (!cleanPass) {
      notify('A senha não pode ficar vazia.', 'error');
      return;
    }
    const target = users.find((u) => u.id === userId);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, password: cleanPass } : u))
    );
    setEditingMemberId(null);
    addLog('Senha de membro alterada', target?.name || userId);
    notify(`Senha de ${target?.name || 'membro'} atualizada!`);
  };

  const handleCreateRole = (e) => {
    e.preventDefault();
    if (!isManagerOrOwner) return;
    const cleanName = newRoleName.trim();
    if (!cleanName) {
      notify('Informe o nome do cargo.', 'error');
      return;
    }
    const pct = Math.max(0, Math.min(100, Number(newRolePct) || 0));
    const createdRole = {
      id: `role-${Date.now()}`,
      name: cleanName,
      commissionPct: pct,
      isManager: Boolean(newRoleManager),
      isDefault: false
    };
    setRoles((prev) => [...prev, createdRole]);
    addLog('Cargo criado', `${cleanName} (${pct}%)`);
    setNewRoleName('');
    setNewRolePct(50);
    setNewRoleManager(false);
    notify(`Cargo "${cleanName}" criado!`);
  };

  const startEditingRole = (roleObj) => {
    setEditingRoleId(roleObj.id);
    setEditingRoleName(roleObj.name);
    setEditingRolePct(roleObj.commissionPct ?? 0);
    setEditingRoleManager(Boolean(roleObj.isManager));
  };

  const handleSaveRoleEdit = (roleId) => {
    const cleanName = editingRoleName.trim();
    if (!cleanName) {
      notify('O nome do cargo não pode ficar vazio.', 'error');
      return;
    }
    const pct = Math.max(0, Math.min(100, Number(editingRolePct) || 0));
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id !== roleId) return r;
        const lockedOwner = isProtectedOwnerRole(r);
        return {
          ...r,
          name: cleanName,
          commissionPct: pct,
          isManager: lockedOwner ? true : Boolean(editingRoleManager)
        };
      })
    );
    setEditingRoleId(null);
    addLog('Cargo editado', `${cleanName} (${pct}%)`);
    notify(`Cargo "${cleanName}" atualizado!`);
  };

  const handleDeleteRole = (roleId) => {
    const fallbackRole = roles.find((r) => r.id !== roleId && !r.isManager) || roles[0];
    setUsers((prev) =>
      prev.map((u) => (u.roleId === roleId ? { ...u, roleId: fallbackRole.id } : u))
    );
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
    setConfirmDeleteRoleId(null);
    addLog('Cargo removido', roleId);
    notify('Cargo removido.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-3 flex flex-wrap items-center gap-2">
        {[
          { id: 'perfil', label: 'Perfil' },
          { id: 'equipe', label: `Equipe${pendingUsers.length > 0 ? ` (${pendingUsers.length})` : ''}` },
          { id: 'cargos', label: 'Cargos' },
          { id: 'fretes', label: 'Fretes' },
          { id: 'webhooks', label: 'Webhooks' },
          { id: 'logs', label: 'Logs de Auditoria' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:text-white hover:bg-zinc-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'perfil' && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-white">Perfil da Loja</h3>
            <p className="text-xs text-zinc-400">
              Identidade visual, código de vinculação, textos e cores do sistema.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center gap-3.5">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.storeName}
                  className="w-14 h-14 rounded-2xl object-cover border border-zinc-700"
                />
              ) : (
                <HenHouseLogo className="w-14 h-14 rounded-2xl" />
              )}
              <div>
                <p className="text-sm font-bold text-white">{settings.storeName}</p>
                <p className="text-xs text-zinc-400">
                  Logo oficial exibida no cabeçalho da loja
                </p>
              </div>
            </div>

            {isManagerOrOwner && (
              <div className="flex items-center gap-2">
                <label className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Enviar logo do PC</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleStoreLogoUpload}
                    className="hidden"
                  />
                </label>
                {settings.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, logoUrl: '' }))}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    Remover
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nome da Loja</label>
              <input
                type="text"
                disabled={!isManagerOrOwner}
                value={settings.storeName || ''}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, storeName: e.target.value }))
                }
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Código da Loja (Identificador)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={settings.storeCode || ''}
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-zinc-300"
                />
                <button
                  type="button"
                  onClick={handleCopyStoreCode}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          </div>

          {isUniqueStoreOwner && (
            <div className="pt-5 border-t border-zinc-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-white">
                    Personalização Completa da Loja (Proprietário)
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Customize textos, fundo geral, painéis, cabeçalho, bordas e cores de todo o sistema da loja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetTheme}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-700 hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Restaurar tema padrão
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Subtítulo / Slogan da Loja (Topo)
                  </label>
                  <input
                    type="text"
                    value={settings.storeSubtitle ?? INITIAL_SETTINGS.storeSubtitle}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, storeSubtitle: e.target.value }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { key: 'accentColor', label: 'Cor Principal / Botões', fallback: '#f4f4f5' },
                  { key: 'accentTextColor', label: 'Texto dos Botões', fallback: '#09090b' },
                  { key: 'borderColor', label: 'Cor das Bordas', fallback: '#27272a' },
                  { key: 'textColor', label: 'Cor do Texto Principal', fallback: '#fafafa' },
                  { key: 'mutedTextColor', label: 'Cor do Texto Secundário', fallback: '#a1a1aa' }
                ].map((item) => {
                  const currentHex = settings.theme?.[item.key] || item.fallback;
                  return (
                    <div
                      key={item.key}
                      className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3 space-y-2"
                    >
                      <label className="block text-xs font-semibold text-zinc-200">
                        {item.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={currentHex}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              theme: {
                                ...(prev.theme || {}),
                                [item.key]: e.target.value
                              }
                            }))
                          }
                          className="w-10 h-9 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={currentHex}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              theme: {
                                ...(prev.theme || {}),
                                [item.key]: e.target.value
                              }
                            }))
                          }
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'equipe' && (
        <div className="space-y-6">
          {pendingUsers.length > 0 && (
            <div className="bg-[#14161b] border border-amber-500/40 rounded-2xl p-6 space-y-3">
              <h3 className="text-base font-bold text-amber-300">
                Solicitações Pendentes ({pendingUsers.length})
              </h3>
              <div className="space-y-2.5">
                {pendingUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-xl text-xs"
                  >
                    <div>
                      <p className="font-bold text-white text-sm">{u.name}</p>
                      <p className="text-zinc-400">@{u.username}</p>
                    </div>
                    {isManagerOrOwner && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {isUniqueStoreOwner && (
                          <button
                            type="button"
                            onClick={() => handleApproveUserAsOwner(u.id)}
                            className="px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-extrabold cursor-pointer"
                          >
                            Aprovar como Dono
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleApproveUser(u.id, 'role-staff')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Aprovar como Funcionário
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectUser(u.id)}
                          className="px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-bold cursor-pointer"
                        >
                          Recusar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold text-white">
              Membros Ativos ({approvedUsers.length})
            </h3>
            <div className="space-y-2.5">
              {approvedUsers.map((u) => {
                const roleObj = roles.find((r) => r.id === u.roleId) || roles[0];
                const isEditingPass = editingMemberId === u.id;
                const lockedMemberRole = isUniqueOwnerUser(u);

                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 p-3.5 rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          u.avatar ||
                          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                        }
                        alt={u.name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-white text-sm">{u.name}</p>
                          {lockedMemberRole && (
                            <span className="px-2 py-0.5 rounded bg-yellow-400/20 text-yellow-200 border border-yellow-400/40 text-[10px] font-bold">
                              Dono
                            </span>
                          )}
                        </div>
                        <p className="text-zinc-400">
                          @{u.username} • {roleObj?.name || 'Cargo'} ({roleObj?.commissionPct ?? 0}%)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {isManagerOrOwner && (
                        <select
                          disabled={lockedMemberRole}
                          value={u.roleId}
                          onChange={(e) => {
                            if (lockedMemberRole) return;
                            const nextRoleId = e.target.value;
                            setUsers((prev) =>
                              prev.map((item) =>
                                item.id === u.id ? { ...item, roleId: nextRoleId } : item
                              )
                            );
                            addLog('Cargo atualizado', `${u.name}`);
                          }}
                          className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {isManagerOrOwner && (
                        <>
                          {isEditingPass ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingMemberPassword}
                                onChange={(e) => setEditingMemberPassword(e.target.value)}
                                className="w-24 bg-zinc-950 border border-orange-500 rounded-lg px-2 py-1 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveMemberPassword(u.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                              >
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                              >
                                X
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleMemberPasswordEdit(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                            >
                              Senha
                            </button>
                          )}
                        </>
                      )}

                      {isManagerOrOwner && u.id !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => handleRejectUser(u.id)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          title="Remover membro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isUniqueStoreOwner && (
            <div className="bg-[#14161b] border border-yellow-400/30 rounded-2xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Transferir Posse da Loja & Desvinculação
                </h3>
                <p className="text-xs text-zinc-400">
                  Passe a posse principal da loja para outro membro ativo e escolha se deseja se desvincular da loja.
                </p>
              </div>

              {transferCandidates.length === 0 ? (
                <p className="text-xs text-zinc-500 bg-zinc-900/70 border border-zinc-800 rounded-xl p-3.5">
                  Cadastre ou aprove outro membro ativo na equipe para transferir a posse da loja.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-xs text-zinc-400 mb-1">Novo Dono da Loja</label>
                    <select
                      value={transferTargetId}
                      onChange={(e) => setTransferTargetId(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                    >
                      {transferCandidates.map((u) => {
                        const rObj = roles.find((r) => r.id === u.roleId);
                        return (
                          <option key={u.id} value={u.id}>
                            {u.name} (@{u.username} • {rObj?.name || 'Membro'})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="sm:col-span-4 flex items-center pb-2">
                    <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={unlinkAfterTransfer}
                        onChange={(e) => setUnlinkAfterTransfer(e.target.checked)}
                        className="accent-yellow-300"
                      />
                      <span>Desvincular minha conta da loja</span>
                    </label>
                  </div>

                  <div className="sm:col-span-3">
                    {!confirmTransferOpen ? (
                      <button
                        type="button"
                        onClick={() => setConfirmTransferOpen(true)}
                        className="w-full py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold cursor-pointer"
                      >
                        Transferir Posse
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleConfirmOwnershipTransfer}
                          className="flex-1 py-2 px-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-extrabold cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTransferOpen(false)}
                          className="py-2 px-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'cargos' && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-white">Cargos & Comissões</h3>
            <p className="text-xs text-zinc-400">
              Defina cargos, percentuais de comissão padrão e permissões de gerência.
            </p>
          </div>

          {isManagerOrOwner && (
            <form onSubmit={handleCreateRole} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label className="block text-xs text-zinc-400 mb-1">Nome do Cargo</label>
                <input
                  type="text"
                  placeholder="Ex: Supervisor"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs text-zinc-400 mb-1">Comissão Padrão (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newRolePct}
                  onChange={(e) => setNewRolePct(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-3 flex items-center pb-2">
                <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRoleManager}
                    onChange={(e) => setNewRoleManager(e.target.checked)}
                    className="accent-white"
                  />
                  <span>Permissão de Gerência</span>
                </label>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  + Criar Cargo
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {roles.map((r) => {
              const isEditing = editingRoleId === r.id;
              const isOwnerLocked = isProtectedOwnerRole(r);
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 p-3.5 rounded-xl text-xs"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingRoleName}
                        onChange={(e) => setEditingRoleName(e.target.value)}
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editingRolePct}
                        onChange={(e) => setEditingRolePct(e.target.value)}
                        className="w-20 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      {!isOwnerLocked && (
                        <label className="flex items-center gap-1.5 text-xs text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingRoleManager}
                            onChange={(e) => setEditingRoleManager(e.target.checked)}
                            className="accent-white"
                          />
                          <span>Gerência</span>
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveRoleEdit(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRoleId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="font-bold text-white text-sm">
                          {r.name}{' '}
                          <span className="text-yellow-300 font-extrabold">
                            ({r.commissionPct ?? 0}%)
                          </span>
                        </p>
                        <p className="text-zinc-400">
                          {r.isManager ? 'Acesso gerencial' : 'Acesso operacional'}
                        </p>
                      </div>

                      {isManagerOrOwner && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditingRole(r)}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                          >
                            Editar
                          </button>
                          {!isOwnerLocked && roles.length > 1 && (
                            confirmDeleteRoleId === r.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRole(r.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRoleId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                                >
                                  X
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRoleId(r.id)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'fretes' && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Tabela de Fretes</h3>
            <p className="text-xs text-zinc-400">
              Configure os valores de entrega disponíveis no carrinho de vendas.
            </p>
          </div>

          <div className="space-y-2.5">
            {freights.map((fr) => (
              <div
                key={fr.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 p-3.5 rounded-xl text-xs"
              >
                <input
                  type="text"
                  disabled={!isManagerOrOwner}
                  value={fr.name}
                  onChange={(e) =>
                    setFreights((prev) =>
                      prev.map((item) =>
                        item.id === fr.id ? { ...item, name: e.target.value } : item
                      )
                    )
                  }
                  className="flex-1 min-w-[160px] bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white font-bold"
                />
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  disabled={!isManagerOrOwner}
                  value={fr.price}
                  onChange={(e) =>
                    setFreights((prev) =>
                      prev.map((item) =>
                        item.id === fr.id
                          ? { ...item, price: Math.max(0, parseFloat(e.target.value) || 0) }
                          : item
                      )
                    )
                  }
                  className="w-28 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-yellow-300 font-extrabold"
                />
                {isManagerOrOwner && freights.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setFreights((prev) => prev.filter((item) => item.id !== fr.id))}
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {isManagerOrOwner && (
            <button
              type="button"
              onClick={() =>
                setFreights((prev) => [
                  ...prev,
                  { id: `fr-${Date.now()}`, name: 'Nova Entrega', price: 150 }
                ])
              }
              className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              + Adicionar Opção de Frete
            </button>
          )}
        </div>
      )}

      {subTab === 'webhooks' && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-white">Webhooks do Discord</h3>
              <p className="text-xs text-zinc-400">
                Envie notificações automáticas completas com nome personalizado e logo da empresa.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {['sales', 'stock', 'supplies', 'commissions'].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWebhookSub(id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    webhookSub === id
                      ? 'bg-white text-zinc-950'
                      : 'bg-zinc-900 text-zinc-300 hover:text-white'
                  }`}
                >
                  {id === 'sales'
                    ? 'Vendas'
                    : id === 'stock'
                    ? 'Estoque'
                    : id === 'supplies'
                    ? 'Pedidos'
                    : 'Comissões'}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const defaultWh = INITIAL_SETTINGS.webhooks[webhookSub] || INITIAL_SETTINGS.webhooks.sales;
            const siteBrandName = settings.storeName || INITIAL_SETTINGS.storeName;
            const defaultWebhookUsername =
              defaultWh.username && defaultWh.username.includes('•')
                ? `${siteBrandName} • ${defaultWh.username.split('•')[1].trim()}`
                : siteBrandName;
            const currentWh = {
              ...defaultWh,
              ...(settings.webhooks?.[webhookSub] || {}),
              username:
                settings.webhooks?.[webhookSub]?.username !== undefined
                  ? settings.webhooks[webhookSub].username
                  : defaultWebhookUsername,
              avatarUrl:
                settings.webhooks?.[webhookSub]?.avatarUrl !== undefined
                  ? settings.webhooks[webhookSub].avatarUrl
                  : '',
              description:
                settings.webhooks?.[webhookSub]?.description !== undefined
                  ? settings.webhooks[webhookSub].description
                  : '',
              fields: Array.isArray(settings.webhooks?.[webhookSub]?.fields)
                ? settings.webhooks[webhookSub].fields
                : defaultWh.fields
            };

            const fieldLabelsMap = {
              sellerName: 'Vendedor',
              clientName: 'Cliente',
              total: 'Total a Cobrar',
              subtotal: 'Subtotal',
              discountInfo: 'Desconto (%) e Valor',
              freightInfo: 'Frete e Valor',
              costsSummary: 'Custo Funcionário / Loja',
              commissionsSummary: 'Comissão Funcionário / Loja',
              itemsList: 'Lista de Itens Vendidos',
              movementType: 'Tipo de Movimentação',
              userName: 'Responsável',
              ingredientName: 'Insumo / Item',
              quantity: 'Quantidade',
              newBalance: 'Saldo Atual',
              dateTime: 'Data e Hora',
              reason: 'Motivo / Observação',
              requesterName: 'Solicitante',
              supplierName: 'Fornecedor',
              estimatedCost: 'Custo Estimado',
              orderedProducts: 'Produtos Encomendados',
              ingredientsList: 'Insumos Calculados',
              closedAt: 'Data e Hora do Fechamento',
              directionAndUser: 'Direção & Responsável',
              totalSummary: 'Valor Total Geral',
              sellersList: 'Lista por Funcionário'
            };

            const availableSourcesByCategory = {
              sales: [
                'sellerName',
                'clientName',
                'total',
                'subtotal',
                'discountInfo',
                'freightInfo',
                'costsSummary',
                'commissionsSummary',
                'itemsList',
                'dateTime'
              ],
              stock: [
                'movementType',
                'userName',
                'ingredientName',
                'quantity',
                'newBalance',
                'dateTime',
                'reason'
              ],
              supplies: [
                'requesterName',
                'supplierName',
                'estimatedCost',
                'dateTime',
                'orderedProducts',
                'ingredientsList'
              ],
              commissions: [
                'closedAt',
                'directionAndUser',
                'totalSummary',
                'sellersList',
                'dateTime'
              ]
            };

            const categorySources =
              availableSourcesByCategory[webhookSub] || Object.keys(fieldLabelsMap);
            const selectedAddSource = categorySources.includes(newWebhookFieldSource)
              ? newWebhookFieldSource
              : categorySources[0];

            return (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">URL do Webhook</label>
                  <input
                    type="text"
                    placeholder="https://discord.com/api/webhooks/..."
                    value={currentWh.url || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        webhooks: {
                          ...prev.webhooks,
                          [webhookSub]: { ...currentWh, url: e.target.value }
                        }
                      }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Nome do Webhook no Discord
                    </label>
                    <input
                      type="text"
                      placeholder={`${siteBrandName} • Notificações`}
                      value={currentWh.username || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: { ...currentWh, username: e.target.value }
                          }
                        }))
                      }
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      URL da Logo da Empresa (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="https://.../logo.png"
                      value={currentWh.avatarUrl || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: { ...currentWh, avatarUrl: e.target.value }
                          }
                        }))
                      }
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-zinc-400 mb-1">Título do Embed</label>
                    <input
                      type="text"
                      value={currentWh.title || ''}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: { ...currentWh, title: e.target.value }
                          }
                        }))
                      }
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Cor da Barra</label>
                    <input
                      type="color"
                      value={currentWh.color || '#ea580c'}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: { ...currentWh, color: e.target.value }
                          }
                        }))
                      }
                      className="w-full h-9 bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                      Campos do Embed ({currentWh.fields.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: {
                              ...currentWh,
                              title: defaultWh.title,
                              description: '',
                              color: defaultWh.color,
                              fields: [...defaultWh.fields]
                            }
                          }
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                    >
                      Restaurar padrão
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 bg-zinc-950/70 border border-zinc-800/80 p-2.5 rounded-xl">
                    <select
                      value={selectedAddSource}
                      onChange={(e) => {
                        setNewWebhookFieldSource(e.target.value);
                        setNewWebhookFieldLabel(fieldLabelsMap[e.target.value] || '');
                      }}
                      className="sm:w-52 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {categorySources.map((src) => (
                        <option key={src} value={src}>
                          {fieldLabelsMap[src] || src}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder={`Título no embed`}
                      value={newWebhookFieldLabel}
                      onChange={(e) => setNewWebhookFieldLabel(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const labelToUse =
                          newWebhookFieldLabel.trim() ||
                          fieldLabelsMap[selectedAddSource] ||
                          selectedAddSource;
                        const nextFields = [
                          ...currentWh.fields,
                          {
                            id: `wf-${Date.now()}`,
                            name: labelToUse,
                            source: selectedAddSource,
                            inline: true
                          }
                        ];
                        setSettings((prev) => ({
                          ...prev,
                          webhooks: {
                            ...prev.webhooks,
                            [webhookSub]: { ...currentWh, fields: nextFields }
                          }
                        }));
                        setNewWebhookFieldLabel('');
                        notify('Campo adicionado ao webhook!');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      + Adicionar Campo
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentWh.fields.map((fld, idx) => (
                      <div
                        key={fld.id || `${fld.source}-${idx}`}
                        draggable
                        onDragStart={(e) => {
                          setDraggedWebhookFieldIdx(idx);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverWebhookFieldIdx(idx);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (
                            draggedWebhookFieldIdx !== null &&
                            draggedWebhookFieldIdx !== idx
                          ) {
                            const reordered = [...currentWh.fields];
                            const [movedItem] = reordered.splice(draggedWebhookFieldIdx, 1);
                            reordered.splice(idx, 0, movedItem);
                            setSettings((prev) => ({
                              ...prev,
                              webhooks: {
                                ...prev.webhooks,
                                [webhookSub]: { ...currentWh, fields: reordered }
                              }
                            }));
                          }
                          setDraggedWebhookFieldIdx(null);
                          setDragOverWebhookFieldIdx(null);
                        }}
                        className={`flex items-center justify-between gap-2 bg-zinc-950/90 border rounded-lg px-3 py-2 text-xs ${
                          dragOverWebhookFieldIdx === idx
                            ? 'border-yellow-300'
                            : 'border-zinc-800'
                        }`}
                      >
                        <input
                          type="text"
                          value={fld.name}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            const nextFields = currentWh.fields.map((item, itemIdx) =>
                              itemIdx === idx ? { ...item, name: nextName } : item
                            );
                            setSettings((prev) => ({
                              ...prev,
                              webhooks: {
                                ...prev.webhooks,
                                [webhookSub]: { ...currentWh, fields: nextFields }
                              }
                            }));
                          }}
                          className="flex-1 bg-transparent font-bold text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextFields = currentWh.fields.filter(
                              (_, itemIdx) => itemIdx !== idx
                            );
                            setSettings((prev) => ({
                              ...prev,
                              webhooks: {
                                ...prev.webhooks,
                                [webhookSub]: { ...currentWh, fields: nextFields }
                              }
                            }));
                          }}
                          className="p-1 rounded text-zinc-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await sendDiscordWebhook(currentWh, {
                        sellerName: currentUser?.name || 'Vendedor',
                        clientName: 'Cliente Teste',
                        total: formatMoney(120),
                        subtotal: formatMoney(120),
                        discountInfo: '0% ($ 0,00)',
                        freightInfo: 'Sem frete ($ 0,00)',
                        costsSummary: `Func: ${formatMoney(25)} / Loja: ${formatMoney(15)}`,
                        commissionsSummary: `Func: ${formatMoney(40)} / Loja: ${formatMoney(40)}`,
                        itemsList: '• 1x Balde Hen House Crocante ($ 120,00)',
                        movementType: 'Teste de Conexão',
                        userName: currentUser?.name || 'Sistema',
                        ingredientName: 'Insumo Teste',
                        quantity: '+1 un.',
                        newBalance: '10 un.',
                        dateTime: formatDateTime(new Date().toISOString()),
                        reason: 'Teste manual de webhook',
                        requesterName: currentUser?.name || 'Sistema',
                        supplierName: 'Fornecedor Teste',
                        estimatedCost: formatMoney(50),
                        orderedProducts: '1x Produto Teste',
                        ingredientsList: '• Insumo Teste: 1 un.',
                        closedAt: formatDateTime(new Date().toISOString()),
                        directionAndUser: 'Loja → Vendedor',
                        totalSummary: formatMoney(100),
                        sellersList: '• Funcionário Teste: $ 100,00'
                      });
                      if (res.sent) {
                        notify('Webhook de teste enviado para o Discord!');
                      } else {
                        notify('Verifique a URL do Webhook e tente novamente.', 'error');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-yellow-300" /> Enviar Teste ao Discord
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {subTab === 'logs' && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold text-white">Logs de Auditoria ({logs.length})</h3>
          {logs.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhum evento registrado ainda.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/80 border border-zinc-800/80 p-3 rounded-xl text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{entry.action}</span>
                    {entry.details && <span className="text-zinc-400"> — {entry.details}</span>}
                  </div>
                  <span className="text-zinc-500">
                    {entry.by} • {formatDateTime(entry.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ABA 1: VENDAS (PDV, CARRINHO, CUSTOS/COMISSÕES & PREPARO DE RECEITAS)
// ============================================================================
function SalesTab({
  categories,
  products,
  setProducts,
  ingredients,
  setIngredients,
  freights,
  settings,
  currentUser,
  currentRole,
  onRegisterSale,
  notify,
  sendDiscordWebhook
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [cart, setCart] = useState([]);
  const [clientName, setClientName] = useState('');
  const [selectedFreightId, setSelectedFreightId] = useState('none');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [step, setStep] = useState('cart');
  const [recipePopupProductId, setRecipePopupProductId] = useState(null);
  const [expandedPreRecipes, setExpandedPreRecipes] = useState({});
  const [completedPrepProducts, setCompletedPrepProducts] = useState({});
  const [productAddQtyMap, setProductAddQtyMap] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.showOnMenu !== false),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (
        searchQuery.trim() &&
        !p.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) &&
        !(p.description || '').toLowerCase().includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategoryId, searchQuery]);

  const reservedByCartIngredients = useMemo(() => {
    const map = new Map();
    const addReq = (ingId, qty, visited = new Set()) => {
      const ing = ingredients.find((i) => i.id === ingId);
      if (!ing) return;
      if (ing.isPreRecipe && Array.isArray(ing.recipe) && ing.recipe.length > 0 && !visited.has(ing.id)) {
        const yieldPerBatch = Math.max(1, Number(ing.yieldAmount) || 1);
        const batches = Math.ceil(Math.max(0, qty) / yieldPerBatch);
        const nextVisited = new Set(visited);
        nextVisited.add(ing.id);
        ing.recipe.forEach((sub) => addReq(sub.ingredientId, (Number(sub.qty) || 0) * batches, nextVisited));
        return;
      }
      map.set(ing.id, (map.get(ing.id) || 0) + (Number(qty) || 0));
    };

    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod || !prod.recipe || prod.recipe.length === 0) return;
      const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
      const fromChest = Math.min(item.qty, Math.max(0, Number(item.useFromChestQty) || 0), readyAvail);
      const toCraft = Math.max(0, item.qty - fromChest);
      if (toCraft <= 0) return;
      const batches = Math.ceil(toCraft / Math.max(1, Number(prod.yieldAmount) || 1));
      prod.recipe.forEach((r) => addReq(r.ingredientId, (Number(r.qty) || 0) * batches));
    });

    return map;
  }, [cart, products, ingredients]);

  const calculateMaxProducibleUnits = (prod, extraReservedMap = new Map()) => {
    if (!prod?.recipe || prod.recipe.length === 0) return 99;
    const yieldAmount = Math.max(1, Number(prod.yieldAmount) || 1);

    const canCraftBatches = (batches) => {
      const neededBase = new Map();
      const collect = (ingId, rawQty, visited = new Set()) => {
        const ing = ingredients.find((i) => i.id === ingId);
        if (!ing) return;
        if (ing.isPreRecipe && Array.isArray(ing.recipe) && ing.recipe.length > 0 && !visited.has(ing.id)) {
          const preStock = Math.max(0, Number(ing.stock) || 0);
          const preNeeded = Math.max(0, rawQty - preStock);
          if (preNeeded <= 0) return;
          const preYield = Math.max(1, Number(ing.yieldAmount) || 1);
          const preBatches = Math.ceil(preNeeded / preYield);
          const nextVisited = new Set(visited);
          nextVisited.add(ing.id);
          ing.recipe.forEach((sub) => collect(sub.ingredientId, (Number(sub.qty) || 0) * preBatches, nextVisited));
          return;
        }
        neededBase.set(ing.id, (neededBase.get(ing.id) || 0) + rawQty);
      };

      prod.recipe.forEach((r) => collect(r.ingredientId, (Number(r.qty) || 0) * batches));

      for (const [ingId, reqQty] of neededBase.entries()) {
        const ing = ingredients.find((i) => i.id === ingId);
        const avail = Math.max(0, (Number(ing?.stock) || 0) - (extraReservedMap.get(ingId) || 0));
        if (avail < reqQty) return false;
      }
      return true;
    };

    let maxBatches = 0;
    for (let b = 1; b <= 200; b += 1) {
      if (canCraftBatches(b)) {
        maxBatches = b;
      } else {
        break;
      }
    }
    return maxBatches * yieldAmount;
  };

  const addToCart = (prod, customQty = 1) => {
    const qtyToAdd = Math.max(1, Math.min(9999, parseInt(customQty, 10) || 1));
    const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        const nextQty = existing.qty + qtyToAdd;
        return prev.map((i) =>
          i.productId === prod.id
            ? {
                ...i,
                qty: nextQty,
                useFromChestQty: Math.min(nextQty, readyAvail, (i.useFromChestQty ?? 0) + qtyToAdd)
              }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          price: Number(prod.price) || 0,
          qty: qtyToAdd,
          useFromChestQty: Math.min(qtyToAdd, readyAvail),
          allowDiscount: true
        }
      ];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          const prod = products.find((p) => p.id === productId);
          const readyAvail = Math.max(0, Number(prod?.readyStock) || 0);
          return {
            ...item,
            qty: nextQty,
            useFromChestQty: Math.min(nextQty, readyAvail, item.useFromChestQty || 0)
          };
        })
        .filter(Boolean)
    );
  };

  const setCartItemQtyExact = (productId, rawValue) => {
    const parsed = parseInt(rawValue, 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const clamped = Math.min(9999, parsed);
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const prod = products.find((p) => p.id === productId);
        const readyAvail = Math.max(0, Number(prod?.readyStock) || 0);
        return {
          ...item,
          qty: clamped,
          useFromChestQty: Math.min(clamped, readyAvail, item.useFromChestQty || 0)
        };
      })
    );
  };

  const updateCartChestQty = (productId, rawVal) => {
    const parsed = Math.max(0, parseInt(rawVal, 10) || 0);
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const prod = products.find((p) => p.id === productId);
        const readyAvail = Math.max(0, Number(prod?.readyStock) || 0);
        return {
          ...item,
          useFromChestQty: Math.min(item.qty, readyAvail, parsed)
        };
      })
    );
  };

  const toggleCartItemDiscount = (productId) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, allowDiscount: item.allowDiscount === false ? true : false }
          : item
      )
    );
  };

  const clampedDiscountPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));

  const { subtotal, discountAmount, freightPrice, total, selectedFreight } = useMemo(() => {
    const sub = cart.reduce((acc, item) => acc + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
    const discountableSub = cart.reduce((acc, item) => {
      if (item.allowDiscount === false) return acc;
      return acc + (Number(item.price) || 0) * (Number(item.qty) || 0);
    }, 0);
    const discAmt = discountableSub * (clampedDiscountPct / 100);
    const frObj =
      selectedFreightId === 'none'
        ? null
        : freights.find((f) => f.id === selectedFreightId) || null;
    const frPrice = frObj ? Number(frObj.price) || 0 : 0;
    const finalTotal = Math.max(0, sub - discAmt + frPrice);

    return {
      subtotal: sub,
      discountAmount: discAmt,
      freightPrice: frPrice,
      total: finalTotal,
      selectedFreight: frObj
    };
  }, [cart, clampedDiscountPct, selectedFreightId, freights]);

  const liveSaleFinancials = useMemo(() => {
    const discountableSub = cart.reduce((acc, item) => {
      if (item.allowDiscount === false) return acc;
      return acc + (Number(item.price) || 0) * (Number(item.qty) || 0);
    }, 0);
    const discountFactor =
      discountableSub > 0 ? Math.max(0, (discountableSub - discountAmount) / discountableSub) : 1;

    let totalEmployeeCost = 0;
    let totalStoreCost = 0;
    let sellerCommission = 0;
    const rolePct = Math.max(0, Math.min(100, Number(currentRole?.commissionPct) || 0)) / 100;

    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const qty = Math.max(0, Number(item.qty) || 0);
      const unitPrice = Number(item.price) || 0;
      const empCostPerUnit = Number(prod?.employeeCost) || 0;
      const storeCostPerUnit = Number(prod?.storeCost) || 0;

      totalEmployeeCost += empCostPerUnit * qty;
      totalStoreCost += storeCostPerUnit * qty;

      const lineGross = unitPrice * qty;
      const lineNet = item.allowDiscount === false ? lineGross : lineGross * discountFactor;

      if (prod?.commissionType === 'fixed') {
        sellerCommission += (Number(prod.commissionValue) || 0) * qty;
      } else if (prod?.commissionType === 'variable') {
        const customPct = Math.max(0, Math.min(100, Number(prod.commissionValue) || 0)) / 100;
        sellerCommission += lineNet * customPct;
      } else {
        sellerCommission += lineNet * rolePct;
      }
    });

    const netAfterCostsAndSeller = Math.max(0, total - totalEmployeeCost - totalStoreCost - sellerCommission);
    const storeCommission = netAfterCostsAndSeller;

    return {
      totalEmployeeCost,
      totalStoreCost,
      sellerCommission,
      storeCommission
    };
  }, [cart, products, discountAmount, total, currentRole]);

  const prepBreakdown = useMemo(() => {
    const groupedProductsMap = new Map();

    const buildPreRecipeTree = (ingId, neededQty, pathSet = new Set()) => {
      const ing = ingredients.find((i) => i.id === ingId);
      if (!ing || !ing.isPreRecipe || pathSet.has(ing.id)) return null;

      const yieldPerBatch = Math.max(1, Number(ing.yieldAmount) || 1);
      const cleanNeeded = Math.max(1, neededQty);
      const stockAvail = Math.max(0, Number(ing.stock) || 0);
      const netNeededFromCraft = Math.max(0, cleanNeeded - stockAvail);
      const batchesNeeded = netNeededFromCraft > 0 ? Math.ceil(netNeededFromCraft / yieldPerBatch) : 0;
      const totalProduced = batchesNeeded * yieldPerBatch;

      const nextPath = new Set(pathSet);
      nextPath.add(ing.id);

      const subIngredients = (ing.recipe || []).map((sub) => {
        const subIng = ingredients.find((i) => i.id === sub.ingredientId);
        const qtyPerBatch = Number(sub.qty) || 0;
        const totalForOrder = qtyPerBatch * batchesNeeded;
        const subStock = Number(subIng?.stock) || 0;
        const missingStock = Math.max(0, totalForOrder - subStock);
        const childTree = subIng?.isPreRecipe
          ? buildPreRecipeTree(subIng.id, totalForOrder, nextPath)
          : null;

        return {
          ingredientId: sub.ingredientId,
          name: subIng?.name || 'Insumo',
          qtyPerBatch,
          totalForOrder,
          stock: subStock,
          missingStock,
          isPreRecipe: Boolean(subIng?.isPreRecipe),
          childTree
        };
      });

      return {
        ingredientId: ing.id,
        name: ing.name,
        yieldPerBatch,
        batchesNeeded,
        neededQty: cleanNeeded,
        netNeededFromCraft,
        totalProduced,
        stock: stockAvail,
        subIngredients
      };
    };

    const mergePreRecipeTree = (target, incoming) => {
      if (!target) return incoming;
      if (!incoming) return target;
      const yieldPerBatch = Math.max(1, Number(target.yieldPerBatch || incoming.yieldPerBatch) || 1);
      const nextNeeded = (Number(target.neededQty) || 0) + (Number(incoming.neededQty) || 0);
      const nextBatches = Math.ceil(Math.max(1, nextNeeded) / yieldPerBatch);
      const nextProduced = nextBatches * yieldPerBatch;

      const mergedSubs = (target.subIngredients || []).map((sub) => {
        const matchSub = (incoming.subIngredients || []).find(
          (s) => s.ingredientId === sub.ingredientId
        );
        const nextSubTotal =
          (Number(sub.totalForOrder) || 0) + (Number(matchSub?.totalForOrder) || 0);
        const nextChild =
          sub.childTree || matchSub?.childTree
            ? mergePreRecipeTree(sub.childTree, matchSub?.childTree)
            : null;
        return {
          ...sub,
          totalForOrder: nextSubTotal,
          childTree: nextChild
        };
      });

      return {
        ...target,
        neededQty: nextNeeded,
        batchesNeeded: nextBatches,
        totalProduced: nextProduced,
        subIngredients: mergedSubs
      };
    };

    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) return;
      const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
      const fromChest = Math.min(item.qty, Math.max(0, Number(item.useFromChestQty) || 0), readyAvail);
      const toCraft = Math.max(0, item.qty - fromChest);
      const hasRecipe = Array.isArray(prod.recipe) && prod.recipe.length > 0;
      if (!hasRecipe) return;

      const yieldPerBatch = Math.max(1, Number(prod.yieldAmount) || 1);
      const itemBatches = toCraft > 0 ? Math.ceil(toCraft / yieldPerBatch) : 0;

      const existingGroup = groupedProductsMap.get(prod.id);
      const qtyOrdered = (existingGroup?.qtyOrdered || 0) + item.qty;
      const totalFromChest = (existingGroup?.fromChest || 0) + fromChest;
      const totalToCraft = (existingGroup?.toCraft || 0) + toCraft;
      const batchesNeeded = totalToCraft > 0 ? Math.ceil(totalToCraft / yieldPerBatch) : 0;
      const totalProduced = batchesNeeded * yieldPerBatch;
      const needsStockPrep = totalToCraft > 0;

      const rowsMap = new Map();
      (existingGroup?.recipeRows || []).forEach((r) => {
        rowsMap.set(r.ingredientId, { ...r });
      });

      const preMap = new Map();
      (existingGroup?.preRecipes || []).forEach((pr) => {
        preMap.set(pr.ingredientId, { ...pr });
      });

      prod.recipe.forEach((r) => {
        const ing = ingredients.find((i) => i.id === r.ingredientId);
        const qtyPerBatch = Number(r.qty) || 0;
        const totalForOrder = qtyPerBatch * itemBatches;
        const effectivePreNeed = totalForOrder > 0 ? totalForOrder : qtyPerBatch;
        const prevRow = rowsMap.get(r.ingredientId);

        rowsMap.set(r.ingredientId, {
          ingredientId: r.ingredientId,
          name: ing?.name || 'Insumo',
          qtyPerBatch,
          totalForOrder: (prevRow?.totalForOrder || 0) + totalForOrder,
          stock: Number(ing?.stock) || 0,
          isPreRecipe: Boolean(ing?.isPreRecipe)
        });

        if (ing?.isPreRecipe && (totalForOrder > 0 || (Array.isArray(ing.recipe) && ing.recipe.length > 0))) {
          const builtTree = buildPreRecipeTree(ing.id, effectivePreNeed, new Set());
          if (builtTree) {
            const prevPre = preMap.get(ing.id);
            preMap.set(
              ing.id,
              prevPre ? mergePreRecipeTree(prevPre, builtTree) : builtTree
            );
          }
        }
      });

      groupedProductsMap.set(prod.id, {
        productId: prod.id,
        name: prod.name,
        qtyOrdered,
        fromChest: totalFromChest,
        toCraft: totalToCraft,
        needsStockPrep,
        yieldPerBatch,
        batchesNeeded,
        totalProduced,
        recipeRows: Array.from(rowsMap.values()),
        preRecipes: Array.from(preMap.values())
      });
    });

    return {
      productPrepList: Array.from(groupedProductsMap.values())
    };
  }, [cart, products, ingredients]);

  const producedBonusByPrep = useMemo(() => {
    const bonusMap = new Map();

    prepBreakdown.productPrepList.forEach((pPrep) => {
      if (!completedPrepProducts[pPrep.productId]) return;

      const collectLeftoverFromTree = (preNode) => {
        if (!preNode) return;
        const producedAmt = Number(preNode.totalProduced) || 0;
        const neededAmt = Number(preNode.neededQty) || 0;
        const leftoverAmt = Math.max(0, producedAmt - neededAmt);
        if (leftoverAmt > 0 && preNode.ingredientId) {
          bonusMap.set(
            preNode.ingredientId,
            (bonusMap.get(preNode.ingredientId) || 0) + leftoverAmt
          );
        }
        (preNode.subIngredients || []).forEach((sub) => {
          if (sub.childTree) {
            collectLeftoverFromTree(sub.childTree);
          }
        });
      };

      (pPrep.preRecipes || []).forEach((preNode) => {
        collectLeftoverFromTree(preNode);
      });
    });

    return bonusMap;
  }, [prepBreakdown.productPrepList, completedPrepProducts]);

  const effectivePrepList = useMemo(() => {
    const remainingBonus = new Map(producedBonusByPrep);

    const adjustPreTreeWithBonus = (preNode) => {
      if (!preNode) return null;
      const yieldPerBatch = Math.max(1, Number(preNode.yieldPerBatch) || 1);
      const rawNeeded = Number(preNode.neededQty) || 0;
      const availableBonus = Math.max(0, remainingBonus.get(preNode.ingredientId) || 0);
      const coveredByDone = Math.min(rawNeeded, availableBonus);
      if (coveredByDone > 0) {
        remainingBonus.set(preNode.ingredientId, Math.max(0, availableBonus - coveredByDone));
      }

      const nextNeeded = Math.max(0, rawNeeded - coveredByDone);
      const nextBatches = nextNeeded > 0 ? Math.ceil(nextNeeded / yieldPerBatch) : 0;
      const nextProduced = nextBatches * yieldPerBatch;

      const nextSubs = (preNode.subIngredients || []).map((sub) => {
        const qtyPerBatch = Number(sub.qtyPerBatch) || 0;
        const nextSubTotal = qtyPerBatch * nextBatches;
        const nextChild = sub.childTree
          ? adjustPreTreeWithBonus({
              ...sub.childTree,
              neededQty: nextSubTotal
            })
          : null;

        return {
          ...sub,
          totalForOrder: nextSubTotal,
          childTree: nextChild
        };
      });

      return {
        ...preNode,
        neededQty: nextNeeded,
        batchesNeeded: nextBatches,
        totalProduced: nextProduced,
        coveredByDone,
        subIngredients: nextSubs
      };
    };

    return prepBreakdown.productPrepList.map((pPrep) => {
      const isDone = Boolean(completedPrepProducts[pPrep.productId]);
      if (isDone) {
        return {
          ...pPrep,
          isDone: true,
          preRecipes: []
        };
      }

      const adjustedPreRecipes = (pPrep.preRecipes || [])
        .map((pre) => adjustPreTreeWithBonus(pre))
        .filter((pre) => {
          if (!pre) return false;
          if (pre.neededQty > 0 || pre.batchesNeeded > 0) return true;
          return Array.isArray(pre.subIngredients) && pre.subIngredients.length > 0;
        });

      const adjustedRecipeRows = (pPrep.recipeRows || []).map((row) => {
        if (!row.isPreRecipe) return row;
        const matchPre = adjustedPreRecipes.find((pr) => pr.ingredientId === row.ingredientId);
        if (matchPre) {
          return {
            ...row,
            totalForOrder: matchPre.totalProduced > 0 ? matchPre.totalProduced : 0,
            coveredByDone: matchPre.coveredByDone || 0
          };
        }
        const availBonus = Math.max(0, remainingBonus.get(row.ingredientId) || 0);
        const covered = Math.min(row.totalForOrder || 0, availBonus);
        if (covered > 0) {
          remainingBonus.set(row.ingredientId, Math.max(0, availBonus - covered));
        }
        return {
          ...row,
          totalForOrder: Math.max(0, (row.totalForOrder || 0) - covered),
          coveredByDone: covered
        };
      });

      return {
        ...pPrep,
        isDone: false,
        recipeRows: adjustedRecipeRows,
        preRecipes: adjustedPreRecipes
      };
    });
  }, [prepBreakdown.productPrepList, producedBonusByPrep, completedPrepProducts]);

  const checkProductHasEnoughIngredients = (pPrep) => {
    if (!pPrep || pPrep.isDone) return true;
    const neededMap = new Map();

    const addNeeded = (ingId, qty, visited = new Set()) => {
      const ing = ingredients.find((i) => i.id === ingId);
      if (!ing) return;
      const cleanQty = Math.max(0, Number(qty) || 0);
      if (cleanQty <= 0) return;

      if (
        ing.isPreRecipe &&
        Array.isArray(ing.recipe) &&
        ing.recipe.length > 0 &&
        !visited.has(ing.id)
      ) {
        const preStock = Math.max(0, Number(ing.stock) || 0);
        const netPreNeeded = Math.max(0, cleanQty - preStock);
        if (netPreNeeded <= 0) return;

        const yieldPerBatch = Math.max(1, Number(ing.yieldAmount) || 1);
        const batches = Math.ceil(netPreNeeded / yieldPerBatch);
        const nextVisited = new Set(visited);
        nextVisited.add(ing.id);

        ing.recipe.forEach((sub) => {
          addNeeded(sub.ingredientId, (Number(sub.qty) || 0) * batches, nextVisited);
        });
        return;
      }

      neededMap.set(ing.id, (neededMap.get(ing.id) || 0) + cleanQty);
    };

    (pPrep.recipeRows || []).forEach((row) => {
      addNeeded(row.ingredientId, row.totalForOrder);
    });

    for (const [ingId, reqQty] of neededMap.entries()) {
      const ing = ingredients.find((i) => i.id === ingId);
      const avail = Math.max(0, Number(ing?.stock) || 0);
      if (avail < reqQty) {
        return false;
      }
    }

    return true;
  };

  const handleToggleProductDone = (productId) => {
    const currentlyDone = Boolean(completedPrepProducts[productId]);
    if (!currentlyDone) {
      const targetPrep = effectivePrepList.find((item) => item.productId === productId);
      if (targetPrep && !checkProductHasEnoughIngredients(targetPrep)) {
        notify(
          `Não é possível marcar "${targetPrep.name}" como feito: faltam insumos no estoque.`,
          'error'
        );
        return;
      }
    }

    setCompletedPrepProducts((prev) => ({
      ...prev,
      [productId]: !prev[productId]
    }));
  };

  const togglePreRecipeExpand = (nodeKey) => {
    setExpandedPreRecipes((prev) => ({
      ...prev,
      [nodeKey]: !prev[nodeKey]
    }));
  };

  const renderPreRecipeCard = (pre, pathPrefix = 'root', depth = 0) => {
    const nodeKey = `${pathPrefix}-${pre.ingredientId}`;
    const isExpanded = Boolean(expandedPreRecipes[nodeKey]);
    const hasMissingSubStock = (pre.subIngredients || []).some((sub) => (sub.missingStock || 0) > 0);
    const isCoveredByChest = (pre.netNeededFromCraft ?? pre.neededQty) <= 0;

    return (
      <div
        key={nodeKey}
        className={`bg-zinc-950/90 border rounded-xl p-3.5 space-y-3 ${
          depth > 0 ? 'ml-0 sm:ml-3 border-cyan-500/35' : 'border-zinc-800'
        }`}
      >
        <div
          onClick={() => togglePreRecipeExpand(nodeKey)}
          className="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span className="text-base font-extrabold text-white">{pre.name}</span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-xs font-bold">
              Rende {pre.yieldPerBatch}/receita
            </span>
            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-xs font-bold">
              No baú: {pre.stock ?? 0} un.
            </span>
            {isCoveredByChest ? (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                Tem no baú
              </span>
            ) : hasMissingSubStock ? (
              <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 text-xs font-bold">
                Falta insumo no baú
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-xs font-bold">
                Insumos OK no baú
              </span>
            )}
          </div>

          <span className="text-sm font-extrabold text-yellow-300">
            {isCoveredByChest
              ? `Coberto pelo baú (precisa ${pre.neededQty})`
              : `Preparar ${pre.batchesNeeded} receita(s) → ${pre.totalProduced} un.`}
          </span>
        </div>

        {isExpanded && (
          <div className="space-y-2.5 pt-2.5 border-t border-zinc-800/80">
            {(pre.subIngredients || []).length === 0 ? (
              <p className="text-xs text-zinc-400">
                Nenhum insumo cadastrado na receita desta pré-receita.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                {(pre.subIngredients || []).map((sub) => {
                  const lacksStock = (sub.missingStock || 0) > 0;
                  return (
                    <div
                      key={`${nodeKey}-${sub.ingredientId}`}
                      className={`flex items-center justify-between gap-2 border px-3 py-2 rounded-lg ${
                        lacksStock
                          ? 'bg-red-950/30 border-red-500/40'
                          : 'bg-zinc-900/90 border-zinc-800/80'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-white text-sm">{sub.name}</span>
                        <span className="text-sm text-zinc-400 ml-2">
                          ({sub.qtyPerBatch} por receita - estoque: {sub.stock})
                        </span>
                        {lacksStock && (
                          <p className="text-xs font-bold text-red-300 mt-0.5">
                            Falta {sub.missingStock} no baú
                          </p>
                        )}
                      </div>
                      <span className="font-extrabold text-amber-300 text-sm shrink-0">
                        {sub.totalForOrder} un.
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {(pre.subIngredients || [])
              .filter((sub) => sub.childTree)
              .map((sub) => renderPreRecipeCard(sub.childTree, `${nodeKey}-sub`, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const handleAdvanceToPrep = () => {
    if (cart.length === 0) {
      notify('Adicione pelo menos um produto ao carrinho.', 'error');
      return;
    }
    if (!clientName.trim()) {
      notify('Informe o nome do cliente para continuar.', 'error');
      return;
    }
    const autoDoneMap = {};
    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) return;
      const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
      const fromChest = Math.min(
        item.qty,
        Math.max(0, Number(item.useFromChestQty) || 0),
        readyAvail
      );
      const toCraft = Math.max(0, item.qty - fromChest);
      const hasRecipe = Array.isArray(prod.recipe) && prod.recipe.length > 0;
      if (!hasRecipe || toCraft <= 0) {
        autoDoneMap[prod.id] = true;
      }
    });
    setExpandedPreRecipes({});
    setCompletedPrepProducts(autoDoneMap);
    setStep('prep');
  };

  const handleFinalizeSale = async () => {
    const hasPendingPrepItems = effectivePrepList.some((pPrep) => !pPrep.isDone);
    if (hasPendingPrepItems) {
      notify('Marque todos os produtos / receitas como feitos antes de finalizar o pedido.', 'error');
      return;
    }
    if (isSubmitting || cart.length === 0) return;
    const cleanClientName = clientName.trim();
    if (!cleanClientName) {
      notify('Informe o nome do cliente antes de finalizar a venda.', 'error');
      return;
    }
    setIsSubmitting(true);

    const nextProducts = products.map((p) => {
      const cartItem = cart.find((c) => c.productId === p.id);
      if (!cartItem) return p;
      const readyAvail = Math.max(0, Number(p.readyStock) || 0);
      const usedFromChest = Math.min(
        cartItem.qty,
        Math.max(0, Number(cartItem.useFromChestQty) || 0),
        readyAvail
      );
      return {
        ...p,
        readyStock: Math.max(0, readyAvail - usedFromChest)
      };
    });

    const consumedIngredientsMap = new Map();
    const addConsumedIng = (ingId, rawQty, visited = new Set()) => {
      const ing = ingredients.find((i) => i.id === ingId);
      if (!ing) return;
      if (ing.isPreRecipe && Array.isArray(ing.recipe) && ing.recipe.length > 0 && !visited.has(ing.id)) {
        const yieldPerBatch = Math.max(1, Number(ing.yieldAmount) || 1);
        const batches = Math.ceil(Math.max(0, rawQty) / yieldPerBatch);
        const nextVisited = new Set(visited);
        nextVisited.add(ing.id);
        ing.recipe.forEach((sub) =>
          addConsumedIng(sub.ingredientId, (Number(sub.qty) || 0) * batches, nextVisited)
        );
        return;
      }
      consumedIngredientsMap.set(ing.id, (consumedIngredientsMap.get(ing.id) || 0) + (Number(rawQty) || 0));
    };

    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod || !prod.recipe || prod.recipe.length === 0) return;
      const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
      const fromChest = Math.min(item.qty, Math.max(0, Number(item.useFromChestQty) || 0), readyAvail);
      const toCraft = Math.max(0, item.qty - fromChest);
      if (toCraft <= 0) return;
      const batches = Math.ceil(toCraft / Math.max(1, Number(prod.yieldAmount) || 1));
      prod.recipe.forEach((r) => addConsumedIng(r.ingredientId, (Number(r.qty) || 0) * batches));
    });

    if (consumedIngredientsMap.size > 0) {
      setIngredients((prev) =>
        prev.map((ing) => {
          const used = consumedIngredientsMap.get(ing.id) || 0;
          if (used <= 0) return ing;
          return { ...ing, stock: Math.max(0, (Number(ing.stock) || 0) - used) };
        })
      );
    }

    setProducts(nextProducts);

    const newSale = {
      id: `sale-${Date.now()}`,
      createdAt: new Date().toISOString(),
      sellerId: currentUser.id,
      sellerName: currentUser.name,
      clientName: cleanClientName,
      items: cart.map((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const readyAvail = Math.max(0, Number(prod?.readyStock) || 0);
        const fromChest = Math.min(
          item.qty,
          Math.max(0, Number(item.useFromChestQty) || 0),
          readyAvail
        );
        return {
          productId: item.productId,
          name: item.name,
          qty: item.qty,
          price: item.price,
          fromChest,
          allowDiscount: item.allowDiscount !== false
        };
      }),
      subtotal,
      discountPercent: clampedDiscountPct,
      discountAmount,
      freightName: selectedFreight?.name || '',
      freightPrice,
      total,
      totalEmployeeCost: liveSaleFinancials.totalEmployeeCost,
      totalStoreCost: liveSaleFinancials.totalStoreCost,
      sellerCommission: liveSaleFinancials.sellerCommission,
      storeCommission: liveSaleFinancials.storeCommission,
      commissionPaid: settings.commissionMode === 'auto'
    };

    onRegisterSale(newSale);

    const whRes = await sendDiscordWebhook(settings.webhooks?.sales, {
      sellerName: currentUser.name,
      clientName: newSale.clientName,
      total: formatMoney(newSale.total),
      subtotal: formatMoney(newSale.subtotal),
      discountInfo:
        newSale.discountPercent > 0
          ? `${newSale.discountPercent}% (- ${formatMoney(newSale.discountAmount)})`
          : `0% (${formatMoney(0)})`,
      freightInfo: newSale.freightName
        ? `${newSale.freightName} (+ ${formatMoney(newSale.freightPrice)})`
        : `Sem frete (${formatMoney(0)})`,
      costsSummary: `Func: ${formatMoney(newSale.totalEmployeeCost)} / Loja: ${formatMoney(
        newSale.totalStoreCost
      )}`,
      commissionsSummary: `Func: ${formatMoney(newSale.sellerCommission)} / Loja: ${formatMoney(
        newSale.storeCommission
      )}`,
      dateTime: formatDateTime(newSale.createdAt),
      itemsList: newSale.items
        .map((i) => {
          const chestTxt = i.fromChest > 0 ? ` [${i.fromChest} do baú]` : '';
          return `• ${i.qty}x ${i.name}${chestTxt} (${formatMoney(i.price * i.qty)})`;
        })
        .join('\n')
    });

    setCart([]);
    setClientName('');
    setSelectedFreightId('none');
    setDiscountPercent(0);
    setCompletedPrepProducts({});
    setStep('cart');
    setIsSubmitting(false);

    if (whRes.sent) {
      notify('Venda registrada e enviada para o Discord!');
    } else {
      notify('Venda registrada com sucesso!');
    }
  };

  if (step === 'prep') {
    const allPrepItemsDone = effectivePrepList.every((pPrep) => Boolean(pPrep.isDone));

    return (
      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-yellow-300" />
              <span>Preparo do Pedido</span>
            </h2>
            <p className="text-sm text-zinc-400">
              Itens agrupados por produto com pré-receitas recolhidas para expandir.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setStep('cart')}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar ao Carrinho
          </button>
        </div>

        <div className="space-y-6">
          {effectivePrepList.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-yellow-300">
                Preparo por Produto
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {effectivePrepList.map((pPrep) => {
                  const hasEnoughIngredients = checkProductHasEnoughIngredients(pPrep);
                  return (
                    <div
                      key={pPrep.productId}
                      className={`border rounded-xl p-4 space-y-3.5 transition ${
                        pPrep.isDone
                          ? 'bg-emerald-950/25 border-emerald-500/40 opacity-85'
                          : 'bg-zinc-900/90 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-zinc-800 pb-2.5">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4
                              className={`text-base font-extrabold ${
                                pPrep.isDone ? 'line-through text-emerald-300' : 'text-white'
                              }`}
                            >
                              {pPrep.name}
                            </h4>
                            {pPrep.isDone && (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                                Feito
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-zinc-300 mt-0.5">
                            Pedido: {pPrep.qtyOrdered} un.
                            {pPrep.fromChest > 0 ? ` (${pPrep.fromChest} do baú)` : ''} • Fabricar:{' '}
                            <strong className="text-yellow-300">{pPrep.toCraft} un.</strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-yellow-400/15 text-yellow-200 text-xs font-bold">
                            {pPrep.batchesNeeded} receita(s)
                          </span>
                          <button
                            type="button"
                            disabled={!pPrep.isDone && !hasEnoughIngredients}
                            onClick={() => handleToggleProductDone(pPrep.productId)}
                            title={
                              !pPrep.isDone && !hasEnoughIngredients
                                ? 'Faltam insumos no estoque para marcar como feito'
                                : undefined
                            }
                            className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                              pPrep.isDone
                                ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white cursor-pointer'
                                : !hasEnoughIngredients
                                ? 'bg-zinc-900 border-zinc-800 text-zinc-500 opacity-50 cursor-not-allowed'
                                : 'bg-zinc-800 hover:bg-emerald-600/25 border-zinc-700 hover:border-emerald-500/50 text-zinc-200 hover:text-emerald-300 cursor-pointer'
                            }`}
                          >
                            {pPrep.isDone ? '✓ Feito' : 'Marcar feito'}
                          </button>
                        </div>
                      </div>

                      {!pPrep.isDone && (
                        <>
                          <div className="space-y-1.5 text-sm">
                            {pPrep.recipeRows.map((row) => (
                              <div
                                key={row.ingredientId}
                                className="flex items-center justify-between text-zinc-200 bg-zinc-950/70 px-3 py-2 rounded-lg"
                              >
                                <div>
                                  <span className="font-semibold text-sm">{row.name}</span>
                                  <span className="text-sm text-zinc-400 ml-2">
                                    ({row.qtyPerBatch} por receita - estoque: {row.stock})
                                  </span>
                                </div>
                                <span className="font-extrabold text-amber-300 text-sm">
                                  {row.totalForOrder} un.
                                </span>
                              </div>
                            ))}
                          </div>

                          {(pPrep.preRecipes || []).length > 0 && (
                            <div className="space-y-2.5 pt-2.5 border-t border-zinc-800/80">
                              <p className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                                Pré-Receitas do Produto (Clique para expandir)
                              </p>
                              <div className="space-y-2.5">
                                {pPrep.preRecipes.map((pre) =>
                                  renderPreRecipeCard(pre, `prod-${pPrep.productId}`, 0)
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-2.5 text-sm">
            <div className="flex justify-between text-zinc-300">
              <span>Cliente</span>
              <span className="font-bold text-white">{clientName.trim() || 'Cliente Balcão'}</span>
            </div>
            <div className="flex justify-between text-zinc-300">
              <span>Subtotal</span>
              <span className="font-semibold text-white">{formatMoney(subtotal)}</span>
            </div>
            {clampedDiscountPct > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Desconto ({clampedDiscountPct}%)</span>
                <span className="font-semibold">- {formatMoney(discountAmount)}</span>
              </div>
            )}
            {selectedFreight && (
              <div className="flex justify-between text-zinc-300">
                <span>Frete ({selectedFreight.name})</span>
                <span className="font-semibold text-white">{formatMoney(freightPrice)}</span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-lg font-extrabold text-white pt-2.5 border-t border-zinc-800">
              <span>Total a Cobrar</span>
              <span className="text-xl text-yellow-300">{formatMoney(total)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting || !allPrepItemsDone}
            onClick={handleFinalizeSale}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {isSubmitting
              ? 'Finalizando...'
              : allPrepItemsDone
              ? 'Finalizar Compra & Enviar ao Discord'
              : 'Marque todos os itens como feitos para finalizar'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar produto na vitrine..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedCategoryId === 'all'
                  ? 'bg-white text-zinc-950 font-bold'
                  : 'bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800'
              }`}
            >
              Todos
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-white text-zinc-950 font-bold'
                    : 'bg-zinc-900 text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((prod) => {
            const readyAvail = Math.max(0, Number(prod.readyStock) || 0);
            const craftableUnits = calculateMaxProducibleUnits(prod, reservedByCartIngredients);
            const isRecipeOpen = recipePopupProductId === prod.id;
            const addQty = Math.max(1, parseInt(productAddQtyMap[prod.id], 10) || 1);

            return (
              <div
                key={prod.id}
                className="relative bg-[#14161b] border border-zinc-800 hover:border-zinc-700 rounded-2xl overflow-hidden flex flex-col justify-between transition"
              >
                <div className="w-full bg-black border-b border-zinc-800 px-3 py-2 flex items-center justify-between gap-2 text-xs font-extrabold z-10">
                  <span className="text-emerald-400">Baú: {readyAvail} un.</span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-amber-300">Pode fazer: {craftableUnits} un.</span>
                </div>

                <div
                  onClick={() => setRecipePopupProductId(isRecipeOpen ? null : prod.id)}
                  title="Clique na foto para ver os insumos necessários"
                  className="relative h-36 bg-zinc-900 cursor-pointer group overflow-hidden"
                >
                  <img
                    src={prod.image}
                    alt={prod.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-[10px] text-zinc-200 font-semibold">
                    Ver insumos
                  </span>
                </div>

                {isRecipeOpen && (
                  <div className="absolute inset-x-2.5 top-2.5 z-20 bg-zinc-950/95 border border-yellow-300/60 rounded-xl p-3 shadow-2xl space-y-2 backdrop-blur-md">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                      <span className="text-[11px] font-extrabold text-yellow-300">
                        Insumos ({prod.yieldAmount || 1} un./receita)
                      </span>
                      <button
                        type="button"
                        onClick={() => setRecipePopupProductId(null)}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {!prod.recipe || prod.recipe.length === 0 ? (
                      <p className="text-[11px] text-emerald-300">
                        Produto pronto para revenda (não exige fabricação).
                      </p>
                    ) : (
                      <div className="space-y-1 max-h-32 overflow-y-auto text-[11px]">
                        {prod.recipe.map((r) => {
                          const ing = ingredients.find((i) => i.id === r.ingredientId);
                          return (
                            <div
                              key={r.ingredientId}
                              className="flex items-center justify-between text-zinc-200"
                            >
                              <span>
                                <strong className="text-yellow-300">{r.qty}x</strong>{' '}
                                {ing?.name || 'Insumo'}
                              </span>
                              <span className="text-zinc-300">Est: {ing?.stock ?? 0}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">{prod.name}</h3>
                    <p className="text-base font-extrabold text-yellow-300 mt-1">
                      {formatMoney(prod.price)}
                    </p>
                    {prod.description && (
                      <p className="text-xs text-zinc-300 mt-1 line-clamp-2">{prod.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={productAddQtyMap[prod.id] ?? 1}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const parsed = parseInt(raw, 10);
                        setProductAddQtyMap((prev) => ({
                          ...prev,
                          [prod.id]:
                            raw === ''
                              ? ''
                              : Number.isNaN(parsed)
                              ? 1
                              : Math.max(1, Math.min(9999, parsed))
                        }));
                      }}
                      onBlur={() => {
                        if (!productAddQtyMap[prod.id] || Number(productAddQtyMap[prod.id]) < 1) {
                          setProductAddQtyMap((prev) => ({ ...prev, [prod.id]: 1 }));
                        }
                      }}
                      aria-label={`Quantidade de ${prod.name}`}
                      className="w-16 py-2 px-2 rounded-xl bg-zinc-900 border border-zinc-700 text-center text-xs font-extrabold text-white focus:outline-none focus:border-orange-500 shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => addToCart(prod, addQty)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>Adicionar ao Carrinho</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 xl:col-span-4 bg-[#14161b] border border-zinc-800 rounded-2xl p-5 space-y-4 sticky top-24">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-yellow-300" />
            <h2 className="text-base font-extrabold text-white">Carrinho</h2>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs text-zinc-400 hover:text-red-400 cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1">
            Nome do Cliente <span className="text-red-400 font-bold">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="Obrigatório — Ex: João Silva / ID 1042"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500"
          />
        </div>

        {cart.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl">
            Seu carrinho está vazio. Clique em um produto ao lado para adicionar.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {cart.map((item) => {
              const prod = products.find((p) => p.id === item.productId);
              const readyAvail = Math.max(0, Number(prod?.readyStock) || 0);

              return (
                <div
                  key={item.productId}
                  className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{item.name}</p>
                      <p className="text-zinc-400">
                        {formatMoney(item.price)} un. • Sub:{' '}
                        <span className="text-white font-semibold">
                          {formatMoney(item.price * item.qty)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -item.qty)}
                      className="text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/80">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, -1)}
                        className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={item.qty}
                        onChange={(e) => setCartItemQtyExact(item.productId, e.target.value)}
                        className="w-14 h-7 bg-zinc-950 border border-zinc-800 rounded-lg text-center text-xs font-bold text-white focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, 1)}
                        className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.allowDiscount !== false}
                        onChange={() => toggleCartItemDiscount(item.productId)}
                        className="accent-yellow-300"
                      />
                      <span>Recebe desconto</span>
                    </label>
                  </div>

                  {readyAvail > 0 && (
                    <div className="flex items-center justify-between gap-2 bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-2.5 py-1.5 text-[11px]">
                      <span className="text-emerald-300">Retirar do baú (disp. {readyAvail}):</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.min(item.qty, readyAvail)}
                        value={item.useFromChestQty || 0}
                        onChange={(e) => updateCartChestQty(item.productId, e.target.value)}
                        className="w-14 bg-zinc-950 border border-emerald-700/60 rounded px-1.5 py-0.5 text-center font-bold text-emerald-300"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-3 pt-2 border-t border-zinc-800">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Frete / Entrega</label>
            <select
              value={selectedFreightId}
              onChange={(e) => setSelectedFreightId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="none">Sem frete ($ 0,00)</option>
              {freights.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} (+{formatMoney(f.price)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-zinc-400">Desconto (%)</label>
              <div className="flex gap-1">
                {[0, 5, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercent(pct)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      clampedDiscountPct === pct
                        ? 'bg-white text-zinc-950'
                        : 'bg-zinc-900 text-zinc-300 hover:text-white'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min={0}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2.5 border-t border-zinc-800 text-sm">
          <div className="flex justify-between text-zinc-400">
            <span>Subtotal</span>
            <span className="font-semibold text-zinc-200">{formatMoney(subtotal)}</span>
          </div>
          {clampedDiscountPct > 0 && (
            <div className="flex justify-between text-emerald-400 font-semibold">
              <span>Desconto ({clampedDiscountPct}%)</span>
              <span>- {formatMoney(discountAmount)}</span>
            </div>
          )}
          {selectedFreight && (
            <div className="flex justify-between text-zinc-400">
              <span>Frete ({selectedFreight.name})</span>
              <span className="font-semibold text-zinc-200">{formatMoney(freightPrice)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline text-lg font-extrabold text-white pt-2 border-t border-zinc-800">
            <span>Total</span>
            <span className="text-xl text-yellow-300">{formatMoney(total)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={cart.length === 0}
          onClick={handleAdvanceToPrep}
          className="w-full py-3 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <span>Avançar para Preparo</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PÁGINA PÚBLICA DO CARDÁPIO PARA CLIENTES
// ============================================================================
function PublicCustomerMenuPage({ store, onExitToSystem }) {
  const [selectedCatId, setSelectedCatId] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const storeSettings = store?.settings || INITIAL_SETTINGS;
  const menuConfig = {
    ...INITIAL_SETTINGS.menuPage,
    ...(storeSettings.menuPage || {})
  };
  const categories = store?.categories || [];
  const products = store?.products || [];

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.showOnMenu !== false),
    [categories]
  );

  const visibleProducts = useMemo(() => {
    const allowedCatIds = new Set(visibleCategories.map((c) => c.id));
    return products.filter((p) => {
      if (!p.active || p.showOnMenu === false) return false;
      if (!allowedCatIds.has(p.categoryId)) return false;
      if (selectedCatId !== 'all' && p.categoryId !== selectedCatId) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.trim().toLowerCase();
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, visibleCategories, selectedCatId, searchTerm]);

  return (
    <div className="min-h-screen bg-[#0c0d10] text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/80 bg-[#111318]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {storeSettings.logoUrl ? (
              <img
                src={storeSettings.logoUrl}
                alt={storeSettings.storeName}
                className="w-11 h-11 rounded-2xl object-cover border border-zinc-700"
              />
            ) : (
              <HenHouseLogo className="w-11 h-11 rounded-2xl" />
            )}
            <div>
              <h1 className="text-lg font-extrabold text-white leading-tight">
                {menuConfig.headline || storeSettings.storeName}
              </h1>
              {menuConfig.subheadline && (
                <p className="text-xs text-zinc-400">{menuConfig.subheadline}</p>
              )}
            </div>
          </div>

          {typeof onExitToSystem === 'function' && (
            <button
              type="button"
              onClick={onExitToSystem}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              Voltar ao Sistema
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#14161b] border border-zinc-800 rounded-2xl p-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCatId('all')}
              style={
                selectedCatId === 'all'
                  ? { backgroundColor: menuConfig.accentColor || '#ea580c' }
                  : undefined
              }
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                selectedCatId === 'all'
                  ? 'text-zinc-950'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              Todos
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                style={
                  selectedCatId === cat.id
                    ? { backgroundColor: menuConfig.accentColor || '#ea580c' }
                    : undefined
                }
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  selectedCatId === cat.id
                    ? 'text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar no cardápio..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleProducts.map((prod) => (
            <div
              key={prod.id}
              className="bg-[#14161b] border border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
            >
              {menuConfig.showImages && prod.image && (
                <img
                  src={prod.image}
                  alt={prod.name}
                  className="w-full h-40 object-cover bg-zinc-900"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{prod.name}</h3>
                  {menuConfig.showDescriptions && prod.description && (
                    <p className="text-xs text-zinc-400 mt-1">{prod.description}</p>
                  )}
                </div>
                {menuConfig.showPrices && (
                  <p
                    style={{ color: menuConfig.accentColor || '#ea580c' }}
                    className="text-base font-extrabold pt-1"
                  >
                    {formatMoney(prod.price)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>

      {menuConfig.footerNote && (
        <footer className="border-t border-zinc-800/80 py-4 px-4 text-center text-xs text-zinc-400">
          {menuConfig.footerNote}
        </footer>
      )}
    </div>
  );
}

// ============================================================================
// ABA 2: CONSUMO
// ============================================================================
function ConsumeTab({
  products,
  setProducts,
  setStockMovements,
  settings,
  currentUser,
  addLog,
  notify,
  sendDiscordWebhook
}) {
  const readyProducts = useMemo(
    () => products.filter((p) => p.active !== false),
    [products]
  );

  const [selectedProductId, setSelectedProductId] = useState(readyProducts[0]?.id || '');
  const [consumeQty, setConsumeQty] = useState(1);
  const [consumeReason, setConsumeReason] = useState('Consumo interno da equipe');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!readyProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(readyProducts[0]?.id || '');
    }
  }, [readyProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () => readyProducts.find((p) => p.id === selectedProductId) || readyProducts[0] || null,
    [readyProducts, selectedProductId]
  );

  const handleRegisterConsume = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!selectedProduct) {
      notify('Selecione um produto válido para registrar o consumo.', 'error');
      return;
    }

    const qty = Math.max(1, parseInt(consumeQty, 10) || 1);
    const currentChest = Math.max(0, Number(selectedProduct.readyStock) || 0);

    if (qty > currentChest) {
      notify(
        `Quantidade maior que o disponível no baú (${currentChest} un. de ${selectedProduct.name}).`,
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    const nextBalance = Math.max(0, currentChest - qty);
    const cleanReason = consumeReason.trim() || 'Consumo interno da equipe';

    setProducts((prev) =>
      prev.map((p) => (p.id === selectedProduct.id ? { ...p, readyStock: nextBalance } : p))
    );

    const mov = {
      id: `mov-cons-${Date.now()}`,
      date: new Date().toISOString(),
      type: 'out',
      kind: 'product',
      itemName: selectedProduct.name,
      qty,
      newBalance: nextBalance,
      reason: cleanReason,
      userName: currentUser?.name || 'Usuário'
    };

    setStockMovements((prev) => [mov, ...(Array.isArray(prev) ? prev : [])]);
    addLog(
      'Consumo de produto pronto',
      `${qty}x ${selectedProduct.name} • ${cleanReason} (Baú: ${nextBalance})`
    );

    await sendDiscordWebhook(settings.webhooks?.readyConsume, {
      movementType: 'Consumo de Produto Pronto',
      userName: currentUser?.name || 'Usuário',
      itemsList: `• **${qty}x ${selectedProduct.name}** (Baú restante: ${nextBalance} un.)\nMotivo: ${cleanReason}`
    });

    setConsumeQty(1);
    setIsSubmitting(false);
    notify(`Consumo de ${qty}x ${selectedProduct.name} registrado!`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleRegisterConsume}
        className="lg:col-span-6 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-extrabold text-white">Consumo de Produtos Prontos</h2>
          <p className="text-xs text-zinc-400">
            Registre a retirada de itens prontos do baú para consumo interno ou da equipe.
          </p>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1">Produto Pronto (Baú)</label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
          >
            {readyProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Baú: {Number(p.readyStock) || 0} un.)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Quantidade</label>
            <input
              type="number"
              min={1}
              value={consumeQty}
              onChange={(e) => setConsumeQty(parseInt(e.target.value, 10) || 1)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Motivo / Observação</label>
            <input
              type="text"
              value={consumeReason}
              onChange={(e) => setConsumeReason(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || readyProducts.length === 0}
          className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 font-extrabold text-xs cursor-pointer transition"
        >
          {isSubmitting ? 'Registrando...' : 'Registrar Consumo'}
        </button>
      </form>

      <div className="lg:col-span-6 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">
            Produtos Prontos no Baú ({readyProducts.length})
          </h3>
          <p className="text-xs text-zinc-400">
            Clique em um item para selecioná-lo rapidamente no formulário.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
          {readyProducts.map((prod) => {
            const avail = Math.max(0, Number(prod.readyStock) || 0);
            const isSelected = selectedProduct?.id === prod.id;
            return (
              <div
                key={prod.id}
                onClick={() => setSelectedProductId(prod.id)}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 transition cursor-pointer ${
                  isSelected
                    ? 'bg-white/10 border-white'
                    : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{prod.name}</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Venda: {formatMoney(prod.price)}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                    avail > 0
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {avail} un.
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ABA 4: ESTOQUE
// ============================================================================
function StockTab({
  ingredients,
  setIngredients,
  products,
  setProducts,
  stockMovements,
  setStockMovements,
  settings,
  currentUser,
  isManagerOrOwner,
  onSaveAsSystemDefault,
  addLog,
  notify,
  sendDiscordWebhook
}) {
  const [movType, setMovType] = useState('in');
  const [selectedKind, setSelectedKind] = useState('ingredient');
  const [selectedItemId, setSelectedItemId] = useState(ingredients[0]?.id || '');
  const [movQty, setMovQty] = useState(1);
  const [movReason, setMovReason] = useState('Reposicao / Ajuste de estoque');
  const [chestFilter, setChestFilter] = useState('all');

  const [newIngName, setNewIngName] = useState('');
  const [newIngCost, setNewIngCost] = useState(0);
  const [newIngStock, setNewIngStock] = useState(0);
  const [newIngSourceType, setNewIngSourceType] = useState('farm_vineyard');
  const [isPreRecipe, setIsPreRecipe] = useState(false);
  const [preYieldAmount, setPreYieldAmount] = useState(1);
  const [preSubIngId, setPreSubIngId] = useState(ingredients[0]?.id || '');
  const [preSubQty, setPreSubQty] = useState(1);
  const [preRecipeItems, setPreRecipeItems] = useState([]);
  const [editingIngId, setEditingIngId] = useState(null);
  const [confirmDeleteIngId, setConfirmDeleteIngId] = useState(null);

  const sortedIngredients = useMemo(() => {
    return [...ingredients].sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR', {
        sensitivity: 'base'
      })
    );
  }, [ingredients]);

  const unifiedItems = useMemo(() => {
    const ingRows = sortedIngredients.map((i) => ({
      uid: `ing-${i.id}`,
      id: i.id,
      kind: i.isPreRecipe ? 'pre_recipe' : 'ingredient',
      name: i.name,
      stock: Number(i.stock) || 0,
      meta: i.isPreRecipe
        ? `Pré-Receita (Rende ${i.yieldAmount || 1}/receita)`
        : i.sourceType === 'harvest'
        ? 'Insumo • Colheita'
        : i.sourceType === 'store_247'
        ? 'Insumo • Lojinha 24/7'
        : 'Insumo • Fazenda / Vinhedo',
      subMeta: `Custo: ${formatMoney(i.cost)}`
    }));

    const prodRows = products.map((p) => ({
      uid: `prod-${p.id}`,
      id: p.id,
      kind: 'product',
      name: p.name,
      stock: Number(p.readyStock) || 0,
      meta: 'Produto Pronto (Baú)',
      subMeta: `Venda: ${formatMoney(p.price)}`
    }));

    const combined = [...ingRows, ...prodRows];
    if (chestFilter === 'ingredient') return combined.filter((x) => x.kind === 'ingredient');
    if (chestFilter === 'pre_recipe') return combined.filter((x) => x.kind === 'pre_recipe');
    if (chestFilter === 'product') return combined.filter((x) => x.kind === 'product');
    return combined;
  }, [sortedIngredients, products, chestFilter]);

  useEffect(() => {
    if (
      (selectedKind === 'ingredient' || selectedKind === 'pre_recipe') &&
      !sortedIngredients.some((i) => i.id === selectedItemId)
    ) {
      if (sortedIngredients[0]) {
        setSelectedItemId(sortedIngredients[0].id);
      } else if (products[0]) {
        setSelectedKind('product');
        setSelectedItemId(products[0].id);
      }
    } else if (selectedKind === 'product' && !products.some((p) => p.id === selectedItemId)) {
      if (products[0]) {
        setSelectedItemId(products[0].id);
      } else if (sortedIngredients[0]) {
        setSelectedKind(sortedIngredients[0].isPreRecipe ? 'pre_recipe' : 'ingredient');
        setSelectedItemId(sortedIngredients[0].id);
      }
    }
  }, [sortedIngredients, products, selectedKind, selectedItemId]);

  const handleRegisterMovement = async (e) => {
    e.preventDefault();
    const qty = Math.max(1, parseInt(movQty, 10) || 1);
    const reasonText = movReason.trim() || 'Movimentação de estoque';

    if (selectedKind === 'ingredient' || selectedKind === 'pre_recipe') {
      const ing = ingredients.find((i) => i.id === selectedItemId);
      if (!ing) {
        notify('Selecione um insumo válido.', 'error');
        return;
      }
      const current = Number(ing.stock) || 0;
      const nextBalance = movType === 'in' ? current + qty : Math.max(0, current - qty);

      setIngredients((prev) =>
        prev.map((item) => (item.id === ing.id ? { ...item, stock: nextBalance } : item))
      );

      const mov = {
        id: `mov-${Date.now()}`,
        date: new Date().toISOString(),
        type: movType,
        kind: 'ingredient',
        itemName: ing.name,
        qty,
        newBalance: nextBalance,
        reason: reasonText,
        userName: currentUser.name
      };
      setStockMovements((prev) => [mov, ...prev]);
      addLog(
        movType === 'in' ? 'Entrada de insumo' : 'Saída de insumo',
        `${qty}x ${ing.name} (Saldo: ${nextBalance})`
      );

      await sendDiscordWebhook(settings.webhooks?.stock, {
        movementType: movType === 'in' ? 'Entrada de Insumo' : 'Saída / Baixa de Insumo',
        userName: currentUser.name,
        ingredientName: ing.name,
        quantity: `${movType === 'in' ? '+' : '-'}${qty} un.`,
        newBalance: `${nextBalance} un.`,
        reason: reasonText
      });

      notify(`Estoque de ${ing.name} atualizado (${nextBalance} un.)!`);
    } else {
      const prod = products.find((p) => p.id === selectedItemId);
      if (!prod) {
        notify('Selecione um produto válido.', 'error');
        return;
      }
      const current = Number(prod.readyStock) || 0;
      const nextBalance = movType === 'in' ? current + qty : Math.max(0, current - qty);

      setProducts((prev) =>
        prev.map((item) => (item.id === prod.id ? { ...item, readyStock: nextBalance } : item))
      );

      const mov = {
        id: `mov-${Date.now()}`,
        date: new Date().toISOString(),
        type: movType,
        kind: 'product',
        itemName: prod.name,
        qty,
        newBalance: nextBalance,
        reason: reasonText,
        userName: currentUser.name
      };
      setStockMovements((prev) => [mov, ...prev]);
      addLog(
        movType === 'in' ? 'Produto pronto adicionado ao baú' : 'Saída/perda de produto pronto',
        `${qty}x ${prod.name} (Baú: ${nextBalance})`
      );

      notify(`Baú de ${prod.name} atualizado (${nextBalance} un.)!`);
    }

    setMovQty(1);
  };

  const resetIngredientForm = () => {
    setEditingIngId(null);
    setNewIngName('');
    setNewIngCost(0);
    setNewIngStock(0);
    setNewIngSourceType('farm_vineyard');
    setIsPreRecipe(false);
    setPreYieldAmount(1);
    setPreRecipeItems([]);
    setPreSubQty(1);
  };

  const handleStartEditIngredient = (ingId) => {
    const ing = ingredients.find((i) => i.id === ingId);
    if (!ing) return;
    setEditingIngId(ing.id);
    setNewIngName(ing.name || '');
    setNewIngCost(Number(ing.cost) || 0);
    setNewIngStock(Number(ing.stock) || 0);
    setNewIngSourceType(ing.sourceType || 'farm_vineyard');
    setIsPreRecipe(Boolean(ing.isPreRecipe));
    setPreYieldAmount(Math.max(1, Number(ing.yieldAmount) || 1));
    setPreRecipeItems(Array.isArray(ing.recipe) ? ing.recipe.map((r) => ({ ...r })) : []);
  };

  const handleDeleteIngredient = (ingId) => {
    const target = ingredients.find((i) => i.id === ingId);
    if (!target) return;

    setIngredients((prev) =>
      prev
        .filter((item) => item.id !== ingId)
        .map((item) =>
          Array.isArray(item.recipe)
            ? { ...item, recipe: item.recipe.filter((r) => r.ingredientId !== ingId) }
            : item
        )
    );

    setProducts((prev) =>
      prev.map((prod) =>
        Array.isArray(prod.recipe)
          ? { ...prod, recipe: prod.recipe.filter((r) => r.ingredientId !== ingId) }
          : prod
      )
    );

    if (editingIngId === ingId) {
      resetIngredientForm();
    }
    setConfirmDeleteIngId(null);
    addLog('Insumo excluído do cadastro', target.name);
    notify(`Insumo "${target.name}" excluído do cadastro!`);
  };

  const handleCreateIngredient = (e) => {
    e.preventDefault();
    if (!isManagerOrOwner) return;
    const cleanName = newIngName.trim();
    if (!cleanName) {
      notify('Informe o nome do insumo.', 'error');
      return;
    }

    const payload = {
      name: cleanName,
      stock: Math.max(0, parseInt(newIngStock, 10) || 0),
      cost: Math.max(0, parseFloat(newIngCost) || 0),
      sourceType: isPreRecipe ? 'farm_vineyard' : newIngSourceType,
      isPreRecipe,
      yieldAmount: isPreRecipe ? Math.max(1, parseInt(preYieldAmount, 10) || 1) : 1,
      recipe: isPreRecipe ? [...preRecipeItems] : []
    };

    if (editingIngId) {
      setIngredients((prev) =>
        prev.map((item) => (item.id === editingIngId ? { ...item, ...payload } : item))
      );
      addLog('Insumo editado no cadastro', cleanName);
      resetIngredientForm();
      notify(`Insumo "${cleanName}" atualizado!`);
      return;
    }

    const createdIng = {
      id: `ing-${Date.now()}`,
      ...payload
    };

    setIngredients((prev) => [...prev, createdIng]);
    addLog('Insumo cadastrado', createdIng.name);
    resetIngredientForm();
    notify(`Insumo "${createdIng.name}" cadastrado!`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-6">
        <form
          onSubmit={handleRegisterMovement}
          className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-white">Movimentar Baú / Estoque</h2>
            <p className="text-xs text-zinc-400">
              Registre entradas ou saídas de insumos e produtos prontos.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMovType('in')}
              className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                movType === 'in'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              + Entrada
            </button>
            <button
              type="button"
              onClick={() => setMovType('out')}
              className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                movType === 'out'
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              - Saída / Perda
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSelectedKind('ingredient')}
              className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                selectedKind === 'ingredient'
                  ? 'bg-white/15 border-white text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300'
              }`}
            >
              Insumo
            </button>
            <button
              type="button"
              onClick={() => setSelectedKind('product')}
              className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                selectedKind === 'product'
                  ? 'bg-white/15 border-white text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300'
              }`}
            >
              Produto Pronto
            </button>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Item</label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
            >
              {selectedKind === 'product'
                ? products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Baú: {p.readyStock || 0} un.)
                    </option>
                  ))
                : sortedIngredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (Atual: {i.stock} un.)
                    </option>
                  ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Quantidade</label>
              <input
                type="number"
                min={1}
                value={movQty}
                onChange={(e) => setMovQty(parseInt(e.target.value, 10) || 1)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Motivo</label>
              <input
                type="text"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs cursor-pointer"
          >
            Registrar Movimentação
          </button>
        </form>

        {isManagerOrOwner && (
          <form
            onSubmit={handleCreateIngredient}
            className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">
                {editingIngId ? 'Editar Insumo Cadastrado' : 'Cadastrar Novo Insumo'}
              </h3>
              {editingIngId && (
                <button
                  type="button"
                  onClick={resetIngredientForm}
                  className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nome do Insumo</label>
              <input
                type="text"
                placeholder="Ex: Queijo Mussarela"
                value={newIngName}
                onChange={(e) => setNewIngName(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Custo Unitário ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={newIngCost}
                  onChange={(e) => setNewIngCost(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  {editingIngId ? 'Saldo em Estoque' : 'Estoque Inicial'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={newIngStock}
                  onChange={(e) => setNewIngStock(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
            </div>

            {!isPreRecipe && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Origem do Insumo</label>
                <select
                  value={newIngSourceType}
                  onChange={(e) => setNewIngSourceType(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="farm_vineyard">Fazenda / Vinhedo (Pedido)</option>
                  <option value="store_247">Lojinha 24/7 (Pedido)</option>
                  <option value="harvest">Colheita (Balde / Cesta)</option>
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isPreRecipe}
                onChange={(e) => setIsPreRecipe(e.target.checked)}
                className="accent-orange-500"
              />
              <span>Este item é uma Pré-Receita</span>
            </label>

            {isPreRecipe && (
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3.5 space-y-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Rendimento por Receita</label>
                  <input
                    type="number"
                    min={1}
                    value={preYieldAmount}
                    onChange={(e) => setPreYieldAmount(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={preSubIngId}
                    onChange={(e) => setPreSubIngId(e.target.value)}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    {sortedIngredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={preSubQty}
                    onChange={(e) => setPreSubQty(parseInt(e.target.value, 10) || 1)}
                    className="w-20 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-xs text-white text-center"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!preSubIngId || preSubQty <= 0) return;
                      setPreRecipeItems((prev) => {
                        const exists = prev.find((r) => r.ingredientId === preSubIngId);
                        if (exists) {
                          return prev.map((r) =>
                            r.ingredientId === preSubIngId
                              ? { ...r, qty: r.qty + Number(preSubQty) }
                              : r
                          );
                        }
                        return [...prev, { ingredientId: preSubIngId, qty: Number(preSubQty) }];
                      });
                    }}
                    className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {preRecipeItems.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {preRecipeItems.map((r) => {
                      const subIng = ingredients.find((i) => i.id === r.ingredientId);
                      return (
                        <span
                          key={r.ingredientId}
                          className="inline-flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded-lg text-[11px] text-zinc-200"
                        >
                          {r.qty}x {subIng?.name || 'Insumo'}
                          <button
                            type="button"
                            onClick={() =>
                              setPreRecipeItems((prev) =>
                                prev.filter((item) => item.ingredientId !== r.ingredientId)
                              )
                            }
                            className="text-zinc-500 hover:text-red-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-extrabold text-xs cursor-pointer"
            >
              {editingIngId ? 'Salvar Alterações do Insumo' : 'Salvar Cadastro'}
            </button>
          </form>
        )}
      </div>

      <div className="lg:col-span-7 space-y-6">
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              Saldos do Baú / Estoque ({unifiedItems.length})
            </h3>

            <div className="flex gap-1.5 flex-wrap items-center">
              {isManagerOrOwner && typeof onSaveAsSystemDefault === 'function' && (
                <button
                  type="button"
                  onClick={onSaveAsSystemDefault}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer transition"
                  title="Salva os insumos e produtos desta loja como o novo padrão da loja padrão e das novas lojas"
                >
                  Atualizar Loja Padrão
                </button>
              )}
              {[
                { id: 'all', label: 'Todos' },
                { id: 'ingredient', label: 'Insumos' },
                { id: 'pre_recipe', label: 'Pré-Receitas' },
                { id: 'product', label: 'Produtos' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setChestFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    chestFilter === f.id
                      ? 'bg-white text-zinc-950 font-bold'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {unifiedItems.map((item) => {
              const isSelected = selectedKind === item.kind && selectedItemId === item.id;
              const isIngredientOrPre =
                item.kind === 'ingredient' || item.kind === 'pre_recipe';
              const isConfirmingDelete = confirmDeleteIngId === item.id;

              return (
                <div
                  key={item.uid}
                  onClick={() => {
                    setSelectedKind(item.kind);
                    setSelectedItemId(item.id);
                  }}
                  className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-white/10 border-white'
                      : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                      {item.meta} • {item.subMeta}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                        item.stock > 0
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {item.stock} un.
                    </span>

                    {isManagerOrOwner && isIngredientOrPre && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEditIngredient(item.id)}
                          className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-zinc-200 cursor-pointer"
                          title="Editar insumo"
                        >
                          Editar
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteIngredient(item.id)}
                              className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteIngId(null)}
                              className="px-1.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-[11px] cursor-pointer"
                            >
                              X
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteIngId(item.id)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            title="Excluir insumo do cadastro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold text-white">
            Últimas Movimentações ({stockMovements.length})
          </h3>
          {stockMovements.length === 0 ? (
            <p className="text-xs text-zinc-500">Nenhuma movimentação registrada ainda.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {stockMovements.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/80 border border-zinc-800/80 p-3 rounded-xl text-xs"
                >
                  <div>
                    <span
                      className={`font-bold ${
                        m.type === 'in' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {m.type === 'in' ? `+${m.qty}` : `-${m.qty}`}
                    </span>{' '}
                    <span className="font-bold text-white">{m.itemName}</span>{' '}
                    <span className="text-zinc-400">• {m.reason}</span>
                  </div>
                  <span className="text-zinc-500">
                    Saldo: {m.newBalance} • {m.userName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ABA 4B: PEDIDOS
// ============================================================================
function OrdersTab({
  ingredients,
  setIngredients,
  products,
  supplyOrders,
  setSupplyOrders,
  setStockMovements,
  settings,
  currentUser,
  isManagerOrOwner,
  addLog,
  notify,
  sendDiscordWebhook
}) {
  const [supplierName, setSupplierName] = useState('Fazenda / Fornecedor RP');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || '');
  const [prodQty, setProdQty] = useState(10);
  const [orderItems, setOrderItems] = useState([]);

  const handleAddOrderItem = () => {
    const prod = products.find((p) => p.id === selectedProdId) || products[0];
    if (!prod || prodQty <= 0) return;

    setOrderItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, qty: i.qty + Number(prodQty) } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          qty: Number(prodQty)
        }
      ];
    });
  };

  const calculatedIngredients = useMemo(() => {
    const map = new Map();

    const addIngredientRequirement = (ingId, rawNeeded, visited = new Set()) => {
      const ing = ingredients.find((i) => i.id === ingId);
      if (!ing) return;

      const currentStock = Math.max(0, Number(ing.stock) || 0);
      const neededAfterStock = Math.max(0, rawNeeded - currentStock);
      if (neededAfterStock <= 0) return;

      if (ing.isPreRecipe && Array.isArray(ing.recipe) && ing.recipe.length > 0 && !visited.has(ing.id)) {
        const yieldPerBatch = Math.max(1, Number(ing.yieldAmount) || 1);
        const batchesNeeded = Math.ceil(neededAfterStock / yieldPerBatch);
        const nextVisited = new Set(visited);
        nextVisited.add(ing.id);

        for (const sub of ing.recipe) {
          addIngredientRequirement(sub.ingredientId, (Number(sub.qty) || 0) * batchesNeeded, nextVisited);
        }
        return;
      }

      if (ing.sourceType === 'harvest') return;

      const existing = map.get(ing.id);
      const nextToBuy = (existing?.toBuy || 0) + neededAfterStock;
      map.set(ing.id, {
        ingredientId: ing.id,
        name: ing.name,
        stock: currentStock,
        needed: (existing?.needed || 0) + rawNeeded,
        toBuy: nextToBuy,
        cost: Number(ing.cost) || 0,
        subtotalCost: nextToBuy * (Number(ing.cost) || 0)
      });
    };

    orderItems.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod || !prod.recipe) return;
      const craftBatches = Math.ceil(item.qty / Math.max(1, prod.yieldAmount || 1));

      prod.recipe.forEach((r) => {
        const totalNeeded = (r.qty || 0) * craftBatches;
        addIngredientRequirement(r.ingredientId, totalNeeded);
      });
    });

    return Array.from(map.values());
  }, [orderItems, products, ingredients]);

  const totalOrderCost = useMemo(
    () => calculatedIngredients.reduce((acc, i) => acc + i.subtotalCost, 0),
    [calculatedIngredients]
  );

  const formatOrderForDiscord = ({ ingredientsList }) => {
    const validItems = (Array.isArray(ingredientsList) ? ingredientsList : [])
      .filter((i) => (Number(i.toBuy) || 0) > 0)
      .sort((a, b) => (Number(b.toBuy) || 0) - (Number(a.toBuy) || 0));

    if (validItems.length === 0) {
      return '📝 PEDIDO:\n\nNenhum insumo pendente para compra';
    }

    const lines = validItems.map((i) => `${i.toBuy} ${i.name}`);
    return `📝 PEDIDO:\n\n${lines.join('\n')}`;
  };

  const handleCopyCurrentOrderDiscord = async () => {
    if (orderItems.length === 0) {
      notify('Adicione produtos à encomenda antes de copiar.', 'error');
      return;
    }
    const text = formatOrderForDiscord({
      ingredientsList: calculatedIngredients
    });
    const ok = await copyTextSafely(text);
    if (ok) {
      notify('Lista do pedido copiada! Cole diretamente no Discord.');
    } else {
      notify('Não foi possível copiar o texto.', 'error');
    }
  };

  const handleCopySavedOrderDiscord = async (ord) => {
    const text = formatOrderForDiscord({
      ingredientsList: ord.ingredients || []
    });
    const ok = await copyTextSafely(text);
    if (ok) {
      notify('Pedido copiado para o Discord!');
    } else {
      notify('Não foi possível copiar o pedido.', 'error');
    }
  };

  const handleSaveOrder = async () => {
    if (orderItems.length === 0) {
      notify('Adicione produtos à encomenda antes de salvar.', 'error');
      return;
    }

    const order = {
      id: `ord-${Date.now()}`,
      createdAt: new Date().toISOString(),
      requesterName: currentUser.name,
      supplierName: supplierName.trim() || 'Fornecedor RP',
      products: [...orderItems],
      ingredients: calculatedIngredients,
      totalCost: totalOrderCost,
      status: 'pending'
    };

    setSupplyOrders((prev) => [order, ...prev]);
    addLog('Pedido de insumos criado', `${order.supplierName} (${formatMoney(totalOrderCost)})`);

    await sendDiscordWebhook(settings.webhooks?.supplies, {
      requesterName: currentUser.name,
      supplierName: order.supplierName,
      estimatedCost: formatMoney(totalOrderCost),
      orderedProducts: orderItems.map((p) => `${p.qty}x ${p.name}`).join(', '),
      ingredientsList:
        calculatedIngredients.length > 0
          ? calculatedIngredients.map((i) => `• ${i.name}: comprar ${i.toBuy} un.`).join('\n')
          : 'Estoque suficiente'
    });

    setOrderItems([]);
    notify('Pedido salvo com sucesso!');
  };

  const handleReceiveOrder = (orderId) => {
    const targetOrder = supplyOrders.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status === 'received') return;

    const updatedIngredients = ingredients.map((ing) => {
      const bought = (targetOrder.ingredients || []).find((x) => x.ingredientId === ing.id);
      if (!bought || bought.toBuy <= 0) return ing;
      return { ...ing, stock: (ing.stock || 0) + bought.toBuy };
    });

    setIngredients(updatedIngredients);
    setSupplyOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'received' } : o))
    );

    const newMovs = (targetOrder.ingredients || [])
      .filter((x) => x.toBuy > 0)
      .map((x) => {
        const ingObj = updatedIngredients.find((i) => i.id === x.ingredientId);
        return {
          id: `mov-ord-${Date.now()}-${x.ingredientId}`,
          date: new Date().toISOString(),
          type: 'in',
          kind: 'ingredient',
          itemName: x.name,
          qty: x.toBuy,
          newBalance: ingObj?.stock ?? x.toBuy,
          reason: `Recebimento pedido #${orderId.slice(-4)}`,
          userName: currentUser.name
        };
      });

    setStockMovements((prev) => [...newMovs, ...prev]);
    addLog('Pedido recebido no estoque', `Pedido #${orderId.slice(-4)}`);
    notify('Insumos do pedido adicionados ao estoque!');
  };

  return (
    <div className="space-y-6">
      {isManagerOrOwner && (
        <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-white">Pedidos de Insumos (Fornecedores)</h2>
            <p className="text-xs text-zinc-400">
              Selecione os produtos que deseja produzir e o sistema calcula os insumos faltantes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-zinc-400 mb-1">Fornecedor</label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-zinc-400 mb-1">Produto Base</label>
              <select
                value={selectedProdId}
                onChange={(e) => setSelectedProdId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-400 mb-1">Qtd</label>
              <input
                type="number"
                min={1}
                value={prodQty}
                onChange={(e) => setProdQty(parseInt(e.target.value, 10) || 1)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white text-center"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleAddOrderItem}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Incluir
              </button>
            </div>
          </div>

          {orderItems.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap gap-2">
                {orderItems.map((item) => (
                  <span
                    key={item.productId}
                    className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl text-xs text-white"
                  >
                    <strong className="text-orange-400">{item.qty}x</strong> {item.name}
                    <button
                      type="button"
                      onClick={() =>
                        setOrderItems((prev) => prev.filter((i) => i.productId !== item.productId))
                      }
                      className="text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white uppercase tracking-wider">
                    Insumos Calculados para Compra
                  </span>
                  <span className="font-extrabold text-orange-400">
                    Custo Estimado: {formatMoney(totalOrderCost)}
                  </span>
                </div>

                {calculatedIngredients.length === 0 ? (
                  <p className="text-xs text-emerald-400">
                    Você já possui estoque suficiente de insumos para esta encomenda!
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-800/70 text-xs">
                    {calculatedIngredients.map((ing) => (
                      <div
                        key={ing.ingredientId}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-white">{ing.name}</span>
                        <span className="font-bold text-yellow-300">
                          Comprar {ing.toBuy} un. ({formatMoney(ing.subtotalCost)})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCurrentOrderDiscord}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Copy className="w-4 h-4" /> Copiar Lista p/ Discord
                </button>
                <button
                  type="button"
                  onClick={handleSaveOrder}
                  className="px-6 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm shadow-lg cursor-pointer"
                >
                  Salvar Pedido
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-white">
          Pedidos Registrados ({supplyOrders.length})
        </h3>
        {supplyOrders.length === 0 ? (
          <p className="text-xs text-zinc-500">Nenhum pedido de insumos registrado ainda.</p>
        ) : (
          <div className="space-y-3">
            {supplyOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-900/80 border border-zinc-800 p-4 rounded-xl text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white text-sm">{ord.supplierName}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        ord.status === 'received'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {ord.status === 'received' ? 'Recebido' : 'Pendente'}
                    </span>
                  </div>
                  <p className="text-zinc-400">
                    Por {ord.requesterName} • {formatDateTime(ord.createdAt)} • Total:{' '}
                    <span className="text-white font-semibold">{formatMoney(ord.totalCost)}</span>
                  </p>
                  {Array.isArray(ord.ingredients) && ord.ingredients.length > 0 && (
                    <p className="text-zinc-300">
                      Insumos:{' '}
                      {ord.ingredients.map((i) => `${i.toBuy}x ${i.name}`).join(', ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopySavedOrderDiscord(ord)}
                    className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-400" /> Copiar p/ Discord
                  </button>

                  {ord.status !== 'received' && (
                    <button
                      type="button"
                      onClick={() => handleReceiveOrder(ord.id)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                    >
                      Marcar como Recebido (+Estoque)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// AUTENTICAÇÃO (USUÁRIO E SENHA + SOLICITAÇÃO DE ACESSO)
// ============================================================================
function AuthGate({
  users,
  setUsers,
  roles,
  settings,
  portalBranding,
  setPortalBranding,
  onLoginSuccess,
  onOpenSiteAdmin,
  siteAdminAuth,
  stores,
  onSelectStore,
  onRequestAccessToStore
}) {
  const [mode, setMode] = useState('login');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [createUsername, setCreateUsername] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [reqStoreCode, setReqStoreCode] = useState('');
  const [reqRpName, setReqRpName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const [matchingAccounts, setMatchingAccounts] = useState(null);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const [adminUserInput, setAdminUserInput] = useState('');
  const [adminPassInput, setAdminPassInput] = useState('');
  const [adminAuthError, setAdminAuthError] = useState('');

  const isUserSiteAdmin = (userObj) => {
    if (!userObj) return false;
    if (userObj.isSiteAdmin === true) return true;
    const uname = String(userObj.username || '').trim().toLowerCase().replace(/^@/, '');
    const defaultAdminUser = String(siteAdminAuth?.username || INITIAL_SITE_ADMIN_AUTH.username)
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    return Boolean(uname && defaultAdminUser && uname === defaultAdminUser);
  };

  const handleAdminLoginSubmit = (e) => {
    e.preventDefault();
    setAdminAuthError('');
    const cleanAdminUser = adminUserInput.trim().toLowerCase().replace(/^@/, '');
    const cleanAdminPass = adminPassInput.trim();

    if (!cleanAdminUser || !cleanAdminPass) {
      setAdminAuthError('Informe o usuário e a senha do ADM do site.');
      return;
    }

    const savedGlobalUsers = Array.isArray(portalBranding?.globalUsers)
      ? portalBranding.globalUsers
      : [];
    const storeUsersList = (Array.isArray(stores) ? stores : []).flatMap((st) => st.users || []);
    const fallbackStoreUsers = Array.isArray(users) ? users : [];

    const matchedRegisteredAdmin = [...savedGlobalUsers, ...storeUsersList, ...fallbackStoreUsers].find(
      (u) =>
        String(u?.username || '').trim().toLowerCase().replace(/^@/, '') === cleanAdminUser &&
        isUserSiteAdmin(u)
    );

    if (matchedRegisteredAdmin) {
      if ((matchedRegisteredAdmin.password || '').trim() !== cleanAdminPass) {
        setAdminAuthError('Senha incorreta para este usuário administrador.');
        return;
      }
      setIsAdminLoginModalOpen(false);
      setAdminUserInput('');
      setAdminPassInput('');
      onOpenSiteAdmin(matchedRegisteredAdmin);
      return;
    }

    const expectedUser = (siteAdminAuth?.username || INITIAL_SITE_ADMIN_AUTH.username)
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const expectedPass = (siteAdminAuth?.password || INITIAL_SITE_ADMIN_AUTH.password).trim();

    if (cleanAdminUser !== expectedUser || cleanAdminPass !== expectedPass) {
      setAdminAuthError('Usuário sem permissão de ADM ou credenciais incorretas.');
      return;
    }

    setIsAdminLoginModalOpen(false);
    setAdminUserInput('');
    setAdminPassInput('');
    onOpenSiteAdmin({
      username: cleanAdminUser,
      name: cleanAdminUser,
      password: cleanAdminPass,
      isSiteAdmin: true
    });
  };

  const handleCredentialsLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    const cleanUser = loginUsername.trim().toLowerCase().replace(/^@/, '');
    const cleanPass = loginPassword.trim();

    if (!cleanUser || !cleanPass) {
      setAuthError('Informe seu usuário e senha.');
      return;
    }

    const savedGlobalUsers = Array.isArray(portalBranding?.globalUsers)
      ? portalBranding.globalUsers
      : [];

    if (Array.isArray(stores) && stores.length > 0 && typeof onSelectStore === 'function') {
      const accountByUsername = new Map();
      const linkedStoresByAccount = new Map();

      savedGlobalUsers.forEach((gu) => {
        const uname = String(gu?.username || '').trim().toLowerCase();
        if (!uname) return;
        accountByUsername.set(uname, { ...gu, username: uname });
        linkedStoresByAccount.set(uname, []);
      });

      for (const st of stores) {
        const storeRoles = st.roles || INITIAL_ROLES;
        for (const u of st.users || []) {
          const uname = (u.username || '').toLowerCase();
          if (!uname) continue;
          if (!accountByUsername.has(uname)) {
            accountByUsername.set(uname, u);
            linkedStoresByAccount.set(uname, []);
          }
          const roleObj = storeRoles.find((r) => r.id === u.roleId);
          linkedStoresByAccount.get(uname).push({
            store: st,
            user: u,
            roleName: roleObj?.name || 'Membro'
          });
        }
      }

      const globalAccount = accountByUsername.get(cleanUser);
      if (!globalAccount) {
        setAuthError('Usuário não encontrado.');
        return;
      }

      if ((globalAccount.password || '') !== cleanPass) {
        setAuthError('Senha incorreta.');
        return;
      }

      const validStoreMatches = (linkedStoresByAccount.get(cleanUser) || []).map((entry) => ({
        ...entry,
        user: {
          ...entry.user,
          password: globalAccount.password
        }
      }));

      setMatchingAccounts({
        username: cleanUser,
        account: globalAccount,
        entries: validStoreMatches
      });
      return;
    }

    const matchedUser = users.find((u) => (u.username || '').toLowerCase() === cleanUser);
    if (!matchedUser) {
      setAuthError('Usuário não encontrado.');
      return;
    }
    if (matchedUser.status !== 'approved') {
      setAuthError('Seu acesso ainda está aguardando aprovação.');
      return;
    }
    if ((matchedUser.password || '') !== cleanPass) {
      setAuthError('Senha incorreta.');
      return;
    }

    onLoginSuccess(matchedUser.id);
  };

  const handleCreateUserAccount = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    const cleanUsername = createUsername.trim().toLowerCase().replace(/^@/, '');
    const cleanPassword = createPassword.trim();

    if (!cleanUsername || !cleanPassword) {
      setAuthError('Preencha usuário e senha para criar sua conta.');
      return;
    }

    const existingAccount =
      (Array.isArray(portalBranding?.globalUsers) ? portalBranding.globalUsers : []).find(
        (u) => String(u?.username || '').trim().toLowerCase() === cleanUsername
      ) ||
      (Array.isArray(stores) ? stores : [])
        .flatMap((st) => st.users || [])
        .find((u) => String(u?.username || '').trim().toLowerCase() === cleanUsername);

    if (existingAccount) {
      setAuthError('Este usuário já possui cadastro. Faça login para continuar.');
      return;
    }

    const newAccount = {
      id: `usr-global-${Date.now()}`,
      name: cleanUsername,
      username: cleanUsername,
      password: cleanPassword,
      roleId: 'role-staff',
      status: 'approved',
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
    };

    if (typeof setPortalBranding === 'function') {
      setPortalBranding((prev) => ({
        ...INITIAL_PORTAL_BRANDING,
        ...(prev || {}),
        globalUsers: [
          ...(Array.isArray(prev?.globalUsers) ? prev.globalUsers : []),
          newAccount
        ]
      }));
    }

    setCreateUsername('');
    setCreatePassword('');
    setLoginUsername(cleanUsername);
    setLoginPassword(cleanPassword);
    setMode('login');
    setAuthSuccess('Usuário criado com sucesso! Agora faça login para avançar.');
  };

  const handleRequestAccess = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    const cleanCode = reqStoreCode.trim().toLowerCase();
    const cleanRpName = reqRpName.trim();
    const activeAccount = matchingAccounts?.account || null;
    const cleanUsername = String(activeAccount?.username || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
    const cleanPassword = String(activeAccount?.password || '').trim();

    if (!activeAccount || !cleanUsername) {
      setAuthError('Faça login com seu usuário para solicitar acesso a uma loja.');
      return;
    }

    if (!cleanCode || !cleanRpName) {
      setAuthError('Informe o código da loja e o seu nome no RP.');
      return;
    }

    if (Array.isArray(stores) && stores.length > 0 && typeof onRequestAccessToStore === 'function') {
      const targetStore = stores.find(
        (st) => (st.settings?.storeCode || '').trim().toLowerCase() === cleanCode
      );

      if (!targetStore) {
        setAuthError('Código da loja não encontrado. Peça o código exato ao proprietário ou ADM.');
        return;
      }

      if (targetStore.status === 'suspended') {
        setAuthError('Esta loja está suspensa no momento.');
        return;
      }

      const existsInStore = (targetStore.users || []).some(
        (u) => (u.username || '').toLowerCase() === cleanUsername
      );
      if (existsInStore) {
        setAuthError('Este usuário já possui solicitação ou vínculo nesta loja.');
        return;
      }

      const targetRoles = targetStore.roles || roles;
      const newReqUser = {
        id: activeAccount.id || `usr-req-${Date.now()}`,
        name: cleanRpName,
        username: cleanUsername,
        password: cleanPassword,
        roleId: targetRoles.find((r) => !r.isManager)?.id || 'role-staff',
        status: 'pending',
        avatar:
          activeAccount.avatar ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
      };

      onRequestAccessToStore(targetStore.id, newReqUser);
      setSubmittedRequest({
        name: cleanRpName,
        username: cleanUsername,
        storeName: targetStore.settings?.storeName || targetStore.id,
        storeCode: targetStore.settings?.storeCode || cleanCode
      });
      setReqStoreCode('');
      setReqRpName('');
    }
  };

  const activePortal = {
    ...INITIAL_PORTAL_BRANDING,
    ...(portalBranding || {}),
    accentColor: '#ffffff',
    bgColor: '#09090b',
    cardColor: '#111113'
  };

  return (
    <div
      style={{ backgroundColor: activePortal.bgColor }}
      className="relative min-h-screen flex items-center justify-center p-4 text-zinc-100"
    >
      <button
        type="button"
        onClick={() => {
          setAdminAuthError('');
          setIsAdminLoginModalOpen(true);
        }}
        className="fixed top-4 right-4 z-40 px-3.5 py-2 rounded-xl bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-xs cursor-pointer"
      >
        <ShieldCheck className="w-4 h-4 text-yellow-300" />
        <span>ADM</span>
      </button>

      <div
        style={{ backgroundColor: activePortal.cardColor }}
        className="w-full max-w-md border border-zinc-800 rounded-2xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          {activePortal.logoUrl ? (
            <img
              src={activePortal.logoUrl}
              alt={activePortal.title}
              className="w-11 h-11 rounded-2xl object-cover border border-zinc-700 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-white text-zinc-950 border border-zinc-300 flex items-center justify-center font-extrabold text-xs shadow-inner select-none shrink-0">
              HH
            </div>
          )}
          <div>
            <h1 className="text-base font-extrabold text-white">{activePortal.title}</h1>
            <p className="text-xs text-zinc-400">{activePortal.subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-zinc-900/90 p-1 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setAuthError('');
              setAuthSuccess('');
              setSubmittedRequest(null);
              setMatchingAccounts(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setAuthError('');
              setAuthSuccess('');
              setSubmittedRequest(null);
              setMatchingAccounts(null);
            }}
            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Criar Usuário
          </button>
        </div>

        {authSuccess && (
          <div className="bg-emerald-950/60 border border-emerald-700/70 text-emerald-200 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{authSuccess}</span>
          </div>
        )}

        {authError && (
          <div className="bg-red-950/60 border border-red-700/70 text-red-200 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {mode === 'login' && matchingAccounts ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-white">Seleção de Loja</h2>
                <p className="text-xs text-zinc-400">
                  Conta: <strong className="text-zinc-200">@{matchingAccounts.username}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMatchingAccounts(null);
                  setSubmittedRequest(null);
                  setAuthError('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar
              </button>
            </div>

            {matchingAccounts.entries.length === 0 ? (
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-3.5 text-xs text-zinc-300 space-y-1">
                <p className="font-bold text-white">Você ainda não possui loja vinculada.</p>
                <p className="text-zinc-400">
                  Solicite acesso a uma loja abaixo informando o código da loja e seu nome no RP.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-0.5">
                {matchingAccounts.entries.map(({ store: st, user: stUser, roleName }) => {
                  const isSuspended = st.status === 'suspended';
                  const isPending = stUser.status !== 'approved';
                  const isDisabled = isSuspended || isPending;

                  return (
                    <button
                      key={`${st.id}-${stUser.id}`}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (isSuspended) {
                          setAuthError('Esta loja está suspensa no momento.');
                          return;
                        }
                        if (isPending) {
                          setAuthError('Seu acesso nesta loja ainda está aguardando aprovação.');
                          return;
                        }
                        onSelectStore(st.id, stUser.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${
                        isDisabled
                          ? 'bg-zinc-900/40 border-zinc-800/70 opacity-60 cursor-not-allowed'
                          : 'bg-zinc-900/90 hover:bg-zinc-800/90 border-zinc-800 hover:border-orange-500/60 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {st.settings?.logoUrl ? (
                          <img
                            src={st.settings.logoUrl}
                            alt={st.settings.storeName}
                            className="w-10 h-10 rounded-xl object-cover border border-zinc-700 shrink-0"
                          />
                        ) : (
                          <HenHouseLogo className="w-10 h-10 rounded-xl border border-zinc-700 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {st.settings?.storeName || st.id}
                          </p>
                          <p className="text-xs text-zinc-400 truncate">
                            {stUser.name} • <span className="text-zinc-300">{roleName}</span>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isSuspended ? (
                          <span className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 text-[11px] font-bold">
                            Suspensa
                          </span>
                        ) : isPending ? (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-[11px] font-bold">
                            Pendente
                          </span>
                        ) : (
                          <span className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-xs font-bold inline-flex items-center gap-1">
                            <span>Entrar</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {submittedRequest ? (
              <div className="bg-emerald-950/40 border border-emerald-700/50 rounded-xl p-4 space-y-2 text-xs text-emerald-200">
                <p className="font-bold text-sm">Solicitação enviada com sucesso!</p>
                <p className="text-zinc-300">
                  A conta <strong>@{submittedRequest.username}</strong> ({submittedRequest.name}) solicitou acesso à loja{' '}
                  <strong>{submittedRequest.storeName}</strong> e aguarda aprovação.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRequest(null)}
                  className="mt-1 px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold cursor-pointer"
                >
                  Solicitar outra loja
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleRequestAccess}
                className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3.5 space-y-3"
              >
                <p className="text-xs font-extrabold text-white">Solicitar Acesso a uma Loja</p>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Código da Loja</label>
                  <input
                    type="text"
                    placeholder="Ex: hh-rp-8842-henhouse-city"
                    value={reqStoreCode}
                    onChange={(e) => setReqStoreCode(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Seu Nome no RP</label>
                  <input
                    type="text"
                    placeholder="Ex: Lucas Moreira"
                    value={reqRpName}
                    onChange={(e) => setReqRpName(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs transition cursor-pointer"
                >
                  Solicitar Acesso à Loja
                </button>
              </form>
            )}
          </div>
        ) : mode === 'login' ? (
          <form onSubmit={handleCredentialsLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Usuário</label>
              <input
                type="text"
                placeholder="Digite seu usuário"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Senha</label>
              <input
                type="password"
                placeholder="Digite sua senha"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm transition cursor-pointer"
            >
              Entrar e Avançar
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreateUserAccount} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Usuário</label>
              <input
                type="text"
                placeholder="Escolha seu usuário de login"
                value={createUsername}
                onChange={(e) => setCreateUsername(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Senha</label>
              <input
                type="password"
                placeholder="Crie sua senha"
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-sm transition cursor-pointer"
            >
              Criar Usuário
            </button>
          </form>
        )}
      </div>

      {isAdminLoginModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            style={{ backgroundColor: activePortal.cardColor }}
            className="max-w-sm w-full border border-zinc-800 rounded-2xl p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-white" />
                <div>
                  <h2 className="text-sm font-extrabold text-white">Acesso ADM do Site</h2>
                  <p className="text-[11px] text-zinc-400">
                    Digite as credenciais do administrador geral
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminLoginModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adminAuthError && (
              <div className="bg-red-950/60 border border-red-700/70 text-red-200 rounded-xl px-3 py-2 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{adminAuthError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Usuário ADM</label>
                <input
                  type="text"
                  placeholder="Ex: admin"
                  value={adminUserInput}
                  onChange={(e) => setAdminUserInput(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-white"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Senha ADM</label>
                <input
                  type="password"
                  placeholder="Digite a senha do ADM"
                  value={adminPassInput}
                  onChange={(e) => setAdminPassInput(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdminLoginModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Entrar no ADM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PAINEL ADM DO SITE (MULTI-LOJAS & SUPORTE TÉCNICO)
// ============================================================================
function SiteAdminModal({
  isOpen,
  onClose,
  activeSiteAdminUser,
  stores,
  activeStoreId,
  onSelectStore,
  onCreateStore,
  onToggleStoreStatus,
  onDeleteStore,
  onUpdateStoreSupport,
  portalBranding,
  setPortalBranding,
  siteAdminAuth,
  setSiteAdminAuth,
  supabaseConfig,
  syncStatus,
  syncError,
  onSaveSupabaseConfig,
  onForceSyncNow,
  onClearSupabaseConfig,
  notify
}) {
  const [adminSection, setAdminSection] = useState('lojas');
  const [sbUrlInput, setSbUrlInput] = useState(supabaseConfig?.url || '');
  const [sbKeyInput, setSbKeyInput] = useState(supabaseConfig?.anonKey || '');
  const [isTestingSb, setIsTestingSb] = useState(false);

  useEffect(() => {
    setSbUrlInput(supabaseConfig?.url || '');
    setSbKeyInput(supabaseConfig?.anonKey || '');
  }, [supabaseConfig?.url, supabaseConfig?.anonKey]);

  const [storeName, setStoreName] = useState('');
  const [storeCode, setStoreCode] = useState('');
  const [accentColor, setAccentColor] = useState('#ea580c');
  const [seedDemoCatalog, setSeedDemoCatalog] = useState(true);

  const [inspectedStoreId, setInspectedStoreId] = useState(activeStoreId);
  const [supportName, setSupportName] = useState('');
  const [supportCode, setSupportCode] = useState('');
  const [editingStoreUserId, setEditingStoreUserId] = useState(null);
  const [editStoreUserForm, setEditStoreUserForm] = useState({
    name: '',
    username: '',
    password: '',
    roleId: 'role-staff',
    status: 'approved'
  });

  const [globalUserSearch, setGlobalUserSearch] = useState('');
  const [newGlobalUsername, setNewGlobalUsername] = useState('');
  const [newGlobalPassword, setNewGlobalPassword] = useState('');
  const [newGlobalIsSiteAdmin, setNewGlobalIsSiteAdmin] = useState(false);
  const [editingGlobalUsername, setEditingGlobalUsername] = useState(null);
  const [editGlobalForm, setEditGlobalForm] = useState({
    name: '',
    username: '',
    password: '',
    avatar: '',
    isSiteAdmin: false
  });
  const [confirmDeleteGlobalUser, setConfirmDeleteGlobalUser] = useState(null);

  const inspectedStore = useMemo(
    () => (Array.isArray(stores) ? stores.find((s) => s.id === inspectedStoreId) || stores[0] || null : null),
    [stores, inspectedStoreId]
  );

  useEffect(() => {
    if (!inspectedStore) return;
    setSupportName(inspectedStore.settings?.storeName || '');
    setSupportCode(inspectedStore.settings?.storeCode || '');
    setEditingStoreUserId(null);
  }, [inspectedStore]);

  const allSiteUsers = useMemo(() => {
    const map = new Map();
    (Array.isArray(portalBranding?.globalUsers) ? portalBranding.globalUsers : []).forEach((u) => {
      const uname = String(u?.username || '').trim().toLowerCase();
      if (uname) map.set(uname, { ...u, username: uname, stores: [] });
    });
    (Array.isArray(stores) ? stores : []).forEach((st) => {
      (st.users || []).forEach((u) => {
        const uname = String(u?.username || '').trim().toLowerCase();
        if (!uname) return;
        const existing = map.get(uname) || { ...u, username: uname, stores: [] };
        existing.stores.push({
          storeId: st.id,
          storeName: st.settings?.storeName || st.id,
          userId: u.id,
          name: u.name,
          status: u.status,
          roleId: u.roleId
        });
        map.set(uname, existing);
      });
    });
    const q = globalUserSearch.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      (u) =>
        (u.username || '').includes(q) ||
        (u.name || '').toLowerCase().includes(q)
    );
  }, [portalBranding?.globalUsers, stores, globalUserSearch]);

  const currentPortalBranding = {
    ...INITIAL_PORTAL_BRANDING,
    ...(portalBranding || {})
  };

  const currentAdminAuth = {
    ...INITIAL_SITE_ADMIN_AUTH,
    ...(siteAdminAuth || {})
  };

  if (!isOpen) return null;

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!storeName.trim()) {
      notify('Informe o nome da nova loja.', 'error');
      return;
    }

    const generatedCode =
      storeCode.trim() ||
      `${storeName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const createdStoreId = onCreateStore({
      storeName: storeName.trim(),
      storeCode: generatedCode,
      logoUrl: '',
      accentColor,
      seedDemoCatalog
    });

    setStoreName('');
    setStoreCode('');
    if (createdStoreId) setInspectedStoreId(createdStoreId);
    setAdminSection('lojas');
  };

  const handleCreateGlobalUserByAdmin = (e) => {
    e.preventDefault();
    const cleanUsername = newGlobalUsername.trim().toLowerCase().replace(/^@/, '');
    const cleanPassword = newGlobalPassword.trim();

    if (!cleanUsername || !cleanPassword) {
      notify('Preencha login e senha.', 'error');
      return;
    }

    const newAccount = {
      id: `usr-adm-${Date.now()}`,
      name: cleanUsername,
      username: cleanUsername,
      password: cleanPassword,
      roleId: 'role-staff',
      status: 'approved',
      isSiteAdmin: Boolean(newGlobalIsSiteAdmin),
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
    };

    setPortalBranding((prev) => ({
      ...INITIAL_PORTAL_BRANDING,
      ...(prev || {}),
      globalUsers: [
        ...(Array.isArray(prev?.globalUsers) ? prev.globalUsers : []).filter(
          (u) => (u.username || '').toLowerCase() !== cleanUsername
        ),
        newAccount
      ]
    }));

    setNewGlobalUsername('');
    setNewGlobalPassword('');
    setNewGlobalIsSiteAdmin(false);
    notify(`Usuário @${cleanUsername} salvo com sucesso!`);
  };

  const handleSupportApproveUser = (storeId, userId, asOwner = false) => {
    onUpdateStoreSupport(storeId, (st) => ({
      ...st,
      ownerId: asOwner ? userId : st.ownerId,
      users: (st.users || []).map((u) => {
        if (asOwner) {
          return u.id === userId
            ? { ...u, status: 'approved', roleId: 'role-owner', isUniqueOwner: true }
            : { ...u, isUniqueOwner: false };
        }
        return u.id === userId ? { ...u, status: 'approved' } : u;
      })
    }));
    notify(asOwner ? 'Usuário aprovado como Dono da loja!' : 'Solicitação aprovada!');
  };

  const handleStartEditStoreUser = (userObj) => {
    setEditingStoreUserId(userObj.id);
    setEditStoreUserForm({
      name: userObj.name || '',
      username: userObj.username || '',
      password: userObj.password || '123',
      roleId: userObj.roleId || 'role-staff',
      status: userObj.status || 'approved'
    });
  };

  const handleSaveStoreUserEdit = (storeId, userId) => {
    const cleanName = editStoreUserForm.name.trim();
    const cleanUser = editStoreUserForm.username.trim().toLowerCase().replace(/^@/, '');
    const cleanPass = editStoreUserForm.password.trim();
    if (!cleanName || !cleanUser || !cleanPass) {
      notify('Preencha nome, usuário e senha.', 'error');
      return;
    }

    onUpdateStoreSupport(storeId, (st) => {
      const isNowOwner = editStoreUserForm.roleId === 'role-owner';
      return {
        ...st,
        ownerId: isNowOwner ? userId : st.ownerId === userId ? null : st.ownerId,
        users: (st.users || []).map((u) => {
          if (u.id === userId) {
            return {
              ...u,
              name: cleanName,
              username: cleanUser,
              password: cleanPass,
              roleId: editStoreUserForm.roleId,
              status: editStoreUserForm.status,
              isUniqueOwner: isNowOwner ? true : false
            };
          }
          return isNowOwner ? { ...u, isUniqueOwner: false } : u;
        })
      };
    });

    setEditingStoreUserId(null);
    notify('Usuário da loja atualizado!');
  };

  const handleStartEditGlobalUser = (userObj) => {
    setEditingGlobalUsername(userObj.username);
    setEditGlobalForm({
      name: userObj.name || userObj.username || '',
      username: userObj.username || '',
      password: userObj.password || '123',
      avatar: userObj.avatar || '',
      isSiteAdmin: Boolean(userObj.isSiteAdmin)
    });
  };

  const handleGlobalAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processLocalImageFile(file, 240);
      setEditGlobalForm((prev) => ({ ...prev, avatar: dataUrl }));
      notify('Foto de perfil carregada!');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleSaveGlobalUserEdit = (originalUsername) => {
    const cleanName = editGlobalForm.name.trim();
    const cleanUser = editGlobalForm.username.trim().toLowerCase().replace(/^@/, '');
    const cleanPass = editGlobalForm.password.trim();
    if (!cleanName || !cleanUser || !cleanPass) {
      notify('Preencha nome, login e senha do perfil.', 'error');
      return;
    }

    setPortalBranding((prev) => {
      const list = Array.isArray(prev?.globalUsers) ? prev.globalUsers : [];
      const existsInGlobal = list.some(
        (u) => (u.username || '').toLowerCase() === originalUsername
      );
      const updatedList = existsInGlobal
        ? list.map((u) =>
            (u.username || '').toLowerCase() === originalUsername
              ? {
                  ...u,
                  name: cleanName,
                  username: cleanUser,
                  password: cleanPass,
                  avatar: editGlobalForm.avatar.trim() || u.avatar,
                  isSiteAdmin: Boolean(editGlobalForm.isSiteAdmin)
                }
              : u
          )
        : [
            ...list,
            {
              id: `usr-global-${Date.now()}`,
              name: cleanName,
              username: cleanUser,
              password: cleanPass,
              avatar:
                editGlobalForm.avatar.trim() ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
              roleId: 'role-staff',
              status: 'approved',
              isSiteAdmin: Boolean(editGlobalForm.isSiteAdmin)
            }
          ];

      return {
        ...INITIAL_PORTAL_BRANDING,
        ...(prev || {}),
        globalUsers: updatedList
      };
    });

    (Array.isArray(stores) ? stores : []).forEach((st) => {
      const hasUser = (st.users || []).some(
        (u) => (u.username || '').toLowerCase() === originalUsername
      );
      if (hasUser) {
        onUpdateStoreSupport(st.id, (currSt) => ({
          ...currSt,
          users: (currSt.users || []).map((u) =>
            (u.username || '').toLowerCase() === originalUsername
              ? {
                  ...u,
                  username: cleanUser,
                  password: cleanPass,
                  avatar: editGlobalForm.avatar.trim() || u.avatar,
                  isSiteAdmin: Boolean(editGlobalForm.isSiteAdmin)
                }
              : u
          )
        }));
      }
    });

    setEditingGlobalUsername(null);
    notify(`Perfil de @${cleanUser} atualizado em todo o sistema!`);
  };

  const handleDeleteGlobalUserCompletely = (targetUsername) => {
    const cleanTarget = String(targetUsername || '').toLowerCase();
    setPortalBranding((prev) => ({
      ...INITIAL_PORTAL_BRANDING,
      ...(prev || {}),
      globalUsers: (Array.isArray(prev?.globalUsers) ? prev.globalUsers : []).filter(
        (u) => (u.username || '').toLowerCase() !== cleanTarget
      )
    }));

    (Array.isArray(stores) ? stores : []).forEach((st) => {
      const hasUser = (st.users || []).some(
        (u) => (u.username || '').toLowerCase() === cleanTarget
      );
      if (hasUser) {
        onUpdateStoreSupport(st.id, (currSt) => ({
          ...currSt,
          users: (currSt.users || []).filter(
            (u) => (u.username || '').toLowerCase() !== cleanTarget
          )
        }));
      }
    });

    setConfirmDeleteGlobalUser(null);
    notify(`Usuário @${cleanTarget} excluído do portal e de todas as lojas.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0c0d10] text-zinc-100 flex flex-col w-full h-full overflow-hidden">
      <header className="border-b border-zinc-800/90 bg-[#111318] px-4 sm:px-8 pt-4 pb-3 space-y-3.5 shrink-0">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#14161b] border border-zinc-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-yellow-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white truncate">
                Painel ADM do Site
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 truncate">
                Gestão multi-lojas, aprovação de acessos e configurações globais
                {activeSiteAdminUser?.username ? ` • @${activeSiteAdminUser.username}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14161b] hover:bg-zinc-800 border border-zinc-700 text-xs sm:text-sm font-bold text-white transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Fechar Painel</span>
          </button>
        </div>

        <nav className="max-w-7xl mx-auto w-full flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'lojas', label: `Lojas (${stores.length})`, icon: Store },
            { id: 'criar_loja', label: 'Criar Loja', icon: Plus },
            { id: 'usuarios', label: `Usuários (${allSiteUsers.length})`, icon: UserCheck },
            { id: 'portal', label: 'Configurações do Portal', icon: Shield },
            { id: 'banco', label: 'Banco de Dados', icon: Database }
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = adminSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setAdminSection(item.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap border transition cursor-pointer ${
                  isSelected
                    ? 'bg-white text-zinc-950 border-white shadow-md'
                    : 'bg-[#14161b] text-zinc-200 hover:text-white hover:bg-zinc-800 border-zinc-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto w-full space-y-6">
          {adminSection === 'lojas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 space-y-3">
                {stores.map((st) => {
                  const pendingCount = (st.users || []).filter((u) => u.status === 'pending').length;
                  const isInspected = inspectedStore?.id === st.id;
                  return (
                    <div
                      key={st.id}
                      onClick={() => setInspectedStoreId(st.id)}
                      className={`bg-[#14161b] border rounded-2xl p-5 space-y-3 cursor-pointer transition ${
                        isInspected ? 'border-white' : 'border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-extrabold text-white">
                              {st.settings?.storeName || st.id}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                st.status === 'suspended'
                                  ? 'bg-red-500/20 text-red-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {st.status === 'suspended' ? 'Suspensa' : 'Ativa'}
                            </span>
                            {pendingCount > 0 && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                {pendingCount} pendente(s)
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-zinc-400 mt-1">
                            Código: {st.settings?.storeCode}
                          </p>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              const firstApproved = (st.users || []).find(
                                (u) => u.status === 'approved'
                              );
                              if (!firstApproved) {
                                notify('Aprove um usuário nesta loja primeiro.', 'error');
                                return;
                              }
                              onSelectStore(st.id, firstApproved.id);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
                          >
                            Entrar
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleStoreStatus(st.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 cursor-pointer"
                          >
                            {st.status === 'suspended' ? 'Ativar' : 'Suspender'}
                          </button>
                          {stores.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteStore(st.id)}
                              className="p-1.5 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {inspectedStore && (
                <div className="lg:col-span-6 bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      Suporte da Loja: {inspectedStore.settings?.storeName}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Edite dados da loja ou aprove solicitações pendentes.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateStoreSupport(inspectedStore.id, (st) => ({
                        ...st,
                        settings: {
                          ...st.settings,
                          storeName: supportName.trim() || st.settings.storeName,
                          storeCode: supportCode.trim() || st.settings.storeCode
                        }
                      }));
                      notify('Dados da loja atualizados!');
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Nome da Loja</label>
                      <input
                        type="text"
                        value={supportName}
                        onChange={(e) => setSupportName(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Código da Loja</label>
                      <input
                        type="text"
                        value={supportCode}
                        onChange={(e) => setSupportCode(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs font-mono text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer"
                    >
                      Salvar Alterações
                    </button>
                  </form>

                  <div className="space-y-2.5 pt-3 border-t border-zinc-800">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Usuários da Loja ({(inspectedStore.users || []).length})
                    </h4>
                    {(inspectedStore.users || []).length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Nenhum usuário vinculado a esta loja ainda.
                      </p>
                    ) : (
                      (inspectedStore.users || []).map((u) => {
                        const storeRolesList = inspectedStore.roles || INITIAL_ROLES;
                        const roleObj = storeRolesList.find((r) => r.id === u.roleId);
                        const isEditingThisUser = editingStoreUserId === u.id;

                        return (
                          <div
                            key={u.id}
                            className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-xl text-xs space-y-3"
                          >
                            {isEditingThisUser ? (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                                      Nome na Loja (RP)
                                    </label>
                                    <input
                                      type="text"
                                      value={editStoreUserForm.name}
                                      onChange={(e) =>
                                        setEditStoreUserForm((prev) => ({
                                          ...prev,
                                          name: e.target.value
                                        }))
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                                      Usuário (Login)
                                    </label>
                                    <input
                                      type="text"
                                      value={editStoreUserForm.username}
                                      onChange={(e) =>
                                        setEditStoreUserForm((prev) => ({
                                          ...prev,
                                          username: e.target.value
                                        }))
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <div>
                                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                                      Senha
                                    </label>
                                    <input
                                      type="text"
                                      value={editStoreUserForm.password}
                                      onChange={(e) =>
                                        setEditStoreUserForm((prev) => ({
                                          ...prev,
                                          password: e.target.value
                                        }))
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                                      Cargo
                                    </label>
                                    <select
                                      value={editStoreUserForm.roleId}
                                      onChange={(e) =>
                                        setEditStoreUserForm((prev) => ({
                                          ...prev,
                                          roleId: e.target.value
                                        }))
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                    >
                                      {storeRolesList.map((r) => (
                                        <option key={r.id} value={r.id}>
                                          {r.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-zinc-400 mb-0.5">
                                      Status
                                    </label>
                                    <select
                                      value={editStoreUserForm.status}
                                      onChange={(e) =>
                                        setEditStoreUserForm((prev) => ({
                                          ...prev,
                                          status: e.target.value
                                        }))
                                      }
                                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                    >
                                      <option value="approved">Aprovado</option>
                                      <option value="pending">Pendente</option>
                                    </select>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingStoreUserId(null)}
                                    className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 font-semibold cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveStoreUserEdit(inspectedStore.id, u.id)
                                    }
                                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                                  >
                                    Salvar Usuário
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <img
                                    src={
                                      u.avatar ||
                                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                                    }
                                    alt={u.name}
                                    className="w-9 h-9 rounded-full object-cover border border-zinc-700"
                                  />
                                  <div>
                                    <p className="font-bold text-white">
                                      {u.name}{' '}
                                      <span className="text-zinc-400">(@{u.username})</span>
                                    </p>
                                    <p className="text-[11px] text-zinc-400">
                                      Cargo: <strong className="text-zinc-200">{roleObj?.name || 'Membro'}</strong> • Status:{' '}
                                      <span
                                        className={
                                          u.status === 'approved'
                                            ? 'text-emerald-400 font-semibold'
                                            : 'text-amber-300 font-semibold'
                                        }
                                      >
                                        {u.status === 'approved' ? 'Aprovado' : 'Pendente'}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {u.status !== 'approved' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSupportApproveUser(inspectedStore.id, u.id, true)
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-yellow-400 text-zinc-950 font-extrabold cursor-pointer"
                                      >
                                        Aprovar Dono
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSupportApproveUser(inspectedStore.id, u.id, false)
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                                      >
                                        Aprovar
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditStoreUser(u)}
                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateStoreSupport(inspectedStore.id, (st) => ({
                                        ...st,
                                        users: (st.users || []).filter((item) => item.id !== u.id)
                                      }));
                                      notify('Usuário removido desta loja.');
                                    }}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                    title="Excluir usuário da loja"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {adminSection === 'criar_loja' && (
            <form
              onSubmit={handleCreateSubmit}
              className="max-w-xl bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-4"
            >
              <div>
                <h3 className="text-base font-extrabold text-white">Criar Nova Loja</h3>
                <p className="text-xs text-zinc-400">
                  Crie uma nova instância independente de restaurante / empresa no sistema.
                </p>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nome da Loja</label>
                <input
                  type="text"
                  placeholder="Ex: Burger Shot Downtown"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Código da Loja (deixe vazio para gerar automaticamente)
                </label>
                <input
                  type="text"
                  placeholder="Ex: burgershot-rp-01"
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedDemoCatalog}
                  onChange={(e) => setSeedDemoCatalog(e.target.checked)}
                  className="accent-white"
                />
                <span>Iniciar com cardápio e insumos de exemplo</span>
              </label>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-extrabold text-xs cursor-pointer"
              >
                Criar Loja Agora
              </button>
            </form>
          )}

          {adminSection === 'usuarios' && (
            <div className="space-y-5">
              <form
                onSubmit={handleCreateGlobalUserByAdmin}
                className="bg-[#14161b] border border-zinc-800 rounded-2xl p-5 space-y-4 text-xs"
              >
                <h3 className="text-base font-extrabold text-white">Cadastrar / Atualizar Usuário</h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-zinc-400 mb-1">Usuário (Login)</label>
                    <input
                      type="text"
                      placeholder="Ex: joao.rp"
                      value={newGlobalUsername}
                      onChange={(e) => setNewGlobalUsername(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-zinc-400 mb-1">Senha</label>
                    <input
                      type="text"
                      placeholder="Senha"
                      value={newGlobalPassword}
                      onChange={(e) => setNewGlobalPassword(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center pb-2">
                    <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newGlobalIsSiteAdmin}
                        onChange={(e) => setNewGlobalIsSiteAdmin(e.target.checked)}
                        className="accent-yellow-300"
                      />
                      <span>ADM Site</span>
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-[#14161b] border border-zinc-800 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-white">
                    Todos os Perfis de Usuários ({allSiteUsers.length})
                  </h3>
                  <input
                    type="text"
                    placeholder="Buscar por nome ou @usuário..."
                    value={globalUserSearch}
                    onChange={(e) => setGlobalUserSearch(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                </div>

                <div className="space-y-2.5">
                  {allSiteUsers.map((u) => {
                    const isEditingGlobal = editingGlobalUsername === u.username;
                    return (
                      <div
                        key={u.username}
                        className="bg-zinc-900/80 border border-zinc-800 p-3.5 rounded-xl text-xs space-y-3"
                      >
                        {isEditingGlobal ? (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div>
                                <label className="block text-[10px] text-zinc-400 mb-1">
                                  Nome de Exibição
                                </label>
                                <input
                                  type="text"
                                  value={editGlobalForm.name}
                                  onChange={(e) =>
                                    setEditGlobalForm((prev) => ({
                                      ...prev,
                                      name: e.target.value
                                    }))
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-zinc-400 mb-1">
                                  Usuário (Login)
                                </label>
                                <input
                                  type="text"
                                  value={editGlobalForm.username}
                                  onChange={(e) =>
                                    setEditGlobalForm((prev) => ({
                                      ...prev,
                                      username: e.target.value
                                    }))
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-zinc-400 mb-1">
                                  Senha
                                </label>
                                <input
                                  type="text"
                                  value={editGlobalForm.password}
                                  onChange={(e) =>
                                    setEditGlobalForm((prev) => ({
                                      ...prev,
                                      password: e.target.value
                                    }))
                                  }
                                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                                />
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                              <input
                                type="text"
                                placeholder="URL do avatar (opcional)"
                                value={editGlobalForm.avatar}
                                onChange={(e) =>
                                  setEditGlobalForm((prev) => ({
                                    ...prev,
                                    avatar: e.target.value
                                  }))
                                }
                                className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <label className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Foto do PC</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleGlobalAvatarUpload}
                                  className="hidden"
                                />
                              </label>
                              <label className="flex items-center gap-1.5 text-xs text-white cursor-pointer shrink-0">
                                <input
                                  type="checkbox"
                                  checked={editGlobalForm.isSiteAdmin}
                                  onChange={(e) =>
                                    setEditGlobalForm((prev) => ({
                                      ...prev,
                                      isSiteAdmin: e.target.checked
                                    }))
                                  }
                                  className="accent-yellow-300"
                                />
                                <span>ADM Site</span>
                              </label>
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingGlobalUsername(null)}
                                className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveGlobalUserEdit(u.username)}
                                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                              >
                                Salvar Perfil
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  u.avatar ||
                                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                                }
                                alt={u.name || u.username}
                                className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                              />
                              <div>
                                <p className="font-bold text-white text-sm">
                                  {u.name || u.username}{' '}
                                  <span className="text-xs font-normal text-zinc-400">
                                    (@{u.username})
                                  </span>
                                  {u.isSiteAdmin && (
                                    <span className="ml-2 px-2 py-0.5 rounded bg-yellow-400/20 text-yellow-200 text-[10px]">
                                      ADM
                                    </span>
                                  )}
                                </p>
                                <p className="text-zinc-400">
                                  Senha: <span className="font-mono text-zinc-300">{u.password}</span> •
                                  Lojas vinculadas: {u.stores.length}
                                  {u.stores.length > 0 &&
                                    ` (${u.stores.map((s) => s.storeName).join(', ')})`}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleStartEditGlobalUser(u)}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold cursor-pointer"
                              >
                                Editar Perfil
                              </button>

                              {confirmDeleteGlobalUser === u.username ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteGlobalUserCompletely(u.username)}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGlobalUser(null)}
                                    className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer"
                                  >
                                    X
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteGlobalUser(u.username)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                  title="Excluir usuário do sistema"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {adminSection === 'portal' && (
            <div className="max-w-2xl bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  Configurações do Portal & Credenciais ADM
                </h3>
                <p className="text-xs text-zinc-400">
                  Personalize a tela inicial de login e a senha master do administrador.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Título do Portal</label>
                  <input
                    type="text"
                    value={currentPortalBranding.title}
                    onChange={(e) =>
                      setPortalBranding((prev) => ({
                        ...INITIAL_PORTAL_BRANDING,
                        ...(prev || {}),
                        title: e.target.value
                      }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Subtítulo do Portal</label>
                  <input
                    type="text"
                    value={currentPortalBranding.subtitle}
                    onChange={(e) =>
                      setPortalBranding((prev) => ({
                        ...INITIAL_PORTAL_BRANDING,
                        ...(prev || {}),
                        subtitle: e.target.value
                      }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-800">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Usuário ADM Master</label>
                  <input
                    type="text"
                    value={currentAdminAuth.username}
                    onChange={(e) =>
                      setSiteAdminAuth((prev) => ({
                        ...INITIAL_SITE_ADMIN_AUTH,
                        ...(prev || {}),
                        username: e.target.value
                      }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Senha ADM Master</label>
                  <input
                    type="text"
                    value={currentAdminAuth.password}
                    onChange={(e) =>
                      setSiteAdminAuth((prev) => ({
                        ...INITIAL_SITE_ADMIN_AUTH,
                        ...(prev || {}),
                        password: e.target.value
                      }))
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {adminSection === 'banco' && (
            <div className="max-w-2xl bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-400" />
                    <span>Conexão com Supabase (Banco de Dados)</span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Configure a Project URL e a Anon Key para sincronizar todas as lojas na nuvem.
                  </p>
                </div>

                {syncStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                    <Cloud className="w-4 h-4" /> Supabase Online (Sincronizado)
                  </span>
                ) : syncStatus === 'loading' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-bold">
                    Conectando...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                    <CloudOff className="w-4 h-4" /> Modo Local (Desconectado)
                  </span>
                )}
              </div>

              {syncError && (
                <div className="bg-red-950/60 border border-red-700/70 text-red-200 rounded-xl p-3.5 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Diagnóstico da Falha de Conexão:</span>
                  </div>
                  <p className="pl-6 leading-relaxed">{syncError}</p>
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanUrl = normalizeSupabaseUrl(sbUrlInput);
                  const cleanKey = sbKeyInput.trim();
                  if (!cleanUrl || !cleanKey) {
                    notify('Preencha a Project URL e a Anon Key do Supabase.', 'error');
                    return;
                  }
                  setIsTestingSb(true);
                  await onSaveSupabaseConfig(cleanUrl, cleanKey);
                  setIsTestingSb(false);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Project URL (`VITE_SUPABASE_URL`)
                  </label>
                  <input
                    type="text"
                    placeholder="https://seu-projeto.supabase.co"
                    value={sbUrlInput}
                    onChange={(e) => setSbUrlInput(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Anon / Public Key (`VITE_SUPABASE_ANON_KEY`)
                  </label>
                  <input
                    type="password"
                    placeholder="Cole sua chave pública anon aqui..."
                    value={sbKeyInput}
                    onChange={(e) => setSbKeyInput(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                  {(supabaseConfig?.url || supabaseConfig?.anonKey) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSbUrlInput('');
                        setSbKeyInput('');
                        onClearSupabaseConfig();
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 hover:border-red-500/40 text-xs font-bold text-zinc-300 hover:text-red-300 cursor-pointer"
                    >
                      Desconectar
                    </button>
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    {syncStatus === 'connected' && typeof onForceSyncNow === 'function' && (
                      <button
                        type="button"
                        onClick={onForceSyncNow}
                        className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Forçar Sincronização</span>
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={isTestingSb}
                      className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-extrabold cursor-pointer"
                    >
                      {isTestingSb ? 'Testando Conexão...' : 'Salvar e Conectar ao Supabase'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL (COM SINCRONIZAÇÃO SUPABASE + FALLBACK LOCALSTORAGE)
// ============================================================================
export default function App() {
  const [appState, setAppState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.stores) && parsed.stores.length > 0) {
          return parsed;
        }
      }
    } catch (_) {}
    return buildDefaultAppState();
  });

  const [supabaseConfig, setSupabaseConfig] = useState(() => getStoredSupabaseConfig());
  const [syncStatus, setSyncStatus] = useState(
    initialSbCfg.url && initialSbCfg.anonKey ? 'loading' : 'local'
  );
  const [syncError, setSyncError] = useState('');
  const [syncTriggerCount, setSyncTriggerCount] = useState(0);
  const isRemoteUpdateRef = useRef(false);
  const saveTimeoutRef = useRef(null);

  const [activeStoreId, setActiveStoreId] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [activeTab, setActiveTab] = useState('vendas');
  const [isSiteAdminOpen, setIsSiteAdminOpen] = useState(false);
  const [activeSiteAdminUser, setActiveSiteAdminUser] = useState(null);
  const [isSelfProfileOpen, setIsSelfProfileOpen] = useState(false);
  const [selfName, setSelfName] = useState('');
  const [selfPassword, setSelfPassword] = useState('');
  const [selfAvatar, setSelfAvatar] = useState('');
  const [toast, setToast] = useState(null);
  const [hashRoute, setHashRoute] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );

  useEffect(() => {
    const onHashChange = () => setHashRoute(window.location.hash || '');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Carrega estado inicial do Supabase e sincroniza periodicamente
  useEffect(() => {
    let isMounted = true;
    let pollTimer = null;

    const connectAndSync = async () => {
      if (!supabaseConfig?.url || !supabaseConfig?.anonKey) {
        supabase = null;
        if (isMounted) {
          setSyncStatus('local');
          setSyncError('');
        }
        return;
      }

      if (isMounted) {
        setSyncStatus('loading');
        setSyncError('');
      }
      const client = initSupabaseClient(supabaseConfig.url, supabaseConfig.anonKey);

      if (!client) {
        if (isMounted) setSyncStatus('local');
        return;
      }

      try {
        const row = await client.fetchMainState();
        if (!isMounted) return;

        if (row?.data && Array.isArray(row.data.stores) && row.data.stores.length > 0) {
          isRemoteUpdateRef.current = true;
          setAppState(row.data);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(row.data));
          } catch (_) {}
        } else {
          await client.upsertMainState(appState);
        }

        if (isMounted) {
          setSyncStatus('connected');
          setSyncError('');
        }

        pollTimer = setInterval(async () => {
          if (!supabase || saveTimeoutRef.current) return;
          try {
            const latest = await supabase.fetchMainState();
            if (
              latest?.data &&
              Array.isArray(latest.data.stores) &&
              latest.data.stores.length > 0
            ) {
              const incomingJson = JSON.stringify(latest.data);
              const currentJson = localStorage.getItem(STORAGE_KEY);
              if (incomingJson !== currentJson) {
                isRemoteUpdateRef.current = true;
                setAppState(latest.data);
                localStorage.setItem(STORAGE_KEY, incomingJson);
              }
            }
          } catch (_) {}
        }, 6000);
      } catch (err) {
        if (isMounted) {
          setSyncStatus('local');
          setSyncError(
            err?.message ||
              'Não foi possível alcançar o Supabase. Verifique a URL, a Anon Key e se o script SQL foi executado.'
          );
        }
      }
    };

    connectAndSync();

    return () => {
      isMounted = false;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [supabaseConfig?.url, supabaseConfig?.anonKey, syncTriggerCount]);

  // Salva no localStorage e sincroniza com Supabase
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (_) {}

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    if (!supabase) return;

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      saveTimeoutRef.current = null;
      try {
        await supabase.upsertMainState(appState);
        setSyncStatus('connected');
        setSyncError('');
      } catch (err) {
        setSyncError(err?.message || 'Erro ao enviar alterações para o Supabase.');
      }
    }, 350);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, [appState]);

  const notify = (message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const handleSaveSupabaseConfig = async (url, anonKey) => {
    const cleanUrl = normalizeSupabaseUrl(url);
    const cleanKey = String(anonKey || '').trim();
    try {
      localStorage.setItem(
        SUPABASE_CONFIG_KEY,
        JSON.stringify({ url: cleanUrl, anonKey: cleanKey })
      );
    } catch (_) {}
    setSupabaseConfig({ url: cleanUrl, anonKey: cleanKey });
    setSyncTriggerCount((c) => c + 1);
    notify('Testando e conectando ao Supabase...');
  };

  const handleForceSyncNow = async () => {
    if (!supabase) return;
    try {
      await supabase.upsertMainState(appState);
      setSyncStatus('connected');
      setSyncError('');
      notify('Dados sincronizados com o Supabase!');
    } catch (err) {
      setSyncError(err?.message || 'Falha ao sincronizar.');
      notify('Falha ao sincronizar com o Supabase.', 'error');
    }
  };

  const handleClearSupabaseConfig = () => {
    try {
      localStorage.removeItem(SUPABASE_CONFIG_KEY);
    } catch (_) {}
    supabase = null;
    setSupabaseConfig({ url: '', anonKey: '' });
    setSyncStatus('local');
    setSyncError('');
    notify('Banco de dados desconectado. Operando em Modo Local.');
  };

  const stores = appState.stores || [];
  const activeStore = useMemo(
    () => stores.find((s) => s.id === activeStoreId) || stores[0] || null,
    [stores, activeStoreId]
  );

  const updateActiveStore = (updater) => {
    if (!activeStore) return;
    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).map((st) =>
        st.id === activeStore.id ? (typeof updater === 'function' ? updater(st) : updater) : st
      )
    }));
  };

  const setPortalBranding = (updater) => {
    setAppState((prev) => ({
      ...prev,
      portalBranding:
        typeof updater === 'function' ? updater(prev.portalBranding) : updater
    }));
  };

  const setSiteAdminAuth = (updater) => {
    setAppState((prev) => ({
      ...prev,
      siteAdminAuth:
        typeof updater === 'function' ? updater(prev.siteAdminAuth) : updater
    }));
  };

  const sendDiscordWebhook = async (webhookConfig, variables = {}) => {
    const cleanUrl = String(webhookConfig?.url || '').trim();
    if (!cleanUrl || !cleanUrl.startsWith('http')) {
      return { sent: false };
    }

    const resolveVar = (key) => {
      if (key === 'dateTime' && !variables.dateTime) {
        return formatDateTime(new Date().toISOString());
      }
      return String(variables[key] ?? '-');
    };

    const hexColor = String(webhookConfig.color || '#facc15').replace('#', '');
    const numericColor = parseInt(hexColor, 16) || 16436245;

    const fields = (Array.isArray(webhookConfig.fields) ? webhookConfig.fields : []).map((f) => ({
      name: f.name || f.source,
      value: resolveVar(f.source),
      inline: Boolean(f.inline)
    }));

    const embed = {
      title: webhookConfig.title || 'Notificação',
      color: numericColor,
      fields,
      timestamp: new Date().toISOString()
    };

    if (webhookConfig.description && webhookConfig.description.trim()) {
      embed.description = webhookConfig.description.trim();
    }

    const body = {
      username: webhookConfig.username || activeStore?.settings?.storeName || 'The Hen House',
      embeds: [embed]
    };

    if (webhookConfig.avatarUrl && webhookConfig.avatarUrl.startsWith('http')) {
      body.avatar_url = webhookConfig.avatarUrl.trim();
    }

    try {
      const resp = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return { sent: resp.ok };
    } catch (_) {
      return { sent: false };
    }
  };

  const currentUser = useMemo(() => {
    if (!activeStore || !currentUserId) return null;
    return (activeStore.users || []).find((u) => u.id === currentUserId) || null;
  }, [activeStore, currentUserId]);

  // Rota pública do cardápio: #/cardapio/<storeCode>
  if (hashRoute.startsWith('#/cardapio/')) {
    const requestedCode = decodeURIComponent(hashRoute.replace('#/cardapio/', '')).toLowerCase();
    const matchedMenuStore =
      stores.find(
        (s) => (s.settings?.storeCode || '').toLowerCase() === requestedCode
      ) || activeStore;

    return (
      <PublicCustomerMenuPage
        store={matchedMenuStore}
        onExitToSystem={() => {
          window.location.hash = '';
        }}
      />
    );
  }

  const handleCreateStore = ({ storeName, storeCode, logoUrl, accentColor, seedDemoCatalog }) => {
    const newId = `store-${Date.now()}`;
    const newStore = createInitialStoreSnapshot({
      id: newId,
      storeName,
      storeCode,
      logoUrl,
      accentColor,
      withoutOwner: true,
      seedDemoCatalog
    });
    setAppState((prev) => ({
      ...prev,
      stores: [...(prev.stores || []), newStore]
    }));
    notify(`Loja "${storeName}" criada!`);
    return newId;
  };

  const handleToggleStoreStatus = (storeId) => {
    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).map((st) =>
        st.id === storeId
          ? { ...st, status: st.status === 'suspended' ? 'active' : 'suspended' }
          : st
      )
    }));
    notify('Status da loja atualizado.');
  };

  const handleDeleteStore = (storeId) => {
    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).filter((st) => st.id !== storeId)
    }));
    if (activeStoreId === storeId) {
      setActiveStoreId(null);
      setCurrentUserId(null);
    }
    notify('Loja removida.');
  };

  const handleUpdateStoreSupport = (storeId, updater) => {
    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).map((st) => (st.id === storeId ? updater(st) : st))
    }));
  };

  const handleRequestAccessToStore = (storeId, newUserObj) => {
    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).map((st) =>
        st.id === storeId
          ? {
              ...st,
              users: [...(st.users || []), newUserObj]
            }
          : st
      )
    }));
  };

  const handleSaveStoreAsSystemDefault = () => {
    if (!activeStore) return;
    const clonedCategories = (activeStore.categories || []).map((c) => ({ ...c }));
    const clonedIngredients = (activeStore.ingredients || []).map((i) => ({
      ...i,
      recipe: [...(i.recipe || [])]
    }));
    const clonedProducts = (activeStore.products || []).map((p) => ({
      ...p,
      recipe: [...(p.recipe || [])]
    }));

    try {
      localStorage.setItem(
        CUSTOM_DEFAULT_CATALOG_KEY,
        JSON.stringify({
          categories: clonedCategories,
          ingredients: clonedIngredients,
          products: clonedProducts
        })
      );
    } catch (_) {}

    setAppState((prev) => ({
      ...prev,
      stores: (prev.stores || []).map((st) =>
        st.id === 'store-default' || st.id === activeStore.id
          ? {
              ...st,
              categories: clonedCategories.map((c) => ({ ...c })),
              ingredients: clonedIngredients.map((i) => ({ ...i, recipe: [...(i.recipe || [])] })),
              products: clonedProducts.map((p) => ({ ...p, recipe: [...(p.recipe || [])] }))
            }
          : st
      )
    }));

    addLog(
      'Loja padrão atualizada',
      `${clonedIngredients.length} insumo(s) e ${clonedProducts.length} produto(s) salvos como padrão`
    );
    notify('Loja padrão atualizada com os itens atuais!');
  };

  const handleOpenSelfProfile = () => {
    if (!currentUser) return;
    setSelfName(currentUser.name || '');
    setSelfPassword(currentUser.password || '');
    setSelfAvatar(currentUser.avatar || '');
    setIsSelfProfileOpen(true);
  };

  const handleSelfAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processLocalImageFile(file, 240);
      setSelfAvatar(dataUrl);
      notify('Foto de perfil carregada!');
    } catch (err) {
      notify(err.message, 'error');
    }
    e.target.value = '';
  };

  const handleSaveSelfProfile = (e) => {
    e.preventDefault();
    if (!currentUser || !activeStore) return;
    const cleanName = selfName.trim();
    const cleanPass = selfPassword.trim();
    if (!cleanName || !cleanPass) {
      notify('Nome e senha não podem ficar vazios.', 'error');
      return;
    }

    const updatedAvatar = selfAvatar.trim() || currentUser.avatar;
    const uname = (currentUser.username || '').toLowerCase();

    updateActiveStore((st) => ({
      ...st,
      users: (st.users || []).map((u) =>
        u.id === currentUser.id
          ? { ...u, name: cleanName, password: cleanPass, avatar: updatedAvatar }
          : u
      )
    }));

    setPortalBranding((prev) => ({
      ...INITIAL_PORTAL_BRANDING,
      ...(prev || {}),
      globalUsers: (Array.isArray(prev?.globalUsers) ? prev.globalUsers : []).map((u) =>
        (u.username || '').toLowerCase() === uname
          ? { ...u, name: cleanName, password: cleanPass, avatar: updatedAvatar }
          : u
      )
    }));

    setIsSelfProfileOpen(false);
    notify('Seu perfil foi atualizado!');
  };

  const getRecipeSummary = (prod) => {
    if (!prod?.recipe || prod.recipe.length === 0) return 'Produto pronto (sem receita)';
    return prod.recipe
      .map((r) => {
        const ing = storeIngredients.find((i) => i.id === r.ingredientId);
        return `${r.qty}x ${ing?.name || 'Insumo'}`;
      })
      .join(', ');
  };

  const handleTransferOwnership = (targetUserId, unlinkSelf) => {
    const target = storeUsers.find((u) => u.id === targetUserId);
    if (!target) return;

    updateActiveStore((st) => {
      let nextUsers = (st.users || []).map((u) =>
        u.id === targetUserId
          ? { ...u, status: 'approved', roleId: 'role-owner', isUniqueOwner: true }
          : { ...u, isUniqueOwner: false }
      );
      if (unlinkSelf) {
        nextUsers = nextUsers.filter((u) => u.id !== currentUser.id);
      }
      return {
        ...st,
        ownerId: targetUserId,
        users: nextUsers
      };
    });

    notify(`Posse transferida para ${target.name}!`);
    if (unlinkSelf) {
      setCurrentUserId(null);
      setActiveStoreId(null);
    }
  };

  if (!activeStore || !currentUser) {
    return (
      <>
        <AuthGate
          users={activeStore?.users || INITIAL_USERS}
          setUsers={(updater) =>
            updateActiveStore((st) => ({
              ...st,
              users: typeof updater === 'function' ? updater(st.users || []) : updater
            }))
          }
          roles={activeStore?.roles || INITIAL_ROLES}
          settings={activeStore?.settings || INITIAL_SETTINGS}
          portalBranding={appState.portalBranding}
          setPortalBranding={setPortalBranding}
          onLoginSuccess={(userId) => {
            if (activeStore) setActiveStoreId(activeStore.id);
            setCurrentUserId(userId);
          }}
          onOpenSiteAdmin={(adminUserObj) => {
            setActiveSiteAdminUser(adminUserObj || null);
            setIsSiteAdminOpen(true);
          }}
          siteAdminAuth={appState.siteAdminAuth}
          stores={stores}
          onSelectStore={(stId, usrId) => {
            setActiveStoreId(stId);
            setCurrentUserId(usrId);
            setIsSiteAdminOpen(false);
          }}
          onRequestAccessToStore={handleRequestAccessToStore}
        />

        <SiteAdminModal
          isOpen={isSiteAdminOpen}
          onClose={() => setIsSiteAdminOpen(false)}
          activeSiteAdminUser={activeSiteAdminUser}
          stores={stores}
          activeStoreId={activeStore?.id || ''}
          onSelectStore={(stId, usrId) => {
            setActiveStoreId(stId);
            setCurrentUserId(usrId);
            setIsSiteAdminOpen(false);
          }}
          onCreateStore={handleCreateStore}
          onToggleStoreStatus={handleToggleStoreStatus}
          onDeleteStore={handleDeleteStore}
          onUpdateStoreSupport={handleUpdateStoreSupport}
          portalBranding={appState.portalBranding}
          setPortalBranding={setPortalBranding}
          siteAdminAuth={appState.siteAdminAuth}
          setSiteAdminAuth={setSiteAdminAuth}
          supabaseConfig={supabaseConfig}
          syncStatus={syncStatus}
          syncError={syncError}
          onSaveSupabaseConfig={handleSaveSupabaseConfig}
          onForceSyncNow={handleForceSyncNow}
          onClearSupabaseConfig={handleClearSupabaseConfig}
          notify={notify}
        />

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-zinc-900 border border-zinc-700 text-white px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2
              className={`w-4 h-4 ${
                toast.type === 'error' ? 'text-red-400' : 'text-emerald-400'
              }`}
            />
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  const storeSettings = activeStore.settings || INITIAL_SETTINGS;
  const storeRoles = activeStore.roles || INITIAL_ROLES;
  const storeUsers = activeStore.users || [];
  const storeCategories = activeStore.categories || [];
  const storeIngredients = activeStore.ingredients || [];
  const storeProducts = activeStore.products || [];
  const storeFreights = activeStore.freights || INITIAL_FREIGHTS;
  const storeSales = activeStore.sales || [];
  const storeMovements = activeStore.stockMovements || [];
  const storeOrders = activeStore.supplyOrders || [];
  const storeLogs = activeStore.logs || [];

  const currentRole =
    storeRoles.find((r) => r.id === currentUser.roleId) || storeRoles[0];
  const isManagerOrOwner = Boolean(
    currentRole?.isManager || currentUser.isUniqueOwner || activeStore.ownerId === currentUser.id
  );
  const isUniqueStoreOwner = Boolean(
    currentUser.isUniqueOwner || activeStore.ownerId === currentUser.id
  );

  const addLog = (action, details = '') => {
    updateActiveStore((st) => ({
      ...st,
      logs: [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          date: new Date().toISOString(),
          action,
          by: currentUser.name,
          details
        },
        ...(st.logs || []).slice(0, 199)
      ]
    }));
  };

  const navItems = [
    { id: 'vendas', label: 'Vendas', icon: ShoppingCart },
    { id: 'estoque', label: 'Estoque', icon: Package },
    { id: 'consumo', label: 'Consumo', icon: Utensils },
    { id: 'pedidos', label: 'Pedidos', icon: ClipboardList },
    { id: 'colheita', label: 'Colheita', icon: ChefHat },
    { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
    { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
    { id: 'comissoes', label: 'Comissões', icon: BadgeDollarSign },
    { id: 'configuracoes', label: 'Configurações', icon: Settings }
  ];

  const resolvedActiveTab = activeTab === 'cardapio' ? 'vendas' : activeTab;

  return (
    <div
      style={{
        backgroundColor: storeSettings.theme?.bgColor || '#09090b',
        color: storeSettings.theme?.textColor || '#fafafa'
      }}
      className="min-h-screen flex flex-col"
    >
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-[#0e0e11]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {storeSettings.logoUrl ? (
              <img
                src={storeSettings.logoUrl}
                alt={storeSettings.storeName}
                className="w-10 h-10 rounded-xl object-cover border border-zinc-700 shrink-0"
              />
            ) : (
              <HenHouseLogo className="w-10 h-10 rounded-xl shrink-0" />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-white truncate">
                  {storeSettings.storeName}
                </h1>
                {syncStatus === 'connected' ? (
                  <span
                    title="Sincronizado com Supabase"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"
                  >
                    <Cloud className="w-3 h-3" /> Online
                  </span>
                ) : (
                  <span
                    title="Dados salvos apenas neste navegador"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 text-[10px] font-bold"
                  >
                    <CloudOff className="w-3 h-3" /> Local
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 truncate">
                {currentUser.name} • {currentRole?.name || 'Membro'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenSelfProfile}
              title="Editar meu perfil"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-white cursor-pointer"
            >
              <img
                src={
                  currentUser.avatar ||
                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                }
                alt={currentUser.name}
                className="w-6 h-6 rounded-full object-cover border border-zinc-700"
              />
              <span className="hidden sm:inline">Meu Perfil</span>
            </button>

            {(currentUser.isSiteAdmin ||
              currentUser.username ===
                (appState.siteAdminAuth?.username || INITIAL_SITE_ADMIN_AUTH.username)) && (
              <button
                type="button"
                onClick={() => {
                  setActiveSiteAdminUser(currentUser);
                  setIsSiteAdminOpen(true);
                }}
                className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-yellow-300 flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>ADM Site</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setCurrentUserId(null);
                setActiveStoreId(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-400" />
              <span>Sair / Trocar Loja</span>
            </button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'bg-zinc-900/80 text-zinc-300 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {resolvedActiveTab === 'vendas' && (
          <SalesTab
            categories={storeCategories}
            products={storeProducts}
            setProducts={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                products: typeof updater === 'function' ? updater(st.products || []) : updater
              }))
            }
            ingredients={storeIngredients}
            setIngredients={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                ingredients:
                  typeof updater === 'function' ? updater(st.ingredients || []) : updater
              }))
            }
            freights={storeFreights}
            settings={storeSettings}
            currentUser={currentUser}
            currentRole={currentRole}
            onRegisterSale={(newSale) => {
              updateActiveStore((st) => ({
                ...st,
                sales: [newSale, ...(st.sales || [])]
              }));
              addLog('Venda registrada', `${newSale.clientName} (${formatMoney(newSale.total)})`);
            }}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}

        {activeTab === 'estoque' && (
          <StockTab
            ingredients={storeIngredients}
            setIngredients={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                ingredients:
                  typeof updater === 'function' ? updater(st.ingredients || []) : updater
              }))
            }
            products={storeProducts}
            setProducts={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                products: typeof updater === 'function' ? updater(st.products || []) : updater
              }))
            }
            stockMovements={storeMovements}
            setStockMovements={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                stockMovements:
                  typeof updater === 'function' ? updater(st.stockMovements || []) : updater
              }))
            }
            settings={storeSettings}
            currentUser={currentUser}
            isManagerOrOwner={isManagerOrOwner}
            onSaveAsSystemDefault={handleSaveStoreAsSystemDefault}
            addLog={addLog}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}

        {activeTab === 'consumo' && (
          <ConsumeTab
            products={storeProducts}
            setProducts={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                products: typeof updater === 'function' ? updater(st.products || []) : updater
              }))
            }
            setStockMovements={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                stockMovements:
                  typeof updater === 'function' ? updater(st.stockMovements || []) : updater
              }))
            }
            settings={storeSettings}
            currentUser={currentUser}
            addLog={addLog}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}

        {activeTab === 'pedidos' && (
          <OrdersTab
            ingredients={storeIngredients}
            setIngredients={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                ingredients:
                  typeof updater === 'function' ? updater(st.ingredients || []) : updater
              }))
            }
            products={storeProducts}
            supplyOrders={storeOrders}
            setSupplyOrders={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                supplyOrders:
                  typeof updater === 'function' ? updater(st.supplyOrders || []) : updater
              }))
            }
            setStockMovements={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                stockMovements:
                  typeof updater === 'function' ? updater(st.stockMovements || []) : updater
              }))
            }
            settings={storeSettings}
            currentUser={currentUser}
            isManagerOrOwner={isManagerOrOwner}
            addLog={addLog}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}

        {activeTab === 'colheita' && (
          <HarvestTab ingredients={storeIngredients} notify={notify} />
        )}

        {activeTab === 'estatisticas' && (
          <StatsTab
            sales={storeSales}
            setSales={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                sales: typeof updater === 'function' ? updater(st.sales || []) : updater
              }))
            }
            users={storeUsers}
            isManagerOrOwner={isManagerOrOwner}
            addLog={addLog}
            notify={notify}
          />
        )}

        {activeTab === 'catalogo' && (
          <CatalogTab
            categories={storeCategories}
            setCategories={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                categories:
                  typeof updater === 'function' ? updater(st.categories || []) : updater
              }))
            }
            products={storeProducts}
            setProducts={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                products: typeof updater === 'function' ? updater(st.products || []) : updater
              }))
            }
            ingredients={storeIngredients}
            isManagerOrOwner={isManagerOrOwner}
            getRecipeSummary={getRecipeSummary}
            addLog={addLog}
            notify={notify}
          />
        )}

        {resolvedActiveTab === 'comissoes' && (
          <CommissionsTab
            sales={storeSales}
            setSales={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                sales: typeof updater === 'function' ? updater(st.sales || []) : updater
              }))
            }
            users={storeUsers}
            roles={storeRoles}
            settings={storeSettings}
            setSettings={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                settings: typeof updater === 'function' ? updater(st.settings) : updater
              }))
            }
            currentUser={currentUser}
            isManagerOrOwner={isManagerOrOwner}
            addLog={addLog}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}

        {resolvedActiveTab === 'configuracoes' && (
          <SettingsTab
            settings={storeSettings}
            setSettings={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                settings: typeof updater === 'function' ? updater(st.settings) : updater
              }))
            }
            users={storeUsers}
            setUsers={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                users: typeof updater === 'function' ? updater(st.users || []) : updater
              }))
            }
            roles={storeRoles}
            setRoles={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                roles: typeof updater === 'function' ? updater(st.roles || []) : updater
              }))
            }
            freights={storeFreights}
            setFreights={(updater) =>
              updateActiveStore((st) => ({
                ...st,
                freights: typeof updater === 'function' ? updater(st.freights || []) : updater
              }))
            }
            logs={storeLogs}
            currentUser={currentUser}
            isManagerOrOwner={isManagerOrOwner}
            isUniqueStoreOwner={isUniqueStoreOwner}
            onTransferOwnership={handleTransferOwnership}
            addLog={addLog}
            notify={notify}
            sendDiscordWebhook={sendDiscordWebhook}
          />
        )}
      </main>

      <SiteAdminModal
        isOpen={isSiteAdminOpen}
        onClose={() => setIsSiteAdminOpen(false)}
        activeSiteAdminUser={activeSiteAdminUser}
        stores={stores}
        activeStoreId={activeStore.id}
        onSelectStore={(stId, usrId) => {
          setActiveStoreId(stId);
          setCurrentUserId(usrId);
          setIsSiteAdminOpen(false);
        }}
        onCreateStore={handleCreateStore}
        onToggleStoreStatus={handleToggleStoreStatus}
        onDeleteStore={handleDeleteStore}
        onUpdateStoreSupport={handleUpdateStoreSupport}
        portalBranding={appState.portalBranding}
        setPortalBranding={setPortalBranding}
        siteAdminAuth={appState.siteAdminAuth}
        setSiteAdminAuth={setSiteAdminAuth}
        supabaseConfig={supabaseConfig}
        syncStatus={syncStatus}
        syncError={syncError}
        onSaveSupabaseConfig={handleSaveSupabaseConfig}
        onForceSyncNow={handleForceSyncNow}
        onClearSupabaseConfig={handleClearSupabaseConfig}
        notify={notify}
      />

      {isSelfProfileOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#14161b] border border-zinc-800 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
              <div className="flex items-center gap-3">
                <img
                  src={
                    selfAvatar ||
                    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                  }
                  alt={selfName}
                  className="w-11 h-11 rounded-full object-cover border border-zinc-700"
                />
                <div>
                  <h2 className="text-sm font-extrabold text-white">Editar Meu Perfil</h2>
                  <p className="text-xs text-zinc-400">@{currentUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSelfProfileOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSelfProfile} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nome de Exibição (RP)</label>
                <input
                  type="text"
                  value={selfName}
                  onChange={(e) => setSelfName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nova Senha</label>
                <input
                  type="text"
                  value={selfPassword}
                  onChange={(e) => setSelfPassword(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Foto de Perfil (URL ou PC)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="https://..."
                    value={selfAvatar}
                    onChange={(e) => setSelfAvatar(e.target.value)}
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <label className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>PC</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelfAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSelfProfileOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold cursor-pointer"
                >
                  Salvar Perfil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-zinc-900 border border-zinc-700 text-white px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2">
          <CheckCircle2
            className={`w-4 h-4 ${
              toast.type === 'error' ? 'text-red-400' : 'text-emerald-400'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
