import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export type AdminLang = 'ar' | 'en';

export interface ConfirmRequest {
  title: string;
  description: string;
  requireReason?: boolean;
  requirePassword?: boolean;
  danger?: boolean;
  confirmLabel?: string;
  onConfirm: (reason: string, passwordConfirm: string) => Promise<void>;
}

export const AdminCard: React.FC<{
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, right, children, className = '' }) => (
  <div
    className={`rounded-2xl bg-[#0d111a] border border-purple-500/20 shadow-[0_12px_36px_rgba(3,5,12,0.55)] ${className}`}
  >
    {(title || right) && (
      <div className="px-5 py-3.5 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
        <div>
          {title && <h3 className="font-extrabold text-sm text-white tracking-wide">{title}</h3>}
          {subtitle && <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {right}
      </div>
    )}
    <div className="p-5">{children}</div>
  </div>
);

export const StatusBadge: React.FC<{
  tone: 'emerald' | 'amber' | 'rose' | 'blue' | 'purple' | 'slate';
  label: string;
}> = ({ tone, label }) => {
  const styles: Record<typeof tone, string> = {
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    blue: 'bg-blue-500/15 text-blue-300 border-blue-400/30',
    purple: 'bg-purple-500/20 text-purple-200 border-purple-400/35',
    slate: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${styles[tone]}`}>
      {label}
    </span>
  );
};

export const ConfirmActionModal: React.FC<{
  request: ConfirmRequest | null;
  lang: AdminLang;
  onClose: () => void;
}> = ({ request, lang, onClose }) => {
  const [reason, setReason] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!request) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (request.requireReason && reason.trim().length < 3) {
      setErr(lang === 'ar' ? 'يرجى كتابة السبب (3 أحرف على الأقل).' : 'Please provide a clear reason (min 3 chars).');
      return;
    }
    if (request.requirePassword && !passwordConfirm) {
      setErr(lang === 'ar' ? 'أدخل كلمة مرور المدير للتأكيد.' : 'Enter your admin password to confirm.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await request.onConfirm(reason.trim() || 'Confirmed by administrator', passwordConfirm);
      setReason('');
      setPasswordConfirm('');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl bg-[#0d111a] border border-purple-500/35 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {request.danger ? (
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-blue-400" />
            )}
            <h3 className="font-black text-sm text-white">{request.title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setErr('');
              onClose();
            }}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-300 leading-relaxed">{request.description}</p>

          {request.requireReason && (
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-200">
                {lang === 'ar' ? 'السبب الموثق (يُسجّل في Audit Log)' : 'Documented Reason (Logged in Audit)'}
              </label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب سبب الإجراء...' : 'Enter audit reason...'}
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white focus:border-purple-400 outline-none"
              />
            </div>
          )}

          {request.requirePassword && (
            <div className="space-y-1.5">
              <label className="block font-bold text-amber-300">
                {lang === 'ar' ? 'تأكيد كلمة مرور Super Admin' : 'Super Admin Password Re-Verification'}
              </label>
              <input
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-xl bg-[#07090f] border border-amber-400/35 text-white focus:border-amber-400 outline-none"
              />
            </div>
          )}

          {err && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-300 font-semibold">
              {err}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 font-bold"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`px-5 py-2 rounded-xl font-black text-white ${
                request.danger
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110'
              } disabled:opacity-50`}
            >
              {busy ? '...' : request.confirmLabel || (lang === 'ar' ? 'تأكيد التنفيذ' : 'Confirm Action')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
