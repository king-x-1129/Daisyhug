import { useState, useEffect } from 'react';
import { collection, doc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Category } from '@/types';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'default-women',
    name: 'Women Corner',
    slug: 'women',
    order: 1,
    subcategories: [
      { label: 'Dresses', query: 'dress' },
      { label: 'Bags & Clutches', query: 'bag' },
      { label: 'Jewellery', query: 'jewel' },
      { label: 'Beauty & Makeup', query: 'beauty' },
    ],
  },
  {
    id: 'default-men',
    name: "Men's Fashion",
    slug: 'men',
    order: 2,
    subcategories: [
      { label: 'Shirts', query: 'shirt' },
      { label: 'Watches', query: 'watch' },
      { label: 'Wallets', query: 'wallet' },
      { label: 'Grooming', query: 'groom' },
    ],
  },
  {
    id: 'default-kids',
    name: 'Kids & Mother',
    slug: 'kids',
    order: 3,
    subcategories: [
      { label: 'Toys', query: 'toy' },
      { label: 'Baby Care', query: 'baby' },
      { label: 'Kids Clothing', query: 'cloth' },
    ],
  },
  {
    id: 'default-electronics',
    name: 'Electronics',
    slug: 'electronics',
    order: 4,
    subcategories: [
      { label: 'Gadgets', query: 'gadget' },
      { label: 'Mobile Accessories', query: 'mobile' },
      { label: 'Audio & Earbuds', query: 'earbuds' },
    ],
  },
  {
    id: 'default-home-kitchen',
    name: 'Home & Kitchen',
    slug: 'home-kitchen',
    order: 5,
    subcategories: [
      { label: 'Kitchen Tools', query: 'kitchen' },
      { label: 'Home Decor', query: 'decor' },
      { label: 'Storage & Organizers', query: 'organizer' },
    ],
  },
  {
    id: 'default-clothing',
    name: 'Clothing',
    slug: 'clothing',
    order: 6,
    subcategories: [],
  },
  {
    id: 'default-accessories',
    name: 'Accessories',
    slug: 'accessories',
    order: 7,
    subcategories: [],
  },
];

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeCategory(value?: string): string {
  return (value || '').trim().toLowerCase();
}

/**
 * Subscribes to Firestore `categories` collection and `settings/categoriesMeta` in real time.
 * Falls back to `DEFAULT_CATEGORIES` only when the store has not yet initialized categories.
 * If an admin intentionally deletes every category after initialization, returns `[]`.
 */
export function useCategories() {
  const [firestoreDocs, setFirestoreDocs] = useState<Category[] | null>(null);
  const [isInitialized, setIsInitialized] = useState<boolean | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'categories'), orderBy('order', 'asc'));
    const unsubCats = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as Category[];
        setFirestoreDocs(docs);
      },
      (err) => {
        console.warn('useCategories: error reading categories, using fallback', err);
        setFirestoreDocs([]);
      }
    );

    const unsubMeta = onSnapshot(
      doc(db, 'settings', 'categoriesMeta'),
      (snap) => {
        setIsInitialized(snap.exists() && snap.data()?.initialized === true);
      },
      () => {
        setIsInitialized(false);
      }
    );

    return () => {
      unsubCats();
      unsubMeta();
    };
  }, []);

  const loading = firestoreDocs === null || isInitialized === null;
  const hasFirestoreCategories = (firestoreDocs?.length || 0) > 0;

  let categories: Category[];
  if (firestoreDocs === null) {
    categories = DEFAULT_CATEGORIES;
  } else if (firestoreDocs.length > 0) {
    categories = firestoreDocs;
  } else if (isInitialized) {
    // Admin intentionally deleted all categories after initialization
    categories = [];
  } else {
    // Fresh/uninitialized store
    categories = DEFAULT_CATEGORIES;
  }

  return {
    categories,
    hasFirestoreCategories,
    isInitialized: Boolean(isInitialized),
    loading,
  };
}
