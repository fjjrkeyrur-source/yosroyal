import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  Gamepad2,
  Map as MapIcon,
  Plus,
  Save,
  ShieldCheck,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  AdminGameModeConfig,
  AdminMapConfig,
  AdminQuestConfig,
  AdminWeaponConfig,
  RankedAdminConfig,
} from '../../../server/adminTypes';
import { adminApi, hasClientPerm, type SanitizedStaff } from '../adminApi';
import { AdminCard, StatusBadge, type AdminLang, type ConfirmRequest } from '../adminUi';

interface SectionCommonProps {
  lang: AdminLang;
  staff: SanitizedStaff;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
  askConfirm: (req: ConfirmRequest) => void;
}

/* ============================================================================
 * 7. WEAPONS & BALANCE SIMULATOR
 * ============================================================================ */
export const WeaponsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [weapons, setWeapons] = useState<AdminWeaponConfig[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newCat, setNewCat] = useState<AdminWeaponConfig['category']>('ar');
  const canWrite = hasClientPerm(staff, 'weapons.write');

  useEffect(() => {
    adminApi
      .getWeapons()
      .then((r) => {
        setWeapons(r.weapons);
        if (r.weapons.length > 0) setSelectedId(r.weapons[0].id);
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading weapons', 'err'));
  }, []);

  const selected = weapons.find((w) => w.id === selectedId) || weapons[0] || null;
  const updateLocal = (patch: Partial<AdminWeaponConfig>) => {
    if (!selected) return;
    setWeapons((prev) => prev.map((w) => (w.id === selected.id ? { ...w, ...patch } : w)));
  };

  const bodyDps = selected ? Math.round(selected.damage * selected.fireRate) : 0;
  const headDps = selected ? Math.round(selected.damage * selected.headshotMult * selected.fireRate) : 0;
  const ttk200 = bodyDps > 0 ? (200 / bodyDps).toFixed(2) : '0.00';

  return (
    <div className="space-y-5">
      {canWrite && (
        <AdminCard title={lang === 'ar' ? 'إضافة سلاح جديد' : 'Add Weapon Blueprint'}>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              value={newNameAr}
              onChange={(e) => setNewNameAr(e.target.value)}
              placeholder="الاسم بالعربية..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={newNameEn}
              onChange={(e) => setNewNameEn(e.target.value)}
              placeholder="Weapon Name (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as AdminWeaponConfig['category'])}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="ar">Assault Rifle</option>
              <option value="smg">SMG</option>
              <option value="shotgun">Shotgun</option>
              <option value="sniper">Sniper</option>
              <option value="pistol">Pistol</option>
              <option value="explosive">Explosive</option>
            </select>
            <button
              onClick={async () => {
                if (!newNameEn.trim() && !newNameAr.trim()) return;
                const r = await adminApi.createWeapon({
                  name: { ar: newNameAr || newNameEn, en: newNameEn || newNameAr },
                  category: newCat,
                });
                setWeapons((prev) => [r.weapon, ...prev]);
                setSelectedId(r.weapon.id);
                setNewNameAr('');
                setNewNameEn('');
                notify(lang === 'ar' ? 'تمت إضافة السلاح' : 'Weapon created');
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ar' ? 'إضافة' : 'Create'}
            </button>
          </div>
        </AdminCard>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <AdminCard title={`${lang === 'ar' ? 'ترسانة الأسلحة' : 'Weapon Arsenal'} (${weapons.length})`}>
          <div className="space-y-2 max-h-[480px] overflow-y-auto yos-scroll text-xs">
            {weapons.map((w) => (
              <button
                key={w.id}
                onClick={() => setSelectedId(w.id)}
                className={`w-full text-start p-3 rounded-xl border transition ${
                  selected?.id === w.id
                    ? 'bg-purple-600/20 border-purple-400/50'
                    : 'bg-[#07090f] border-white/10 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{w.name[lang]}</span>
                  <StatusBadge tone={w.enabled ? 'emerald' : 'slate'} label={`v${w.version}`} />
                </div>
                <div className="text-[11px] text-slate-400 mt-1 flex justify-between">
                  <span>
                    {w.category.toUpperCase()} · {w.rarity}
                  </span>
                  <span className="font-num text-blue-300">DMG {w.damage} · DPS {Math.round(w.damage * w.fireRate)}</span>
                </div>
              </button>
            ))}
          </div>
        </AdminCard>

        {selected && (
          <AdminCard
            title={`${selected.name[lang]} (v${selected.version})`}
            subtitle={lang === 'ar' ? 'محاكي التوازن، الملحقات، والنشر الفوري' : 'DPS simulator, attachments & versioned publish'}
            className="xl:col-span-2"
            right={
              canWrite && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      askConfirm({
                        title: lang === 'ar' ? 'حذف سلاح' : 'Delete Weapon',
                        description: selected.name[lang],
                        requireReason: true,
                        danger: true,
                        onConfirm: async (reason) => {
                          await adminApi.deleteWeapon(selected.id, reason);
                          setWeapons((prev) => prev.filter((x) => x.id !== selected.id));
                          notify(lang === 'ar' ? 'تم حذف السلاح' : 'Weapon deleted');
                        },
                      })
                    }
                    className="p-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      const r = await adminApi.updateWeapon(selected.id, {
                        ...selected,
                        reason: 'Published weapon balance pass',
                      });
                      setWeapons((prev) => prev.map((w) => (w.id === selected.id ? r.weapon : w)));
                      notify(lang === 'ar' ? `تم نشر التوازن v${r.weapon.version}` : `Published v${r.weapon.version}`);
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-black text-white flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    {lang === 'ar' ? 'نشر التحديث' : 'Publish Update'}
                  </button>
                </div>
              )
            }
          >
            <div className="space-y-4 text-xs">
              {/* Live Balance Simulator Banner */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-gradient-to-r from-purple-900/35 to-blue-900/30 border border-purple-400/30">
                <div>
                  <div className="text-[10px] text-slate-300">{lang === 'ar' ? 'ضرر الثانية (DPS)' : 'Body DPS'}</div>
                  <div className="font-num font-black text-xl text-blue-300">{bodyDps}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-300">{lang === 'ar' ? 'DPS إصابة الرأس' : 'Headshot DPS'}</div>
                  <div className="font-num font-black text-xl text-purple-300">{headDps}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-300">{lang === 'ar' ? 'وقت الإقصاء (200 HP)' : 'TTK (200 HP)'}</div>
                  <div className="font-num font-black text-xl text-amber-300">{ttk200}s</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['damage', lang === 'ar' ? 'الضرر' : 'Damage', 1],
                    ['headshotMult', lang === 'ar' ? 'مضاعف الرأس' : 'Headshot ×', 0.05],
                    ['fireRate', lang === 'ar' ? 'سرعة الإطلاق' : 'Fire Rate', 0.1],
                    ['reloadTime', lang === 'ar' ? 'زمن التلقيم' : 'Reload (s)', 0.1],
                    ['magSize', lang === 'ar' ? 'حجم المخزن' : 'Mag Size', 1],
                    ['range', lang === 'ar' ? 'المدى (م)' : 'Range (m)', 5],
                    ['spread', lang === 'ar' ? 'الانتشار' : 'Spread', 0.002],
                    ['recoil', lang === 'ar' ? 'الارتداد' : 'Recoil', 0.001],
                  ] as const
                ).map(([field, label, step]) => (
                  <label key={field} className="p-2.5 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                    <span className="text-slate-400">{label}</span>
                    <input
                      type="number"
                      step={step}
                      disabled={!canWrite}
                      value={selected[field]}
                      onChange={(e) => updateLocal({ [field]: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#07090f] border border-white/10">
                <label className="flex items-center gap-2 font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={selected.enabled}
                    disabled={!canWrite}
                    onChange={(e) => updateLocal({ enabled: e.target.checked })}
                  />
                  {lang === 'ar' ? 'مفعل في غنائم المباريات' : 'Enabled in Live Loot Pool'}
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">{lang === 'ar' ? 'الملحقات:' : 'Attachments:'}</span>
                  <input
                    value={selected.attachments.join(', ')}
                    disabled={!canWrite}
                    onChange={(e) =>
                      updateLocal({
                        attachments: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-64 px-2.5 py-1 rounded bg-[#0d111a] border border-white/15 text-white"
                  />
                </div>
              </div>
            </div>
          </AdminCard>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. MAP EDITOR SECTION
 * ============================================================================ */
export const MapsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [maps, setMaps] = useState<AdminMapConfig[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const canWrite = hasClientPerm(staff, 'maps.write');

  useEffect(() => {
    adminApi
      .getMaps()
      .then((r) => {
        setMaps(r.maps);
        if (r.maps.length > 0) setSelectedId(r.maps[0].id);
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading maps', 'err'));
  }, []);

  const map = maps.find((m) => m.id === selectedId) || maps[0] || null;
  const patchMap = (patch: Partial<AdminMapConfig>) => {
    if (!map) return;
    setMaps((prev) => prev.map((m) => (m.id === map.id ? { ...m, ...patch } : m)));
  };

  if (!map) return null;

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'محرر الخريطة والعاصفة والطقس' : 'Island Map, POIs, Storm & Weather Control'}
        subtitle={`${map.name[lang]} · ${map.version}`}
        right={
          canWrite && (
            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  const r = await adminApi.createMap({
                    name: { ar: 'خريطة تكتيكية جديدة', en: 'Tactical Arena Expansion' },
                    version: 'v1.0.0',
                    published: false,
                  });
                  setMaps((prev) => [r.map, ...prev]);
                  setSelectedId(r.map.id);
                  notify(lang === 'ar' ? 'تم إنشاء خريطة جديدة' : 'New map draft created');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-white"
              >
                + {lang === 'ar' ? 'خريطة جديدة' : 'New Map'}
              </button>
              <button
                onClick={async () => {
                  const r = await adminApi.updateMap(map.id, { ...map, reason: 'Published map layout & storm rules' });
                  setMaps((prev) => prev.map((x) => (x.id === map.id ? r.map : x)));
                  notify(lang === 'ar' ? 'تم نشر إعدادات الخريطة' : 'Map published');
                }}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-black text-white"
              >
                {lang === 'ar' ? 'حفظ ونشر الخريطة' : 'Save & Publish Map'}
              </button>
            </div>
          )
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 text-xs">
          {/* Interactive 2D Radar Preview */}
          <div className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-purple-200 flex items-center gap-1.5">
                <MapIcon className="w-4 h-4" />
                {lang === 'ar' ? 'رادار المواقع ومسار الطائرة' : 'POI Radar & Drop Route'}
              </span>
              <span className="font-num text-slate-400">{map.dropRouteAngleDeg}°</span>
            </div>
            <div className="relative aspect-square rounded-2xl bg-gradient-to-br from-[#0c1a2e] via-[#13192b] to-[#1d1130] border border-purple-500/30 overflow-hidden">
              <svg viewBox="-150 -150 300 300" className="w-full h-full">
                <circle cx="0" cy="0" r="135" fill="none" stroke="#3b82f6" strokeOpacity="0.25" strokeDasharray="6 6" />
                {/* Drop route line */}
                <line
                  x1={-140 * Math.cos((map.dropRouteAngleDeg * Math.PI) / 180)}
                  y1={-140 * Math.sin((map.dropRouteAngleDeg * Math.PI) / 180)}
                  x2={140 * Math.cos((map.dropRouteAngleDeg * Math.PI) / 180)}
                  y2={140 * Math.sin((map.dropRouteAngleDeg * Math.PI) / 180)}
                  stroke="#facc15"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                {map.zones.map((z) => (
                  <g key={z.id}>
                    <circle
                      cx={z.x}
                      cy={z.z}
                      r={z.radius * 0.7}
                      fill={z.enabled ? (z.secretBunker ? '#a855f7' : '#3b82f6') : '#475569'}
                      fillOpacity={z.enabled ? 0.25 : 0.1}
                      stroke={z.secretBunker ? '#c084fc' : '#60a5fa'}
                      strokeWidth="1.5"
                    />
                    <text x={z.x} y={z.z + 3} textAnchor="middle" fill="#e2e8f0" fontSize="8" fontWeight="bold">
                      {z.name.en.slice(0, 10)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'الطقس' : 'Weather'}</span>
                <select
                  value={map.weather}
                  disabled={!canWrite}
                  onChange={(e) => patchMap({ weather: e.target.value as AdminMapConfig['weather'] })}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white"
                >
                  <option value="golden">Golden Hour</option>
                  <option value="overcast_rain">Stormy Overcast</option>
                  <option value="thunderstorm">Thunderstorm (Lightning)</option>
                  <option value="sandstorm">Sandstorm</option>
                  <option value="snow">Snowfall (Frost Peak)</option>
                  <option value="dusk">Neon Dusk</option>
                  <option value="night">Tactical Night</option>
                  <option value="reality_collapse">Reality Collapse (Live Event)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'النسخة' : 'Version'}</span>
                <input
                  value={map.version}
                  disabled={!canWrite}
                  onChange={(e) => patchMap({ version: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
            </div>
          </div>

          {/* Zone Controls & Storm Rules */}
          <div className="xl:col-span-2 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'اسم الخريطة' : 'Map Name'}</span>
                <input
                  value={lang === 'ar' ? map.name.ar : map.name.en}
                  disabled={!canWrite}
                  onChange={(e) =>
                    patchMap({
                      name: lang === 'ar' ? { ...map.name, ar: e.target.value } : { ...map.name, en: e.target.value },
                    })
                  }
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white"
                />
              </label>
              <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'سرعة العاصفة' : 'Storm Speed ×'}</span>
                <input
                  type="number"
                  step="0.1"
                  value={map.stormSpeedMult}
                  disabled={!canWrite}
                  onChange={(e) => patchMap({ stormSpeedMult: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
              <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'ضرر العاصفة' : 'Storm Damage ×'}</span>
                <input
                  type="number"
                  step="0.1"
                  value={map.stormDamageMult}
                  disabled={!canWrite}
                  onChange={(e) => patchMap({ stormDamageMult: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
              <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'زاوية الإنزال' : 'Drop Route °'}</span>
                <input
                  type="number"
                  value={map.dropRouteAngleDeg}
                  disabled={!canWrite}
                  onChange={(e) => patchMap({ dropRouteAngleDeg: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
            </div>

            <div className="rounded-xl border border-white/10 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المنطقة (POI)' : 'Zone / POI'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'مفعلة' : 'Enabled'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'كثافة الغنائم %' : 'Loot Density %'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'مخبأ سري' : 'Secret Bunker'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {map.zones.map((z, idx) => (
                    <tr key={z.id} className="hover:bg-white/5">
                      <td className="py-2 px-3 font-bold text-white">{z.name[lang]}</td>
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={z.enabled}
                          disabled={!canWrite}
                          onChange={(e) => {
                            const next = [...map.zones];
                            next[idx] = { ...z, enabled: e.target.checked };
                            patchMap({ zones: next });
                          }}
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="range"
                          min={20}
                          max={100}
                          value={z.lootDensity}
                          disabled={!canWrite}
                          onChange={(e) => {
                            const next = [...map.zones];
                            next[idx] = { ...z, lootDensity: Number(e.target.value) };
                            patchMap({ zones: next });
                          }}
                          className="w-28 accent-blue-400"
                        />
                        <span className="ms-2 font-num text-blue-300">{z.lootDensity}%</span>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={z.secretBunker}
                          disabled={!canWrite}
                          onChange={(e) => {
                            const next = [...map.zones];
                            next[idx] = { ...z, secretBunker: e.target.checked };
                            patchMap({ zones: next });
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 9. GAME MODES (ALL 11 MODES)
 * ============================================================================ */
export const GameModesSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [modes, setModes] = useState<AdminGameModeConfig[]>([]);
  const canWrite = hasClientPerm(staff, 'modes.write');

  useEffect(() => {
    adminApi
      .getModes()
      .then((r) => setModes(r.modes))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading modes', 'err'));
  }, []);

  const saveMode = async (m: AdminGameModeConfig) => {
    try {
      const r = await adminApi.updateMode(m.id, { ...m, reason: `Updated ${m.id} rules` });
      setModes((prev) => prev.map((x) => (x.id === m.id ? r.mode : x)));
      notify(lang === 'ar' ? `تم تحديث وضع ${m.name.ar}` : `Updated ${m.name.en}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'err');
    }
  };

  return (
    <AdminCard
      title={lang === 'ar' ? `أوضاع اللعب (${modes.length} أوضاع)` : `Game Modes Control (${modes.length} Modes)`}
      subtitle={lang === 'ar' ? 'Solo, Duo, Trio, Squad, Zero Build, Ranked, TDM, Training, Creative, LTM' : 'Enable/disable modes, team caps, build rules & matchmaking'}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 text-xs">
        {modes.map((m) => (
          <div key={m.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-purple-300" />
                <div>
                  <div className="font-bold text-white">{m.name[lang]}</div>
                  <div className="text-[10px] font-mono text-slate-400">{m.id}</div>
                </div>
              </div>
              <StatusBadge tone={m.enabled ? 'emerald' : 'rose'} label={m.enabled ? 'ENABLED' : 'DISABLED'} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'حجم الفريق' : 'Team Size'}</span>
                <input
                  type="number"
                  value={m.teamSize}
                  disabled={!canWrite}
                  onChange={(e) =>
                    setModes((prev) => prev.map((x) => (x.id === m.id ? { ...x, teamSize: Number(e.target.value) } : x)))
                  }
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{lang === 'ar' ? 'أقصى لاعبين' : 'Max Players'}</span>
                <input
                  type="number"
                  value={m.maxPlayers}
                  disabled={!canWrite}
                  onChange={(e) =>
                    setModes((prev) => prev.map((x) => (x.id === m.id ? { ...x, maxPlayers: Number(e.target.value) } : x)))
                  }
                  className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
              </label>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={m.enabled}
                  disabled={!canWrite}
                  onChange={(e) =>
                    setModes((prev) => prev.map((x) => (x.id === m.id ? { ...x, enabled: e.target.checked } : x)))
                  }
                />
                {lang === 'ar' ? 'مفعل' : 'Active'}
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={m.buildEnabled}
                  disabled={!canWrite}
                  onChange={(e) =>
                    setModes((prev) => prev.map((x) => (x.id === m.id ? { ...x, buildEnabled: e.target.checked } : x)))
                  }
                />
                {lang === 'ar' ? 'البناء' : 'Building'}
              </label>
              {canWrite && (
                <button
                  onClick={() => saveMode(m)}
                  className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold"
                >
                  {lang === 'ar' ? 'حفظ' : 'Save'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AdminCard>
  );
};

/* ============================================================================
 * 10. QUESTS MANAGEMENT SECTION
 * ============================================================================ */
export const QuestsSection: React.FC<SectionCommonProps> = ({ lang, staff, notify, askConfirm }) => {
  const [quests, setQuests] = useState<AdminQuestConfig[]>([]);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [cat, setCat] = useState<AdminQuestConfig['category']>('daily');
  const [xpReward, setXpReward] = useState(300);
  const [coinReward, setCoinReward] = useState(100);
  const canWrite = hasClientPerm(staff, 'quests.write');

  useEffect(() => {
    adminApi
      .getQuests()
      .then((r) => setQuests(r.quests))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading quests', 'err'));
  }, []);

  return (
    <div className="space-y-5">
      {canWrite && (
        <AdminCard title={lang === 'ar' ? 'إنشاء مهمة جديدة' : 'Create Quest / Challenge'}>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs">
            <input
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              placeholder="عنوان المهمة..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <input
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Quest Title (EN)..."
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            />
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value as AdminQuestConfig['category'])}
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="seasonal">Seasonal</option>
              <option value="training">Training</option>
              <option value="event">Event</option>
              <option value="squad">Squad</option>
            </select>
            <input
              type="number"
              value={xpReward}
              onChange={(e) => setXpReward(Number(e.target.value))}
              placeholder="XP"
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <input
              type="number"
              value={coinReward}
              onChange={(e) => setCoinReward(Number(e.target.value))}
              placeholder="YOS Coins"
              className="px-3 py-2 rounded-xl bg-[#07090f] border border-white/15 text-white font-num"
            />
            <button
              onClick={async () => {
                if (!titleAr.trim() && !titleEn.trim()) return;
                const r = await adminApi.createQuest({
                  category: cat,
                  title: { ar: titleAr || titleEn, en: titleEn || titleAr },
                  xpReward,
                  coinReward,
                });
                setQuests((prev) => [r.quest, ...prev]);
                setTitleAr('');
                setTitleEn('');
                notify(lang === 'ar' ? 'تمت إضافة المهمة' : 'Quest created');
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-black"
            >
              + {lang === 'ar' ? 'إضافة' : 'Add'}
            </button>
          </div>
        </AdminCard>
      )}

      <AdminCard title={`${lang === 'ar' ? 'قائمة المهام ونسب الإكمال' : 'Active Quests & Completion Telemetry'} (${quests.length})`}>
        <div className="space-y-3 text-xs">
          {quests.map((q) => {
            const pct = q.totalAssignedCount ? Math.round((q.completionsCount / q.totalAssignedCount) * 100) : 0;
            return (
              <div key={q.id} className="p-4 rounded-xl bg-[#07090f] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-[220px]">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-blue-300" />
                    <span className="font-bold text-white">{q.title[lang]}</span>
                    <StatusBadge tone="purple" label={q.category.toUpperCase()} />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    +{q.xpReward} XP · +{q.coinReward} YOS · {q.scheduleStart} → {q.scheduleEnd}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-40">
                    <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                      <span>{lang === 'ar' ? 'نسبة الإكمال' : 'Completion'}</span>
                      <span className="font-num">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-purple-500 to-blue-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  {canWrite && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={async () => {
                          const r = await adminApi.updateQuest(q.id, { enabled: !q.enabled, reason: 'Toggle quest' });
                          setQuests((prev) => prev.map((x) => (x.id === q.id ? r.quest : x)));
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          q.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/30 text-slate-300'
                        }`}
                      >
                        {q.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() =>
                          askConfirm({
                            title: lang === 'ar' ? 'حذف المهمة' : 'Delete Quest',
                            description: q.title[lang],
                            requireReason: true,
                            danger: true,
                            onConfirm: async (reason) => {
                              await adminApi.deleteQuest(q.id, reason);
                              setQuests((prev) => prev.filter((x) => x.id !== q.id));
                              notify(lang === 'ar' ? 'تم حذف المهمة' : 'Quest deleted');
                            },
                          })
                        }
                        className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </AdminCard>
    </div>
  );
};

/* ============================================================================
 * 11. RANKED & COMPETITIVE CONTROL
 * ============================================================================ */
export const RankedSection: React.FC<SectionCommonProps> = ({ lang, staff, notify }) => {
  const [ranked, setRanked] = useState<RankedAdminConfig | null>(null);
  const [board, setBoard] = useState<
    Array<{ id: string; displayName: string; rankPoints: number; rankTier: string; wins: number; winRate: number }>
  >([]);
  const [reason, setReason] = useState('');
  const canWrite = hasClientPerm(staff, 'ranked.write');

  useEffect(() => {
    adminApi
      .getRanked()
      .then((r) => {
        setRanked(r.ranked);
        setBoard(r.leaderboard);
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed loading ranked', 'err'));
  }, []);

  if (!ranked) return null;

  return (
    <div className="space-y-5">
      <AdminCard
        title={lang === 'ar' ? 'إدارة نظام التصنيف والرتب (Ranked)' : 'Ranked Tiers, RP Math & Anti-Abuse'}
        subtitle={ranked.seasonName[lang]}
        right={
          canWrite && (
            <div className="flex items-center gap-2">
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={lang === 'ar' ? 'سبب التعديل...' : 'Audit reason...'}
                className="px-3 py-1.5 rounded-xl bg-[#07090f] border border-white/15 text-xs text-white"
              />
              <button
                onClick={async () => {
                  if (reason.trim().length < 3) {
                    notify(lang === 'ar' ? 'السبب مطلوب' : 'Reason required', 'err');
                    return;
                  }
                  const r = await adminApi.updateRanked(ranked, reason);
                  setRanked(r.ranked);
                  setReason('');
                  notify(lang === 'ar' ? 'تم حفظ قواعد التصنيف' : 'Ranked rules updated');
                }}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-xs font-black text-white"
              >
                {lang === 'ar' ? 'حفظ القواعد' : 'Save Ranked Rules'}
              </button>
            </div>
          )
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs mb-5">
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'نقاط الفوز (Win RP)' : 'Win RP Bonus'}</span>
            <input
              type="number"
              value={ranked.winPointsBonus}
              disabled={!canWrite}
              onChange={(e) => setRanked({ ...ranked, winPointsBonus: Number(e.target.value) })}
              className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
            />
          </label>
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'نقاط كل إقصاء' : 'Elimination RP'}</span>
            <input
              type="number"
              value={ranked.elimPoints}
              disabled={!canWrite}
              onChange={(e) => setRanked({ ...ranked, elimPoints: Number(e.target.value) })}
              className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
            />
          </label>
          <label className="p-3 rounded-xl bg-[#07090f] border border-white/10 space-y-1">
            <span className="text-slate-400">{lang === 'ar' ? 'خسارة الترتيب المبكر' : 'Early Exit RP'}</span>
            <input
              type="number"
              value={ranked.placementLossPoints}
              disabled={!canWrite}
              onChange={(e) => setRanked({ ...ranked, placementLossPoints: Number(e.target.value) })}
              className="w-full px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
            />
          </label>
          <div className="p-3 rounded-xl bg-[#07090f] border border-white/10 flex items-center justify-between">
            <span className="font-bold text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              {lang === 'ar' ? 'منع تلاعب Win-Trade' : 'Anti Win-Trade'}
            </span>
            <input
              type="checkbox"
              checked={ranked.antiWinTradeCheck}
              disabled={!canWrite}
              onChange={(e) => setRanked({ ...ranked, antiWinTradeCheck: e.target.checked })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="space-y-2">
            <div className="font-bold text-purple-200">{lang === 'ar' ? 'عتبات الترقية ومعامل الصعوبة' : 'Promotion Thresholds & Difficulty'}</div>
            {ranked.tiers.map((tier, idx) => (
              <div key={tier.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#07090f] border border-white/10">
                <span className="w-24 font-bold" style={{ color: tier.color }}>
                  {tier.name[lang]}
                </span>
                <input
                  type="number"
                  value={tier.minPoints}
                  disabled={!canWrite}
                  onChange={(e) => {
                    const next = [...ranked.tiers];
                    next[idx] = { ...tier, minPoints: Number(e.target.value) };
                    setRanked({ ...ranked, tiers: next });
                  }}
                  className="w-24 px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-white font-num"
                />
                <span className="text-slate-400">RP</span>
                <input
                  type="number"
                  step="0.05"
                  value={tier.difficultyMult}
                  disabled={!canWrite}
                  onChange={(e) => {
                    const next = [...ranked.tiers];
                    next[idx] = { ...tier, difficultyMult: Number(e.target.value) };
                    setRanked({ ...ranked, tiers: next });
                  }}
                  className="w-20 ms-auto px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-blue-300 font-num"
                />
                <span className="text-slate-400">× Diff</span>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {lang === 'ar' ? 'مراقبة المتصدرين ونزاهة النتائج' : 'Leaderboard Integrity Monitor'}
            </div>
            <div className="rounded-xl border border-white/10 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="py-2 px-3 text-start">#</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'اللاعب' : 'Player'}</th>
                    <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الرتبة' : 'Tier'}</th>
                    <th className="py-2 px-3 text-end">RP</th>
                    <th className="py-2 px-3 text-end">Win%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {board.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-white/5">
                      <td className="py-2 px-3 font-num">{idx + 1}</td>
                      <td className="py-2 px-3 font-bold text-white">{row.displayName}</td>
                      <td className="py-2 px-3 uppercase text-blue-300 font-bold">{row.rankTier}</td>
                      <td className="py-2 px-3 text-end font-num text-amber-300">{row.rankPoints}</td>
                      <td className="py-2 px-3 text-end font-num">{row.winRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </AdminCard>
    </div>
  );
};
