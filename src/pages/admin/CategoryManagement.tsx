import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
  writeBatch,
  onSnapshot,
} from 'firebase/firestore';
import { Category, CategorySubItem, Product } from '@/types';
import { useCategories, DEFAULT_CATEGORIES, slugifyCategory, normalizeCategory } from '@/hooks/useCategories';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  FolderTree,
  Plus,
  Trash2,
  AlertTriangle,
  Sparkles,
  Package,
  CheckCircle2,
} from 'lucide-react';

export function CategoryManagement() {
  const { categories, hasFirestoreCategories, isInitialized, loading } = useCategories();
  const [products, setProducts] = useState<Product[]>([]);
  const [newName, setNewName] = useState('');
  const [newSubcats, setNewSubcats] = useState('');
  const [creating, setCreating] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Delete modal state
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [deleteProductsToo, setDeleteProductsToo] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'products'), (snap) => {
      setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)));
    });
    return () => unsub();
  }, []);

  const getProductCount = (catName: string) => {
    const normalized = normalizeCategory(catName);
    return products.filter((p) => normalizeCategory(p.category) === normalized).length;
  };

  const markInitialized = () =>
    setDoc(
      doc(db, 'settings', 'categoriesMeta'),
      { initialized: true, updatedAt: new Date().toISOString() },
      { merge: true }
    );

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const cat of DEFAULT_CATEGORIES) {
        const ref = doc(collection(db, 'categories'));
        batch.set(ref, {
          name: cat.name,
          slug: cat.slug,
          subcategories: cat.subcategories || [],
          order: cat.order,
          createdAt: new Date().toISOString(),
        });
      }
      batch.set(
        doc(db, 'settings', 'categoriesMeta'),
        { initialized: true, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      await batch.commit();
      toast.success('Default categories saved to Firestore!');
    } catch (err: unknown) {
      console.error('Error seeding categories:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to seed categories');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      toast.error('Please enter a category name');
      return;
    }

    if (categories.some((c) => normalizeCategory(c.name) === normalizeCategory(trimmed))) {
      toast.error('A category with this name already exists');
      return;
    }

    setCreating(true);
    try {
      // Only seed defaults when the store has never initialized categories yet
      if (!hasFirestoreCategories && !isInitialized) {
        const batch = writeBatch(db);
        for (const cat of DEFAULT_CATEGORIES) {
          const ref = doc(collection(db, 'categories'));
          batch.set(ref, {
            name: cat.name,
            slug: cat.slug,
            subcategories: cat.subcategories || [],
            order: cat.order,
            createdAt: new Date().toISOString(),
          });
        }
        await batch.commit();
      }

      const parsedSubs: CategorySubItem[] = newSubcats
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({
          label,
          query: label.toLowerCase(),
        }));

      await addDoc(collection(db, 'categories'), {
        name: trimmed,
        slug: slugifyCategory(trimmed),
        subcategories: parsedSubs,
        order: categories.length + 1,
        createdAt: new Date().toISOString(),
      });
      await markInitialized();

      toast.success(`Category "${trimmed}" created and synced!`);
      setNewName('');
      setNewSubcats('');
    } catch (err: unknown) {
      console.error('Error creating category:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to create category');
    } finally {
      setCreating(false);
    }
  };

  const openDeleteDialog = (cat: Category) => {
    setCategoryToDelete(cat);
    setDeleteProductsToo(false);
    setConfirmChecked(false);
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete || !confirmChecked) return;
    setDeleting(true);

    try {
      // 1. Delete associated products if admin opted for complete deletion
      if (deleteProductsToo) {
        const targetNorm = normalizeCategory(categoryToDelete.name);
        const matchingProducts = products.filter(
          (p) => normalizeCategory(p.category) === targetNorm
        );
        const CHUNK_SIZE = 450;
        for (let i = 0; i < matchingProducts.length; i += CHUNK_SIZE) {
          const chunk = matchingProducts.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);
          chunk.forEach((p) => {
            batch.delete(doc(db, 'products', p.id));
          });
          await batch.commit();
        }
      }

      // 2. Delete the category document from Firestore (if it's a Firestore doc)
      if (!categoryToDelete.id.startsWith('default-')) {
        await deleteDoc(doc(db, 'categories', categoryToDelete.id));
      } else {
        // If deleting a default fallback before seeding, seed the remaining ones
        const remaining = DEFAULT_CATEGORIES.filter((c) => c.id !== categoryToDelete.id);
        const batch = writeBatch(db);
        for (const cat of remaining) {
          const ref = doc(collection(db, 'categories'));
          batch.set(ref, {
            name: cat.name,
            slug: cat.slug,
            subcategories: cat.subcategories || [],
            order: cat.order,
            createdAt: new Date().toISOString(),
          });
        }
        await batch.commit();
      }
      await markInitialized();

      toast.success(
        deleteProductsToo
          ? `Deleted category "${categoryToDelete.name}" and its products.`
          : `Deleted category "${categoryToDelete.name}".`
      );
      setCategoryToDelete(null);
      setConfirmChecked(false);
    } catch (err: unknown) {
      console.error('Error deleting category:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-500">
        Loading categories...
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Category Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create or remove categories. Changes sync live across Admin, Storefront, and Reseller portals.
            </p>
          </div>
        </div>

        {!hasFirestoreCategories && (
          <Button
            type="button"
            variant="outline"
            onClick={handleSeedDefaults}
            disabled={seeding}
            className="text-xs font-bold rounded-xl gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            {seeding ? 'Saving Defaults...' : 'Save Default Categories to Firestore'}
          </Button>
        )}
      </div>

      {/* Create New Category */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            Add New Category
          </CardTitle>
          <CardDescription>
            New categories appear immediately in product forms, customer navigation, and reseller filters.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateCategory} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <Label htmlFor="cat-name" className="text-xs font-bold">
                Category Name *
              </Label>
              <Input
                id="cat-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Beauty & Skincare"
                className="mt-1"
                required
              />
            </div>
            <div>
              <Label htmlFor="cat-subs" className="text-xs font-bold">
                Sub-categories (optional, comma-separated)
              </Label>
              <Input
                id="cat-subs"
                value={newSubcats}
                onChange={(e) => setNewSubcats(e.target.value)}
                placeholder="e.g. Serums, Cleansers, Masks"
                className="mt-1"
              />
            </div>
            <Button
              type="submit"
              disabled={creating}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl h-10"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {creating ? 'Creating...' : 'Create Category'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Categories List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span>Active Categories ({categories.length})</span>
            <span className="text-xs font-medium text-slate-400">
              {hasFirestoreCategories
                ? 'Synced with Firestore'
                : isInitialized
                ? 'All Categories Deleted (0 Active)'
                : 'Using Default Fallback'}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No active categories. Create a new category above or restore the default categories.
            </div>
          ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => {
              const count = getProductCount(cat.name);
              return (
                <div
                  key={cat.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {cat.name}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                        /{cat.slug}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 rounded-full">
                        <Package className="w-3 h-3" />
                        {count} {count === 1 ? 'product' : 'products'}
                      </span>
                    </div>
                    {cat.subcategories && cat.subcategories.length > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sub-categories: {cat.subcategories.map((s) => s.label).join(', ')}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => openDeleteDialog(cat)}
                    className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold rounded-xl self-start sm:self-center"
                  >
                    <Trash2 className="w-4 h-4 mr-1.5" />
                    Delete
                  </Button>
                </div>
              );
            })}
          </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog with Safety Checkbox */}
      <Dialog
        open={!!categoryToDelete}
        onOpenChange={(open) => {
          if (!open) {
            setCategoryToDelete(null);
            setConfirmChecked(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              Delete Category
            </DialogTitle>
            <DialogDescription className="pt-1">
              You are about to delete <strong>{categoryToDelete?.name}</strong>. It will be removed from Admin forms, Customer navigation, and Reseller filters.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {categoryToDelete && getProductCount(categoryToDelete.name) > 0 && (
              <label className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteProductsToo}
                  onChange={(e) => setDeleteProductsToo(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
                />
                <div className="text-xs">
                  <span className="font-bold text-amber-900 dark:text-amber-200 block">
                    Also delete all {getProductCount(categoryToDelete.name)} products in this category
                  </span>
                  <span className="text-amber-700 dark:text-amber-300">
                    Leave unchecked to keep the products and only remove the category.
                  </span>
                </div>
              </label>
            )}

            <label className="flex items-start gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
              />
              <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                I understand this will permanently delete this category
                {deleteProductsToo ? ' and all associated products' : ''} and cannot be undone.
              </span>
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCategoryToDelete(null)}
              disabled={deleting}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteCategory}
              disabled={!confirmChecked || deleting}
              className="rounded-xl font-bold"
            >
              {deleting ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
