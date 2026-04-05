import { useState } from 'react';
import { format, addMonths } from 'date-fns';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from './ui/dialog';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Input } from './ui/input';
import { migrateEntry } from '../lib/api';
import type { Entry, Collection, EntryCollection } from '../types/entry';

interface MigrateModalProps {
  entry: Entry | null;
  collections: Collection[];
  onClose: () => void;
  onMigrated: (updated: Entry) => void;
}

type Destination = 'future' | 'monthly' | 'daily' | 'custom';

function getMonthOptions(count = 6): string[] {
  const months: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    months.push(format(addMonths(now, i), 'yyyy-MM'));
  }
  return months;
}

export default function MigrateModal({ entry, collections, onClose, onMigrated }: MigrateModalProps) {
  const [destination, setDestination] = useState<Destination>('monthly');
  const [targetMonth, setTargetMonth] = useState(() => format(new Date(), 'yyyy-MM'));
  const [targetDate, setTargetDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [targetCollectionId, setTargetCollectionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const monthOptions = getMonthOptions(12);
  const customCollections = collections.filter((c) => c.type === 'custom' && !c.archived);

  const handleConfirm = async () => {
    if (!entry) return;
    setLoading(true);
    setError('');
    try {
      let target_collection: EntryCollection;
      let target_date: string | undefined;
      let target_month: string | undefined;
      let target_collection_id: number | undefined;

      if (destination === 'future') {
        target_collection = 'future';
        target_month = targetMonth;
      } else if (destination === 'monthly') {
        target_collection = 'monthly';
        target_month = targetMonth;
      } else if (destination === 'daily') {
        target_collection = 'daily';
        target_date = targetDate;
      } else {
        target_collection = 'custom';
        if (!targetCollectionId) { setError('Select a collection'); setLoading(false); return; }
        target_collection_id = targetCollectionId;
      }

      const updated = await migrateEntry(entry.id, {
        target_collection,
        target_date,
        target_month,
        target_collection_id,
      });
      onMigrated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Migration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!entry} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Migrate Entry</DialogTitle>
        </DialogHeader>

        {entry && (
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-sm text-sm italic text-muted-foreground">
              "{entry.content}"
            </div>

            <div>
              <label className="text-sm text-muted-foreground block mb-1">Destination</label>
              <Select value={destination} onValueChange={(v) => setDestination(v as Destination)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly Log</SelectItem>
                  <SelectItem value="future">Future Log</SelectItem>
                  <SelectItem value="daily">Daily Log</SelectItem>
                  <SelectItem value="custom">Custom Collection</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(destination === 'future' || destination === 'monthly') && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Month</label>
                <Select value={targetMonth} onValueChange={setTargetMonth}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthOptions.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {destination === 'daily' && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Date</label>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            )}

            {destination === 'custom' && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Collection</label>
                <Select
                  value={targetCollectionId ? String(targetCollectionId) : ''}
                  onValueChange={(v) => setTargetCollectionId(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select collection..." />
                  </SelectTrigger>
                  <SelectContent>
                    {customCollections.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.icon} {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={loading}>
            {loading ? 'Migrating...' : 'Migrate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
