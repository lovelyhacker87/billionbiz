import { Button, Card } from '@billionbiz/ui';
import { FolderOpen, Loader2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { AdminEmptyState, AdminPageHeader } from '../../components/admin/AdminPrimitives';
import { type V1Collection, adminV1Api } from '../../lib/adminV1Api';

export function CollectionsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [collections, setCollections] = useState<V1Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await adminV1Api.listCollections(storeId);
      setCollections(res.collections);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId || !title.trim()) return;
    await adminV1Api.createCollection(storeId, { title: title.trim(), description });
    setTitle('');
    setDescription('');
    await load();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Collections"
        description="Group products into storefront collections automatically linked to /collections/[handle]."
      />

      <Card className="rounded-[16px] border-[#DEDBD0] bg-white p-5 shadow-none">
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Collection title (e.g. Festive Wear)"
            className="h-10 rounded-[10px] border border-[#DEDBD0] px-3 text-[13.5px]"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            className="h-10 rounded-[10px] border border-[#DEDBD0] px-3 text-[13.5px]"
          />
          <Button type="submit">
            <Plus className="h-4 w-4" /> Create collection
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden rounded-[16px] border-[#DEDBD0] bg-white shadow-none">
        {loading ? (
          <div className="flex items-center gap-2 p-8 text-[13.5px] text-[#646660]">
            <Loader2 className="h-4 w-4 animate-spin text-[#064652]" /> Loading collections…
          </div>
        ) : collections.length === 0 ? (
          <AdminEmptyState
            icon={FolderOpen}
            title="No collections yet"
            description="Create a collection above to organize products on your storefront."
          />
        ) : (
          <ul className="divide-y divide-[#EAE8DF]">
            {collections.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-[#FAF8F3]"
              >
                <div>
                  <div className="text-[14px] font-semibold text-[#1B1D1A]">{c.title}</div>
                  <div className="mt-0.5 text-[12px] text-[#646660]">
                    <span className="font-mono">/collections/{c.handle}</span>
                    {c.description ? ` · ${c.description}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${c.title}`}
                  onClick={async () => {
                    await adminV1Api.deleteCollection(storeId, c.id);
                    await load();
                  }}
                  className="cursor-pointer rounded-[8px] p-1.5 text-[#A8341F] transition-colors hover:bg-[#F4DBD3]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
