import { AlertCircle, Edit3, ExternalLink, Plus, Trash2, Upload, Utensils, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { Category, Product, ProductAddon } from '../../types';
import { formatPkr } from '../../utils/format';

interface OwnerMenuManagerProps {
  token: string;
  onMenuMutated: () => void;
  onPreviewCustomerMenu: () => void;
}

interface VariantDraft {
  name: string;
  price: string;
  cost_price: string;
  is_available: boolean;
}

export function OwnerMenuManager({ token, onMenuMutated, onPreviewCustomerMenu }: OwnerMenuManagerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [addons, setAddons] = useState<ProductAddon[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCatFilter, setActiveCatFilter] = useState<number | 'all'>('all');
  const [error, setError] = useState<string | null>(null);

  // New Category form
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  // Add-on form
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('');
  const [newAddonCatId, setNewAddonCatId] = useState<string>('');

  // Product Editor Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [formCategoryId, setFormCategoryId] = useState<string>('');
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formBasePrice, setFormBasePrice] = useState('');
  const [formCostPrice, setFormCostPrice] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);
  const [formAllowInstructions, setFormAllowInstructions] = useState(true);
  const [formNeedsClarification, setFormNeedsClarification] = useState(false);
  const [formVariants, setFormVariants] = useState<VariantDraft[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const loadMenu = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/owner/menu', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load menu');
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setAddons(data.addons || []);
      if (data.categories?.length > 0 && !newAddonCatId) {
        setNewAddonCatId(String(data.categories[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error loading menu');
    } finally {
      setLoading(false);
    }
  }, [token, newAddonCatId]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const openNewProductModal = () => {
    setEditingProduct(null);
    setCreatingProduct(true);
    setFormCategoryId(categories[0] ? String(categories[0].id) : '');
    setFormName('');
    setFormDesc('');
    setFormImageUrl('');
    setFormBasePrice('');
    setFormCostPrice('');
    setFormAvailable(true);
    setFormAllowInstructions(true);
    setFormNeedsClarification(false);
    setFormVariants([]);
  };

  const openEditProductModal = (p: Product) => {
    setCreatingProduct(false);
    setEditingProduct(p);
    setFormCategoryId(String(p.category_id));
    setFormName(p.name);
    setFormDesc(p.description || '');
    setFormImageUrl(p.image_url || '');
    setFormBasePrice(p.base_price !== null ? String(p.base_price) : '');
    setFormCostPrice(p.cost_price !== null && p.cost_price !== undefined ? String(p.cost_price) : '');
    setFormAvailable(p.is_available);
    setFormAllowInstructions(p.allow_instructions);
    setFormNeedsClarification(p.needs_clarification);
    setFormVariants(
      p.variants.map((v) => ({
        name: v.name,
        price: String(v.price),
        cost_price: v.cost_price !== null && v.cost_price !== undefined ? String(v.cost_price) : '',
        is_available: v.is_available,
      }))
    );
  };

  const closeModal = () => {
    setCreatingProduct(false);
    setEditingProduct(null);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/owner/upload-image', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dataUrl, filename: formName || file.name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setFormImageUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);
    try {
      const payload = {
        categoryId: Number(formCategoryId),
        name: formName.trim(),
        description: formDesc.trim() || null,
        imageUrl: formImageUrl.trim() || null,
        basePrice: formBasePrice !== '' ? Number(formBasePrice) : null,
        costPrice: formCostPrice !== '' ? Number(formCostPrice) : null,
        isAvailable: formAvailable,
        allowInstructions: formAllowInstructions,
        needsClarification: formNeedsClarification,
        variants: formVariants
          .filter((v) => v.name.trim() && v.price !== '')
          .map((v) => ({
            name: v.name.trim(),
            price: Number(v.price),
            cost_price: v.cost_price !== '' ? Number(v.cost_price) : null,
            is_available: v.is_available,
          })),
      };

      const url = editingProduct ? `/api/owner/products/${editingProduct.id}` : '/api/owner/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save product');

      closeModal();
      await loadMenu();
      onMenuMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    await fetch(`/api/owner/products/${product.id}/availability`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ isAvailable: !product.is_available }),
    });
    await loadMenu();
    onMenuMutated();
  };

  const handleDeleteProduct = async (product: Product) => {
    await fetch(`/api/owner/products/${product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadMenu();
    onMenuMutated();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await fetch('/api/owner/categories', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: newCatName.trim(), sortOrder: categories.length + 1 }),
      });
      if (res.ok) {
        setNewCatName('');
        await loadMenu();
        onMenuMutated();
      }
    } finally {
      setCreatingCat(false);
    }
  };

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddonName.trim() || newAddonPrice === '') return;
    const res = await fetch('/api/owner/addons', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        categoryId: newAddonCatId ? Number(newAddonCatId) : null,
        name: newAddonName.trim(),
        price: Number(newAddonPrice),
      }),
    });
    if (res.ok) {
      setNewAddonName('');
      setNewAddonPrice('');
      await loadMenu();
      onMenuMutated();
    }
  };

  const handleDeleteAddon = async (id: number) => {
    await fetch(`/api/owner/addons/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadMenu();
    onMenuMutated();
  };

  const clarificationItems = products.filter((p) => p.needs_clarification);
  const displayedProducts = products.filter((p) => activeCatFilter === 'all' || p.category_id === activeCatFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Menu Management</h2>
          <p className="text-xs text-[#A7A7A7]">
            Changes saved here immediately reflect on the live customer QR menu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPreviewCustomerMenu}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4AF37]/40 text-xs font-semibold text-[#F0D98A] hover:bg-[#1B1B1B] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Customer Menu</span>
          </button>
          <button
            type="button"
            onClick={openNewProductModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#F0D98A] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Food Product</span>
          </button>
        </div>
      </div>

      {clarificationItems.length > 0 && (
        <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/40 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-[#F0D98A]">Menu Clarification Needed ({clarificationItems.length})</p>
            {clarificationItems.map((item) => (
              <p key={item.id} className="text-[#A7A7A7]">
                <strong className="text-[#F7F4EC]">{item.name}:</strong> {item.clarification_note}{' '}
                <button
                  type="button"
                  onClick={() => openEditProductModal(item)}
                  className="text-[#D4AF37] underline ml-1 cursor-pointer"
                >
                  Edit &amp; Confirm
                </button>
              </p>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300">{error}</div>
      )}

      {/* Category Filter + Add Category */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-8 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCatFilter('all')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
              activeCatFilter === 'all'
                ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923]'
            }`}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCatFilter(cat.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
                activeCatFilter === cat.id
                  ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                  : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleCreateCategory} className="lg:col-span-4 flex gap-2">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className="flex-1 rounded-lg bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={creatingCat || !newCatName.trim()}
            className="px-3.5 py-2 rounded-lg border border-[#D4AF37]/40 text-xs font-semibold text-[#F0D98A] hover:bg-[#1B1B1B] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            Add Category
          </button>
        </form>
      </div>

      {/* Products Table */}
      <div className="rounded-xl bg-[#1B1B1B] border border-[#2C2923] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-[#A7A7A7] border-b border-[#2C2923]">
              <tr>
                <th className="py-3 px-4 font-semibold">Item</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Selling Price (PKR)</th>
                <th className="py-3 px-4 font-semibold">Food Cost</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2923]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#A7A7A7]">
                    Loading menu items...
                  </td>
                </tr>
              ) : (
                displayedProducts.map((p) => {
                  const catName = categories.find((c) => c.id === p.category_id)?.name ?? '—';
                  return (
                    <tr key={p.id} className="hover:bg-[#111111]/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-11 h-9 rounded object-cover border border-[#2C2923] shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-9 rounded bg-[#111111] border border-[#2C2923] flex items-center justify-center shrink-0">
                              <Utensils className="w-4 h-4 text-[#A7A7A7]/50" />
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-[#F7F4EC]">{p.name}</div>
                            {p.needs_clarification && (
                              <span className="text-[11px] text-[#F0D98A]">Needs price confirmation</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#A7A7A7]">{catName}</td>
                      <td className="py-3 px-4 font-mono-num text-[#F0D98A]">
                        {p.variants.length > 0
                          ? p.variants.map((v) => `${v.name[0]}:${v.price}`).join(' · ')
                          : formatPkr(p.base_price)}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#A7A7A7]">
                        {p.cost_price !== null && p.cost_price !== undefined ? formatPkr(p.cost_price) : 'Not set'}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(p)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            p.is_available
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                              : 'bg-red-950/60 text-red-300 border border-red-500/30'
                          }`}
                        >
                          {p.is_available ? 'Available' : 'Unavailable'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#2C2923] text-[#F7F4EC] hover:border-[#D4AF37] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add-ons & Extras Management */}
      <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Category Add-ons &amp; Extras</h3>
          <p className="text-xs text-[#A7A7A7]">
            Configure optional add-ons (such as Extra Topping) once pricing is confirmed.
          </p>
        </div>

        <form onSubmit={handleCreateAddon} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={newAddonCatId}
            onChange={(e) => setNewAddonCatId(e.target.value)}
            className="rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newAddonName}
            onChange={(e) => setNewAddonName(e.target.value)}
            placeholder="Add-on name (e.g., Extra Topping)"
            className="rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          />
          <input
            type="number"
            min={0}
            value={newAddonPrice}
            onChange={(e) => setNewAddonPrice(e.target.value)}
            placeholder="Price (PKR)"
            className="rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-semibold py-2 px-4 hover:bg-[#F0D98A] cursor-pointer"
          >
            Add Extra
          </button>
        </form>

        {addons.length > 0 ? (
          <div className="divide-y divide-[#2C2923]">
            {addons.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-[#F7F4EC]">{a.name}</span>
                  <span className="text-[#A7A7A7] ml-2">
                    ({categories.find((c) => c.id === a.category_id)?.name ?? 'Product-specific'})
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono-num text-[#F0D98A]">+{formatPkr(a.price)}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddon(a.id)}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#A7A7A7]">No active add-ons configured yet.</p>
        )}
      </div>

      {/* Product Edit / Create Modal */}
      {(creatingProduct || editingProduct) && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">
                {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Menu Item'}
              </h3>
              <button type="button" onClick={closeModal} className="text-[#A7A7A7] hover:text-[#F7F4EC] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A7A7A7] mb-1">Category</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2.5 text-[#F7F4EC]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#A7A7A7] mb-1">Exact Product Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2.5 text-[#F7F4EC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#A7A7A7] mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Leave blank if awaiting description"
                  className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A7A7A7] mb-1">Base Price (PKR, if no variants)</label>
                  <input
                    type="number"
                    min={0}
                    value={formBasePrice}
                    onChange={(e) => setFormBasePrice(e.target.value)}
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2.5 text-[#F7F4EC]"
                  />
                </div>
                <div>
                  <label className="block text-[#A7A7A7] mb-1">Food Cost (PKR, for Profit Analytics)</label>
                  <input
                    type="number"
                    min={0}
                    value={formCostPrice}
                    onChange={(e) => setFormCostPrice(e.target.value)}
                    placeholder="Optional ingredient cost"
                    className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2.5 text-[#F7F4EC]"
                  />
                </div>
              </div>

              {/* Image Upload */}
              <div className="space-y-2">
                <label className="block text-[#A7A7A7]">Food Photograph</label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="/assets/menu/... or upload below"
                    className="flex-1 rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4AF37]/40 text-[#F0D98A] hover:bg-[#111111] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageFileChange} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Variants */}
              <div className="space-y-2 pt-2 border-t border-[#2C2923]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F7F4EC]">Sizes / Variants</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormVariants((prev) => [...prev, { name: '', price: '', cost_price: '', is_available: true }])
                    }
                    className="text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    + Add Variant
                  </button>
                </div>
                {formVariants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={v.name}
                      onChange={(e) =>
                        setFormVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                      }
                      placeholder="Size (e.g. SMALL)"
                      className="col-span-4 rounded bg-[#111111] border border-[#2C2923] px-2.5 py-2 text-[#F7F4EC]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.price}
                      onChange={(e) =>
                        setFormVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)))
                      }
                      placeholder="Price PKR"
                      className="col-span-3 rounded bg-[#111111] border border-[#2C2923] px-2.5 py-2 text-[#F7F4EC]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={v.cost_price}
                      onChange={(e) =>
                        setFormVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, cost_price: e.target.value } : x))
                        )
                      }
                      placeholder="Cost PKR"
                      className="col-span-3 rounded bg-[#111111] border border-[#2C2923] px-2.5 py-2 text-[#F7F4EC]"
                    />
                    <button
                      type="button"
                      onClick={() => setFormVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-2 text-red-400 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-5 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formAvailable} onChange={(e) => setFormAvailable(e.target.checked)} />
                  <span>Available for ordering</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAllowInstructions}
                    onChange={(e) => setFormAllowInstructions(e.target.checked)}
                  />
                  <span>Allow special instructions</span>
                </label>
                {editingProduct?.needs_clarification && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-[#F0D98A]">
                    <input
                      type="checkbox"
                      checked={!formNeedsClarification}
                      onChange={(e) => setFormNeedsClarification(!e.target.checked)}
                    />
                    <span>Mark price as confirmed</span>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#2C2923]">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-[#2C2923] text-[#A7A7A7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 rounded-lg bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#F0D98A] cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
