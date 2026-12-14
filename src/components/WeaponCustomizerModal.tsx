import React, { useState } from 'react';
import { Wrench, X, Check } from 'lucide-react';
import {
  BARREL_OPTIONS,
  computeWeaponStats,
  FINISH_OPTIONS,
  MAGAZINE_OPTIONS,
  OPTIC_OPTIONS,
  UNDERBARREL_OPTIONS,
  WEAPON_CATALOG,
  type WeaponCustomization,
  type WeaponId,
} from '../game/types';

interface WeaponCustomizerModalProps {
  cash: number;
  ownedWeapons: WeaponId[];
  initialWeaponId: WeaponId;
  customizations: Record<WeaponId, WeaponCustomization>;
  unlockedAttachments: Record<WeaponId, string[]>;
  onApplyCustomization: (
    weaponId: WeaponId,
    slotKey: keyof WeaponCustomization,
    optionId: string,
    price: number,
  ) => { ok: boolean; message: string };
  onClose: () => void;
}

export const WeaponCustomizerModal: React.FC<WeaponCustomizerModalProps> = ({
  cash,
  ownedWeapons,
  initialWeaponId,
  customizations,
  unlockedAttachments,
  onApplyCustomization,
  onClose,
}) => {
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(
    ownedWeapons.includes(initialWeaponId) ? initialWeaponId : ownedWeapons[0],
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const def = WEAPON_CATALOG[selectedWeapon];
  const custom = customizations[selectedWeapon];
  const unlocked = unlockedAttachments[selectedWeapon] ?? [];
  const stats = computeWeaponStats(selectedWeapon, custom);

  const handleSelect = (
    slotKey: keyof WeaponCustomization,
    optionId: string,
    price: number,
  ) => {
    const res = onApplyCustomization(selectedWeapon, slotKey, optionId, price);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const renderAttachmentGroup = <T extends string>(
    title: string,
    slotKey: keyof WeaponCustomization,
    options: { id: T; name: string; price: number; summary: string }[],
    currentId: T,
  ) => (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
      <h4 className="font-display text-sm font-semibold text-zinc-200 mb-3">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {options.map((opt) => {
          const isEquipped = currentId === opt.id;
          const isUnlocked = opt.price === 0 || unlocked.includes(`${slotKey}:${opt.id}`);
          const canAfford = cash >= opt.price;

          return (
            <button
              key={opt.id}
              onClick={() => handleSelect(slotKey, opt.id, isUnlocked ? 0 : opt.price)}
              disabled={!isUnlocked && !canAfford}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                isEquipped
                  ? 'bg-zinc-800 border-amber-500'
                  : !isUnlocked && !canAfford
                    ? 'bg-zinc-950 border-zinc-800/60 opacity-50 cursor-not-allowed'
                    : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-100">{opt.name}</span>
                {isEquipped ? (
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : isUnlocked ? (
                  <span className="text-xs text-emerald-400">Owned</span>
                ) : (
                  <span className="font-mono-num text-xs font-bold text-amber-400">
                    ${opt.price}
                  </span>
                )}
              </div>
              <div className="text-xs text-zinc-400 mt-1">{opt.summary}</div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const statRows = [
    {
      label: 'Damage / Shot',
      base: def.damage * def.pellets,
      cur: stats.damage * stats.pellets,
      max: Math.max(def.damage * def.pellets * 1.6, 120),
      unit: '',
    },
    {
      label: 'Fire Rate',
      base: def.fireRate,
      cur: stats.fireRate,
      max: 24,
      unit: '/s',
    },
    {
      label: 'Precision',
      base: Math.round((1 - Math.min(0.15, def.spread) / 0.15) * 100),
      cur: Math.round((1 - Math.min(0.15, stats.spread) / 0.15) * 100),
      max: 100,
      unit: '%',
    },
    {
      label: 'Magazine',
      base: def.magSize,
      cur: stats.magSize,
      max: Math.max(def.magSize * 1.8, 40),
      unit: '',
    },
    {
      label: 'Effective Range',
      base: def.range,
      cur: stats.range,
      max: 360,
      unit: 'm',
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-zinc-900 border-b border-zinc-800">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-zinc-100 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-amber-400" />
              Weapon Customization Workbench
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Changes update ballistics and your live 3D weapon model immediately
            </p>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <div className="text-right">
              <div className="text-xs text-zinc-400">Available Cash</div>
              <div className="font-mono-num text-lg font-bold text-amber-400">
                ${cash.toLocaleString()}
              </div>
            </div>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Done
            </button>
          </div>
        </div>

        {/* Owned Weapons Selector */}
        <div className="flex items-center justify-between gap-4 px-6 py-3 bg-zinc-900/60 border-b border-zinc-800 overflow-x-auto">
          <div className="flex items-center gap-2">
            {ownedWeapons.map((wId) => (
              <button
                key={wId}
                onClick={() => {
                  setSelectedWeapon(wId);
                  setFeedback(null);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedWeapon === wId
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {WEAPON_CATALOG[wId].name}
              </button>
            ))}
          </div>
          {feedback && (
            <span
              className={`text-xs font-medium shrink-0 ${
                feedback.ok ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Live Ballistic Telemetry & Finish Swatches */}
          <div className="space-y-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="text-xs text-zinc-400">{def.category}</div>
              <h3 className="font-display text-lg font-bold text-zinc-100 mt-0.5">{def.name}</h3>
              <p className="text-xs text-zinc-400 mt-1.5">{def.description}</p>

              <div className="mt-4 space-y-3 pt-4 border-t border-zinc-800">
                {statRows.map((row) => {
                  const pct = Math.min(100, Math.round((row.cur / row.max) * 100));
                  const improved = row.cur > row.base;
                  return (
                    <div key={row.label}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-zinc-400">{row.label}</span>
                        <span className="font-mono-num font-semibold text-zinc-100">
                          {row.cur}
                          {row.unit}
                          {improved && (
                            <span className="text-emerald-400 ml-1">
                              (+{Number((row.cur - row.base).toFixed(1))})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            improved ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-800">
                  <span className="text-zinc-400">Reload Time</span>
                  <span className="font-mono-num font-semibold text-zinc-200">
                    {stats.reloadTime}s
                  </span>
                </div>
              </div>
            </div>

            {/* Weapon Finish / Camo */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <h4 className="font-display text-sm font-semibold text-zinc-200 mb-3">
                Surface Finish &amp; Coating
              </h4>
              <div className="space-y-2">
                {FINISH_OPTIONS.map((fin) => {
                  const isEquipped = custom.finish === fin.id;
                  const isUnlocked = fin.price === 0 || unlocked.includes(`finish:${fin.id}`);
                  const canAfford = cash >= fin.price;
                  const swatchColor = `#${fin.primaryHex.toString(16).padStart(6, '0')}`;
                  const accentColor = `#${fin.accentHex.toString(16).padStart(6, '0')}`;

                  return (
                    <button
                      key={fin.id}
                      onClick={() => handleSelect('finish', fin.id, isUnlocked ? 0 : fin.price)}
                      disabled={!isUnlocked && !canAfford}
                      className={`w-full flex items-center justify-between p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isEquipped
                          ? 'bg-zinc-800 border-amber-500'
                          : !isUnlocked && !canAfford
                            ? 'bg-zinc-950 border-zinc-800/60 opacity-50 cursor-not-allowed'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded border border-zinc-600 flex items-center justify-center shrink-0"
                          style={{ backgroundColor: swatchColor }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: accentColor }}
                          />
                        </span>
                        <span className="text-xs font-medium text-zinc-100">{fin.name}</span>
                      </div>
                      {isEquipped ? (
                        <Check className="w-3.5 h-3.5 text-amber-400" />
                      ) : isUnlocked ? (
                        <span className="text-xs text-emerald-400">Owned</span>
                      ) : (
                        <span className="font-mono-num text-xs font-bold text-amber-400">
                          ${fin.price}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 2 Columns: Attachment Slots */}
          <div className="lg:col-span-2 space-y-4">
            {renderAttachmentGroup('Optic & Sight System', 'optic', OPTIC_OPTIONS, custom.optic)}
            {renderAttachmentGroup('Barrel & Muzzle', 'barrel', BARREL_OPTIONS, custom.barrel)}
            {renderAttachmentGroup('Magazine & Munitions', 'magazine', MAGAZINE_OPTIONS, custom.magazine)}
            {renderAttachmentGroup('Underbarrel Rail', 'underbarrel', UNDERBARREL_OPTIONS, custom.underbarrel)}
          </div>
        </div>
      </div>
    </div>
  );
};
