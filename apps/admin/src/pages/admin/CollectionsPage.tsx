import { Badge, Button, Card, Input } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { adminApi } from '../../lib/adminApi';

export function CollectionsPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-collections'],
    queryFn: adminApi.getCollections,
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: adminApi.createCollection,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-collections'] });
      setTitle('');
      setDescription('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteCollection,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-collections'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate({ title: title.trim(), description, isActive: true });
  };

  const collections = data?.collections ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Collections
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Group products into curated collections for your storefront.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
          <Input
            required
            placeholder="Collection title (e.g. Summer Drop)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-4"
          />
          <Input
            placeholder="Short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="sm:col-span-6"
          />
          <Button
            type="submit"
            className="h-[42px] sm:col-span-2"
            disabled={createMutation.isPending}
          >
            <Plus className="h-4 w-4" strokeWidth={1.8} /> Create
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden p-0">
        {collections.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FolderKanban
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
              No collections yet
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {collections.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-[var(--bb-bg)]"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[14px] font-semibold text-[var(--bb-text-primary)]">
                      {c.title}
                    </span>
                    <Badge tone={c.isActive ? 'success' : 'neutral'}>/{c.handle}</Badge>
                  </div>
                  {c.description && (
                    <p className="mt-0.5 text-[13px] text-[var(--bb-text-secondary)]">
                      {c.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(c.id)}
                  className="rounded-[8px] p-1.5 text-[var(--bb-text-tertiary)] hover:bg-[var(--bb-danger-bg)] hover:text-[var(--bb-danger)] cursor-pointer"
                  aria-label="Delete collection"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
