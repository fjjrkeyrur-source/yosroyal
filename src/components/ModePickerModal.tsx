import React, { useState } from 'react';
import { Check, Copy, Crosshair, Download, Shield, Sparkles, Swords, Target, Trash2, Users, Wrench, X } from 'lucide-react';
import { GAME_MODES, PLAYER_CLASSES } from '../game/data';
import { t } from '../game/i18n';
import { BuildEditMode, BuildMaterial, BuildPieceType, GameModeId, PlayerClassId, PlayerSave, TrainingSubMode } from '../game/types';

interface ModePickerModalProps {
  save: PlayerSave;
  disabledModeIds?: string[];
  onSelectMode: (modeId: GameModeId) => void;
  onSelectClass: (classId: PlayerClassId) => void;
  onSelectTrainingSub: (sub: TrainingSubMode) => void;
  onImportCreative?: (structures: PlayerSave['creativeStructures']) => void;
  onClearCreative?: () => void;
  onClose: () => void;
  onPlayNow: () => void;
}

const VALID_PIECES: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
const VALID_MATS: BuildMaterial[] = ['wood', 'stone', 'metal'];
const VALID_EDITS: BuildEditMode[] = ['solid', 'window', 'door', 'half', 'arch'];

export const ModePickerModal: React.FC<ModePickerModalProps> = ({
  save,
  disabledModeIds = [],
  onSelectMode,
  onSelectClass,
  onSelectTrainingSub,
  onImportCreative,
  onClearCreative,
  onClose,
  onPlayNow,
}) => {
  const lang = save.settings.language;
  const [islandCodeInput, setIslandCodeInput] = useState('');
  const [codeMsg, setCodeMsg] = useState<string | null>(null);

  const handleExportCode = () => {
    try {
      const payload = JSON.stringify(save.creativeStructures.slice(0, 120));
      const encoded = `YOS-${btoa(unescape(encodeURIComponent(payload)))}`;
      setIslandCodeInput(encoded);
      navigator.clipboard?.writeText(encoded).catch(() => {});
      setCodeMsg(
        lang === 'ar'
          ? `تم توليد كود الجزيرة المحلية (${save.creativeStructures.length} قطعة) ونسخه.`
          : `Local island code generated (${save.creativeStructures.length} pieces) and copied.`,
      );
    } catch {
      setCodeMsg(lang === 'ar' ? 'تعذر توليد الكود.' : 'Failed to generate code.');
    }
  };

  const handleImportCode = () => {
    if (!onImportCreative) return;
    try {
      const cleaned = islandCodeInput.trim().replace(/^YOS-/, '');
      const decoded = decodeURIComponent(escape(atob(cleaned)));
      const parsed = JSON.parse(decoded);
      if (!Array.isArray(parsed)) throw new Error('Invalid');
      const safe: PlayerSave['creativeStructures'] = parsed
        .slice(0, 120)
        .filter(
          (item) =>
            item &&
            VALID_PIECES.includes(item.type) &&
            VALID_MATS.includes(item.material) &&
            VALID_EDITS.includes(item.edit) &&
            Number.isFinite(item.x) &&
            Number.isFinite(item.y) &&
            Number.isFinite(item.z) &&
            Number.isFinite(item.rotY),
        )
        .map((item) => ({
          type: item.type,
          material: item.material,
          edit: item.edit,
          x: Number(item.x),
          y: Number(item.y),
          z: Number(item.z),
          rotY: Number(item.rotY),
        }));
      onImportCreative(safe);
      setCodeMsg(
        lang === 'ar'
          ? `تم استيراد ${safe.length} قطعة بنجاح! اضغط PLAY للدخول إلى جزيرتك.`
          : `Imported ${safe.length} pieces! Press PLAY to enter your island.`,
      );
    } catch {
      setCodeMsg(lang === 'ar' ? 'كود الجزيرة غير صالح.' : 'Invalid island code.');
    }
  };

  const trainingSubs: Array<{ id: TrainingSubMode; label: string; icon: React.ReactNode }> = [
    { id: 'aim', label: t(lang, 'trainingAim'), icon: <Target className="w-4 h-4" /> },
    { id: 'range', label: t(lang, 'trainingRange'), icon: <Crosshair className="w-4 h-4" /> },
    { id: 'sniper', label: t(lang, 'trainingSniper'), icon: <Sparkles className="w-4 h-4" /> },
    { id: 'build_edit', label: t(lang, 'trainingBuild'), icon: <Wrench className="w-4 h-4" /> },
    { id: 'duel_1v1', label: t(lang, 'trainingDuel'), icon: <Swords className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#0d021c]/85 flex items-center justify-center p-1.5 sm:p-4">
      <div className="w-full max-w-5xl max-h-[90vh] sm:max-h-[88vh] rounded-xl sm:rounded-2xl yos-panel-strong flex flex-col overflow-hidden animate-pop-in">
        <div className="flex items-center justify-between px-2.5 sm:px-5 py-1.5 sm:py-3.5 border-b border-purple-300/20">
          <div>
            <h2 className="font-extrabold text-sm sm:text-xl text-white">{t(lang, 'changeMode')}</h2>
            <p className="hidden sm:block text-xs text-purple-200/80">{t(lang, 'localNotice')}</p>
          </div>
          <button onClick={onClose} className="p-1 sm:p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white">
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto yos-scroll p-2 sm:p-5 space-y-2.5 sm:space-y-6">
          {/* Modes Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-3">
            {GAME_MODES.map((m) => {
              const active = save.selectedMode === m.id;
              const isDisabled = disabledModeIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  disabled={isDisabled}
                  onClick={() => !isDisabled && onSelectMode(m.id)}
                  className={`relative p-2 sm:p-4 rounded-lg sm:rounded-xl text-start transition-all border ${
                    isDisabled
                      ? 'bg-[#120624] border-rose-500/25 opacity-55 cursor-not-allowed'
                      : active
                        ? 'bg-[#3b1575] border-yellow-300 shadow-lg'
                        : 'bg-[#210b42] border-purple-300/15 hover:border-purple-300/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5 sm:mb-1.5">
                    <span className="font-extrabold text-xs sm:text-base text-white truncate">{m.name[lang]}</span>
                    {active && <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-300 shrink-0" />}
                  </div>
                  <p className="text-[10px] sm:text-xs text-purple-200/85 leading-snug sm:leading-relaxed line-clamp-2 mb-1.5 sm:mb-3">{m.description[lang]}</p>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 text-[9px] sm:text-[11px] font-bold text-purple-200/90">
                    <span className="inline-flex items-center gap-0.5 sm:gap-1">
                      <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3" style={{ color: m.accent }} />
                      {m.teamSize === 1 ? 'Solo' : `${m.teamSize}v${m.teamSize}`} • {m.maxPlayers}
                    </span>
                    <span className="inline-flex items-center gap-0.5 sm:gap-1">
                      <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-300" />
                      {m.buildEnabled ? (lang === 'ar' ? 'بناء' : 'Build') : lang === 'ar' ? 'بلا بناء' : 'No Build'}
                    </span>
                    {m.ltmTag && <span className="text-yellow-300 truncate">{m.ltmTag[lang]}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Training Sub-Modes */}
          {save.selectedMode === 'training' && (
            <div className="p-2.5 sm:p-4 rounded-xl bg-[#191642] border border-cyan-400/35">
              <div className="font-bold text-xs sm:text-sm text-cyan-300 mb-2 sm:mb-3">
                {lang === 'ar' ? 'اختر نوع التدريب داخل الساحة:' : 'Select Training Drill:'}
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {trainingSubs.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => onSelectTrainingSub(sub.id)}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors ${
                      save.trainingSubMode === sub.id
                        ? 'bg-cyan-400 text-[#120426]'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {sub.icon}
                    <span>{sub.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Creative Local Island Codes */}
          {save.selectedMode === 'creative' && (
            <div className="p-2.5 sm:p-4 rounded-xl bg-[#10262a] border border-teal-400/35 space-y-2 sm:space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-xs sm:text-sm text-teal-300">
                    {lang === 'ar' ? 'إدارة جزيرتك الإبداعية (أكواد محلية)' : 'Creative Island Manager (Local Codes)'}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-teal-100/75">
                    {lang === 'ar'
                      ? `القطع المحفوظة: ${save.creativeStructures.length} / 120`
                      : `Saved pieces: ${save.creativeStructures.length} / 120`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={handleExportCode}
                    className="px-2.5 py-1 rounded-lg bg-teal-400 text-[#08171a] text-[11px] font-black flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    {lang === 'ar' ? 'نسخ الكود' : 'Export'}
                  </button>
                  {onClearCreative && (
                    <button
                      onClick={() => {
                        onClearCreative();
                        setCodeMsg(lang === 'ar' ? 'تم مسح الجزيرة المحفوظة.' : 'Saved island cleared.');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-bold flex items-center gap-1 hover:bg-rose-500/35"
                    >
                      <Trash2 className="w-3 h-3" />
                      {lang === 'ar' ? 'مسح' : 'Clear'}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-1.5 sm:gap-2">
                <input
                  value={islandCodeInput}
                  onChange={(e) => setIslandCodeInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'الصق كود YOS-... للاستيراد' : 'Paste YOS-... code'}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/35 border border-teal-400/25 text-[11px] text-white placeholder:text-slate-400 font-mono"
                />
                <button
                  onClick={handleImportCode}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  {lang === 'ar' ? 'استيراد' : 'Import'}
                </button>
              </div>
              {codeMsg && <div className="text-[10px] font-bold text-amber-300">{codeMsg}</div>}
            </div>
          )}

          {/* Player Class Selection */}
          <div>
            <h3 className="font-extrabold text-xs sm:text-sm text-purple-100 mb-1.5 sm:mb-2.5">{t(lang, 'selectClass')}</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2.5">
              {PLAYER_CLASSES.map((cls) => {
                const active = save.equipped.classId === cls.id;
                return (
                  <button
                    key={cls.id}
                    onClick={() => onSelectClass(cls.id)}
                    className={`p-2 sm:p-3 rounded-lg sm:rounded-xl text-start border transition-colors ${
                      active ? 'bg-[#351366] border-yellow-300' : 'bg-[#1c0838] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="font-bold text-[11px] sm:text-sm truncate" style={{ color: cls.color }}>
                      {cls.name[lang]}
                    </div>
                    <div className="text-[9px] sm:text-[11px] text-purple-200/80 mt-0.5 truncate">{cls.role[lang]}</div>
                    <div className="hidden sm:block text-[10px] text-purple-200/70 mt-1.5 leading-snug">{cls.passive[lang]}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 sm:gap-3 px-3 sm:px-5 py-2 sm:py-3.5 border-t border-purple-300/20 bg-[#140529]">
          <button onClick={onClose} className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold text-white">
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
          <button onClick={onPlayNow} className="yos-btn-play px-5 sm:px-8 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl font-display font-black text-sm sm:text-base">
            {t(lang, 'playBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
