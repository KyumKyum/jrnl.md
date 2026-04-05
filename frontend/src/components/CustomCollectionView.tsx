import { useState, useEffect, useCallback } from 'react';
import { getEntries, createEntry } from '../lib/api';
import type { Entry, Collection } from '../types/entry';
import EntryList from './EntryList';
import EntryInput from './EntryInput';
import MigrateModal from './MigrateModal';

interface CustomCollectionViewProps {
  collection: Collection;
  allCollections: Collection[];
}

export default function CustomCollectionView({ collection, allCollections }: CustomCollectionViewProps) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [migrateEntry, setMigrateEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(false);

  const loadEntries = useCallback(() => {
    setLoading(true);
    getEntries({ collection: 'custom', collection_id: collection.id })
      .then((data) => setEntries(data ?? []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [collection.id]);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const handleAdd = async (data: {
    content: string;
    type: Entry['type'];
    signifier: Entry['signifier'];
    indent: number;
  }) => {
    try {
      const entry = await createEntry({
        collection: 'custom',
        collection_id: collection.id,
        type: data.type,
        content: data.content,
        signifier: data.signifier,
        indent: data.indent,
        state: 'open',
      });
      setEntries((prev) => [...prev, entry]);
    } catch { /* ignore */ }
  };

  const handleUpdate = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const handleDelete = (id: number) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleMigrated = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border shrink-0">
        <h2 className="text-sm font-medium">
          {collection.icon && <span className="mr-2">{collection.icon}</span>}
          {collection.title}
        </h2>
      </div>

      <div className="flex-1 overflow-auto py-2">
        {loading ? (
          <div className="text-center text-sm text-muted-foreground py-8">Loading...</div>
        ) : (
          <EntryList
            entries={entries}
            mode="rapid"
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onMigrate={setMigrateEntry}
          />
        )}
      </div>

      <div className="shrink-0">
        <EntryInput onSubmit={handleAdd} placeholder={`Add to ${collection.title}...`} />
      </div>

      <MigrateModal
        entry={migrateEntry}
        collections={allCollections}
        onClose={() => setMigrateEntry(null)}
        onMigrated={handleMigrated}
      />
    </div>
  );
}
