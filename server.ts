import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { INITIAL_PRODUCTS } from './src/data/catalog.ts';
import {
  calculateDeliveryFee,
  MANGALDAI_WARDS,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type Product,
  type UserProfile,
  type UserRole,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface StoreData {
  secret: string;
  nextOrderSeq: number;
  users: StoredUser[];
  products: Product[];
  orders: Order[];
}

function hashPassword(password: string, salt?: string): string {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return `${actualSalt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
  } catch {
    return false;
  }
}

function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...profile } = user;
  return profile;
}

function buildSeedStore(): StoreData {
  const now = new Date().toISOString();
  const products = INITIAL_PRODUCTS.map((p) => ({ ...p }));

  const users: StoredUser[] = [
    {
      id: 'user_admin_1',
      name: 'Hind Store Admin',
      phone: '9999900001',
      role: 'admin',
      ward: MANGALDAI_WARDS[0],
      address: 'Hind Grocery Main Store, Ward No. 2',
      landmark: 'Near Mangaldai Daily Bazaar',
      createdAt: now,
      passwordHash: hashPassword('hindadmin'),
    },
    {
      id: 'user_del_1',
      name: 'Raju Kalita',
      phone: '9854022001',
      role: 'delivery',
      ward: MANGALDAI_WARDS[0],
      address: 'Ward No. 2, Mangaldai',
      landmark: 'Near LNB Road Junction',
      createdAt: now,
      passwordHash: hashPassword('delivery123'),
    },
    {
      id: 'user_del_2',
      name: 'Bikash Deka',
      phone: '9854022002',
      role: 'delivery',
      ward: MANGALDAI_WARDS[4],
      address: 'College Road, Ward No. 5, Mangaldai',
      landmark: 'Opp. Mangaldai College Gate',
      createdAt: now,
      passwordHash: hashPassword('delivery123'),
    },
    {
      id: 'user_cust_1',
      name: 'Ananya Baruah',
      phone: '9854011001',
      role: 'customer',
      ward: MANGALDAI_WARDS[0],
      address: 'House No. 14, Shanti Path, Ward No. 2',
      landmark: 'Near District Library, Mangaldai',
      createdAt: now,
      passwordHash: hashPassword('customer123'),
    },
  ];

  const sampleItems1: OrderItem[] = [
    {
      productId: products[0].id,
      name: products[0].name,
      unit: products[0].unit,
      price: products[0].price,
      quantity: 2,
      category: products[0].category,
    },
    {
      productId: products[20].id,
      name: products[20].name,
      unit: products[20].unit,
      price: products[20].price,
      quantity: 1,
      category: products[20].category,
    },
    {
      productId: products[60].id,
      name: products[60].name,
      unit: products[60].unit,
      price: products[60].price,
      quantity: 1,
      category: products[60].category,
    },
    {
      productId: products[120].id,
      name: products[120].name,
      unit: products[120].unit,
      price: products[120].price,
      quantity: 1,
      category: products[120].category,
    },
  ];
  const sub1 = sampleItems1.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const fee1 = calculateDeliveryFee(sub1);

  const sampleItems2: OrderItem[] = [
    {
      productId: products[100].id,
      name: products[100].name,
      unit: products[100].unit,
      price: products[100].price,
      quantity: 2,
      category: products[100].category,
    },
    {
      productId: products[140].id,
      name: products[140].name,
      unit: products[140].unit,
      price: products[140].price,
      quantity: 2,
      category: products[140].category,
    },
  ];
  const sub2 = sampleItems2.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const fee2 = calculateDeliveryFee(sub2);

  const earlier = new Date(Date.now() - 35 * 60 * 1000).toISOString();
  const recent = new Date(Date.now() - 12 * 60 * 1000).toISOString();

  const orders: Order[] = [
    {
      id: 'ord_1001',
      orderNumber: 'HG-1001',
      customerId: 'user_cust_1',
      customerName: 'Ananya Baruah',
      customerPhone: '9854011001',
      ward: MANGALDAI_WARDS[0],
      address: 'House No. 14, Shanti Path, Ward No. 2',
      landmark: 'Near District Library, Mangaldai',
      items: sampleItems1,
      subtotal: sub1,
      deliveryFee: fee1,
      total: sub1 + fee1,
      paymentMethod: 'UPI',
      paymentCollected: false,
      status: 'Out for Delivery',
      deliveryBoyId: 'user_del_1',
      deliveryBoyName: 'Raju Kalita',
      deliveryBoyPhone: '9854022001',
      notes: 'Please call at gate on arrival',
      statusHistory: [
        { status: 'Placed', timestamp: earlier, note: 'Order placed via HIND GROCERY' },
        { status: 'Confirmed', timestamp: earlier, note: 'Accepted by Hind Grocery Store' },
        { status: 'Packed', timestamp: recent, note: 'Fresh items packed at Ward No. 2 hub' },
        { status: 'Out for Delivery', timestamp: recent, note: 'Raju Kalita is on the way' },
      ],
      createdAt: earlier,
      updatedAt: recent,
    },
    {
      id: 'ord_1002',
      orderNumber: 'HG-1002',
      customerId: 'user_cust_1',
      customerName: 'Ananya Baruah',
      customerPhone: '9854011001',
      ward: MANGALDAI_WARDS[3],
      address: 'Quarter B-4, Civil Hospital Campus',
      landmark: 'Opposite Emergency Gate',
      items: sampleItems2,
      subtotal: sub2,
      deliveryFee: fee2,
      total: sub2 + fee2,
      paymentMethod: 'COD',
      paymentCollected: false,
      status: 'Placed',
      statusHistory: [
        { status: 'Placed', timestamp: recent, note: 'Order placed via HIND GROCERY' },
      ],
      createdAt: recent,
      updatedAt: recent,
    },
  ];

  return {
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    nextOrderSeq: 1003,
    users,
    products,
    orders,
  };
}

function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = buildSeedStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.products) || parsed.products.length === 0) {
      const seed = buildSeedStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf-8');
      return seed;
    }
    return parsed;
  } catch {
    const seed = buildSeedStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

let store: StoreData = loadStore();

function saveStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

interface TokenPayload {
  uid: string;
  role: UserRole;
  exp: number;
}

function signToken(user: StoredUser): string {
  const payload: TokenPayload = {
    uid: user.id,
    role: user.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', store.secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', store.secret).update(encoded).digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === payload.uid);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

const VALID_STATUSES: OrderStatus[] = [
  'Placed',
  'Confirmed',
  'Packed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, store: 'HIND GROCERY', productsCount: store.products.length });
  });

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const phone = normalizePhone(String(req.body?.phone || ''));
    const password = String(req.body?.password || '');
    const ward = String(req.body?.ward || MANGALDAI_WARDS[0]).trim();
    const address = String(req.body?.address || '').trim();
    const landmark = String(req.body?.landmark || '').trim();

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
      return;
    }
    if (phone.length !== 10) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (address.length < 5) {
      res.status(400).json({ error: 'Please enter your delivery house/street address in Mangaldai.' });
      return;
    }

    const exists = store.users.find((u) => u.phone === phone);
    if (exists) {
      res.status(409).json({ error: 'An account with this mobile number already exists. Please sign in.' });
      return;
    }

    const newUser: StoredUser = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      name,
      phone,
      role: 'customer',
      ward,
      address,
      landmark,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };

    store.users.push(newUser);
    saveStore();

    const token = signToken(newUser);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const phone = normalizePhone(String(req.body?.phone || ''));
    const password = String(req.body?.password || '');

    if (phone.length !== 10 || !password) {
      res.status(400).json({ error: 'Enter your 10-digit mobile number and password.' });
      return;
    }

    const user = store.users.find((u) => u.phone === phone);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid mobile number or password.' });
      return;
    }

    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : user.name;
    const ward = typeof req.body?.ward === 'string' ? req.body.ward.trim() : user.ward;
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : user.address;
    const landmark = typeof req.body?.landmark === 'string' ? req.body.landmark.trim() : user.landmark;

    if (name.length < 2 || address.length < 4) {
      res.status(400).json({ error: 'Name and delivery address are required.' });
      return;
    }

    user.name = name;
    user.ward = ward;
    user.address = address;
    user.landmark = landmark;
    saveStore();

    res.json({ user: sanitizeUser(user) });
  });

  // --- Product Routes ---
  app.get('/api/products', (_req, res) => {
    res.json({ products: store.products });
  });

  app.post('/api/products', requireAuth, requireRole(['admin']), (req: AuthedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || '').trim();
    const unit = String(req.body?.unit || '').trim();
    const price = Number(req.body?.price);
    const mrp = Number(req.body?.mrp || price);
    const stockQty = Math.max(0, Math.floor(Number(req.body?.stockQty ?? 50)));
    const featured = Boolean(req.body?.featured);

    if (!name || !category || !unit || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Valid name, category, unit, and positive price are required.' });
      return;
    }

    const nextNum = store.products.length + 1;
    const product: Product = {
      id: `prod_${crypto.randomUUID().slice(0, 8)}`,
      sku: `HG-${String(nextNum).padStart(3, '0')}`,
      name,
      category,
      unit,
      price: Math.round(price),
      mrp: Math.max(Math.round(price), Math.round(Number.isFinite(mrp) ? mrp : price)),
      inStock: stockQty > 0,
      stockQty,
      featured,
    };

    store.products.unshift(product);
    saveStore();
    res.status(201).json({ product });
  });

  app.patch('/api/products/:id', requireAuth, requireRole(['admin']), (req: AuthedRequest, res) => {
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      product.name = req.body.name.trim();
    }
    if (typeof req.body?.category === 'string' && req.body.category.trim()) {
      product.category = req.body.category.trim();
    }
    if (typeof req.body?.unit === 'string' && req.body.unit.trim()) {
      product.unit = req.body.unit.trim();
    }
    if (req.body?.price !== undefined) {
      const nextPrice = Number(req.body.price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        res.status(400).json({ error: 'Price must be a positive number.' });
        return;
      }
      product.price = Math.round(nextPrice);
    }
    if (req.body?.mrp !== undefined) {
      const nextMrp = Number(req.body.mrp);
      if (Number.isFinite(nextMrp) && nextMrp >= product.price) {
        product.mrp = Math.round(nextMrp);
      }
    }
    if (req.body?.stockQty !== undefined) {
      const nextQty = Math.max(0, Math.floor(Number(req.body.stockQty)));
      if (Number.isFinite(nextQty)) {
        product.stockQty = nextQty;
        product.inStock = nextQty > 0;
      }
    }
    if (typeof req.body?.inStock === 'boolean') {
      product.inStock = req.body.inStock;
      if (product.inStock && product.stockQty === 0) {
        product.stockQty = 20;
      }
    }
    if (typeof req.body?.featured === 'boolean') {
      product.featured = req.body.featured;
    }

    saveStore();
    res.json({ product });
  });

  app.delete('/api/products/:id', requireAuth, requireRole(['admin']), (req: AuthedRequest, res) => {
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    store.products.splice(idx, 1);
    saveStore();
    res.json({ ok: true });
  });

  // --- Delivery Personnel Route (Admin) ---
  app.get('/api/delivery-boys', requireAuth, requireRole(['admin']), (_req, res) => {
    const boys = store.users.filter((u) => u.role === 'delivery').map(sanitizeUser);
    res.json({ deliveryBoys: boys });
  });

  // --- Order Routes ---
  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    let list: Order[];

    if (user.role === 'admin') {
      list = store.orders;
    } else if (user.role === 'delivery') {
      list = store.orders.filter(
        (o) =>
          o.deliveryBoyId === user.id ||
          (o.status === 'Packed' && !o.deliveryBoyId)
      );
    } else {
      list = store.orders.filter((o) => o.customerId === user.id);
    }

    const sorted = [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ orders: sorted });
  });

  app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const paymentMethod: PaymentMethod = req.body?.paymentMethod === 'UPI' ? 'UPI' : 'COD';
    const customerName = String(req.body?.customerName || user.name).trim();
    const customerPhone = normalizePhone(String(req.body?.customerPhone || user.phone));
    const ward = String(req.body?.ward || user.ward || MANGALDAI_WARDS[0]).trim();
    const address = String(req.body?.address || user.address).trim();
    const landmark = String(req.body?.landmark || user.landmark || '').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 200);

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }
    if (!customerName || customerPhone.length !== 10 || address.length < 5) {
      res.status(400).json({ error: 'Please provide complete recipient name, 10-digit phone, and delivery address.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    for (const entry of rawItems) {
      const productId = String(entry?.productId || '');
      const quantity = Math.floor(Number(entry?.quantity || 0));
      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        res.status(400).json({ error: `Product ${productId} is no longer available.` });
        return;
      }
      if (!product.inStock || product.stockQty < 1) {
        res.status(400).json({ error: `${product.name} is currently out of stock.` });
        return;
      }
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ error: `Invalid quantity for ${product.name}.` });
        return;
      }
      orderItems.push({
        productId: product.id,
        name: product.name,
        unit: product.unit,
        price: product.price,
        quantity,
        category: product.category,
      });
    }

    // Deduct stock atomically after validation
    for (const item of orderItems) {
      const product = store.products.find((p) => p.id === item.productId);
      if (product) {
        product.stockQty = Math.max(0, product.stockQty - item.quantity);
        if (product.stockQty === 0) {
          product.inStock = false;
        }
      }
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const deliveryFee = calculateDeliveryFee(subtotal);
    const total = subtotal + deliveryFee;
    const now = new Date().toISOString();
    const seq = store.nextOrderSeq++;

    const newOrder: Order = {
      id: `ord_${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `HG-${seq}`,
      customerId: user.id,
      customerName,
      customerPhone,
      ward,
      address,
      landmark,
      items: orderItems,
      subtotal,
      deliveryFee,
      total,
      paymentMethod,
      paymentCollected: false,
      status: 'Placed',
      notes: notes || undefined,
      statusHistory: [
        {
          status: 'Placed',
          timestamp: now,
          note: `Order placed (${paymentMethod === 'UPI' ? 'UPI on Delivery' : 'Cash on Delivery'})`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(newOrder);
    saveStore();
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nextStatus = req.body?.status as OrderStatus | undefined;
    const deliveryBoyId = typeof req.body?.deliveryBoyId === 'string' ? req.body.deliveryBoyId : undefined;
    const paymentCollected = typeof req.body?.paymentCollected === 'boolean' ? req.body.paymentCollected : undefined;
    const upiRef = typeof req.body?.upiRef === 'string' ? req.body.upiRef.trim().slice(0, 60) : undefined;
    const customNote = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 140) : '';

    if (nextStatus && !VALID_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    if (user.role === 'customer') {
      if (order.customerId !== user.id) {
        res.status(403).json({ error: 'Not authorized for this order.' });
        return;
      }
      if (nextStatus !== 'Cancelled' || order.status !== 'Placed') {
        res.status(403).json({ error: 'Orders can only be cancelled before store confirmation.' });
        return;
      }
    } else if (user.role === 'delivery') {
      // Delivery boy can claim an unassigned Packed order or update an assigned order
      if (order.deliveryBoyId && order.deliveryBoyId !== user.id) {
        res.status(403).json({ error: 'This order is assigned to another delivery partner.' });
        return;
      }
      if (!order.deliveryBoyId && order.status === 'Packed') {
        order.deliveryBoyId = user.id;
        order.deliveryBoyName = user.name;
        order.deliveryBoyPhone = user.phone;
      }
      if (nextStatus && !['Out for Delivery', 'Delivered'].includes(nextStatus)) {
        res.status(403).json({ error: 'Delivery partners can only mark Out for Delivery or Delivered.' });
        return;
      }
    }

    const now = new Date().toISOString();

    if (user.role === 'admin' && deliveryBoyId !== undefined) {
      if (deliveryBoyId === '') {
        order.deliveryBoyId = undefined;
        order.deliveryBoyName = undefined;
        order.deliveryBoyPhone = undefined;
      } else {
        const boy = store.users.find((u) => u.id === deliveryBoyId && u.role === 'delivery');
        if (!boy) {
          res.status(400).json({ error: 'Selected delivery partner not found.' });
          return;
        }
        order.deliveryBoyId = boy.id;
        order.deliveryBoyName = boy.name;
        order.deliveryBoyPhone = boy.phone;
      }
    }

    if (paymentCollected !== undefined && (user.role === 'admin' || user.role === 'delivery')) {
      order.paymentCollected = paymentCollected;
    }
    if (upiRef !== undefined && (user.role === 'admin' || user.role === 'delivery')) {
      order.upiRef = upiRef || undefined;
    }

    if (nextStatus && nextStatus !== order.status) {
      order.status = nextStatus;
      if (nextStatus === 'Delivered' && (user.role === 'delivery' || user.role === 'admin')) {
        order.paymentCollected = true;
      }
      const defaultNoteMap: Record<OrderStatus, string> = {
        Placed: 'Order placed',
        Confirmed: 'Order confirmed by Hind Grocery',
        Packed: 'Items packed and ready for dispatch',
        'Out for Delivery': order.deliveryBoyName
          ? `Out for delivery with ${order.deliveryBoyName}`
          : 'Rider is on the way',
        Delivered: `Delivered (${order.paymentMethod === 'UPI' ? 'UPI collected' : 'Cash collected'})`,
        Cancelled: 'Order cancelled',
      };
      order.statusHistory.push({
        status: nextStatus,
        timestamp: now,
        note: customNote || defaultNoteMap[nextStatus],
      });
    }

    order.updatedAt = now;
    saveStore();
    res.json({ order });
  });

  // --- Serve Frontend (Vite middleware in dev, dist/ in prod) ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`HIND GROCERY server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start HIND GROCERY server:', err);
  process.exit(1);
});
