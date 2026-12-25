import { Button, Card } from '@billionbiz/ui';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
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
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Collections</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Group products into storefront collections automatically linked to
          `/collections/[handle]`.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Collection title (e.g. Festive Wear)"
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <Button type="submit">
            <Plus className="h-4 w-4" /> Create collection
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm text-[var(--bb-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading collections…
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {collections.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <div className="font-semibold">{c.title}</div>
                  <div className="text-[12px] text-[var(--bb-text-tertiary)]">
                    /collections/{c.handle} · {c.description}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminV1Api.deleteCollection(storeId, c.id);
                    await load();
                  }}
                  className="rounded-md p-1.5 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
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
