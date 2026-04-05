import { useState } from 'react';
import { exportData, changePassword } from '../lib/api';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { FileJson, FileText, KeyRound } from 'lucide-react';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function ExportDialog({ open, onClose }: ExportDialogProps) {
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  const handleExport = (format: 'json' | 'md') => {
    exportData(format);
    onClose();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess(false);

    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess(true);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: any) {
      let msg = 'Failed to change password.';
      try { msg = JSON.parse(err.message)?.error ?? msg; } catch {}
      setPwError(msg);
    } finally {
      setPwLoading(false);
    }
  };

  const handleClose = () => {
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setPwError('');
    setPwSuccess(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Export your journal data or manage your account.
          </DialogDescription>
        </DialogHeader>

        {/* Export */}
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Export</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleExport('json')}
              className="flex flex-col items-center gap-2 p-4 border border-border rounded-sm hover:bg-accent transition-colors"
            >
              <FileJson className="h-7 w-7 text-muted-foreground" />
              <div className="text-center">
                <div className="text-sm font-medium">JSON</div>
                <div className="text-xs text-muted-foreground">Full backup</div>
              </div>
            </button>

            <button
              onClick={() => handleExport('md')}
              className="flex flex-col items-center gap-2 p-4 border border-border rounded-sm hover:bg-accent transition-colors"
            >
              <FileText className="h-7 w-7 text-muted-foreground" />
              <div className="text-center">
                <div className="text-sm font-medium">Markdown</div>
                <div className="text-xs text-muted-foreground">Human-readable</div>
              </div>
            </button>
          </div>
        </div>

        {/* Change Password */}
        <div className="border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
            <KeyRound className="h-3 w-3" /> Change Password
          </p>
          <form onSubmit={handleChangePassword} className="flex flex-col gap-2">
            <Input
              type="password"
              placeholder="Current password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              autoComplete="current-password"
              required
            />
            <Input
              type="password"
              placeholder="New password (min 8 chars)"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              autoComplete="new-password"
              required
            />
            <Input
              type="password"
              placeholder="Confirm new password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              autoComplete="new-password"
              required
            />
            {pwError && <p className="text-xs text-red-500">{pwError}</p>}
            {pwSuccess && <p className="text-xs text-green-600">Password changed successfully.</p>}
            <Button type="submit" variant="outline" size="sm" disabled={pwLoading}>
              {pwLoading ? 'Updating…' : 'Update Password'}
            </Button>
          </form>
        </div>

        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={handleClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
