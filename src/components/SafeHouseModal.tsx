import React, { useState } from 'react';
import { Shield, Heart, Crosshair, Wrench, X, PackageCheck } from 'lucide-react';
import {
  AMMO_RESUPPLY_PRICE,
  ARMOR_REPAIR_PRICE,
  ARMOR_TIERS,
  DEMON_CATALOG,
  MAX_MEDKITS,
  MEDKIT_HEAL_AMOUNT,
  MEDKIT_PRICE,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  type DemonType,
  type WeaponId,
} from '../game/types';

interface SafeHouseModalProps {
  cash: number;
  hp: number;
  maxHp: number;
  armor: number;
  armorLevel: number;
  medKits: number;
  ownedWeapons: WeaponId[];
  equippedWeapons: WeaponId[];
  activeSlot: number;
  onBuyOrEquipWeapon: (id: WeaponId, targetSlot?: number) => { ok: boolean; message: string };
  onUpgradeArmor: () => { ok: boolean; message: string };
  onRepairArmor: () => { ok: boolean; message: string };
  onBuyMedKit: () => { ok: boolean; message: string };
  onBuyAmmoResupply: () => { ok: boolean; message: string };
  onOpenCustomizer: (weaponId?: WeaponId) => void;
  onClose: () => void;
}

export const SafeHouseModal: React.FC<SafeHouseModalProps> = ({
  cash,
  hp,
  maxHp,
  armor,
  armorLevel,
  medKits,
  ownedWeapons,
  equippedWeapons,
  activeSlot,
  onBuyOrEquipWeapon,
  onUpgradeArmor,
  onRepairArmor,
  onBuyMedKit,
  onBuyAmmoResupply,
  onOpenCustomizer,
  onClose,
}) => {
  const [tab, setTab] = useState<'weapons' | 'armor' | 'bounties'>('weapons');
  const [selectedSlot, setSelectedSlot] = useState<number>(activeSlot);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const currentTier = ARMOR_TIERS[armorLevel - 1];
  const nextTier = armorLevel < ARMOR_TIERS.length ? ARMOR_TIERS[armorLevel] : null;

  const notify = (res: { ok: boolean; message: string }) => {
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 md:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-zinc-900 border-b border-zinc-800">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-zinc-100">
              Safe House Armory &amp; Supply Depot
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Carry up to 3 weapons at once · Upgrade armor &amp; stock bio-stim med kits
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
              Resume
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-4 px-6 py-3 bg-zinc-900/60 border-b border-zinc-800 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
            <button
              onClick={() => setTab('weapons')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'weapons'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Weapons (3-Slot Loadout)
            </button>
            <button
              onClick={() => setTab('armor')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'armor'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Armor, Med Kits &amp; Resupply
            </button>
            <button
              onClick={() => setTab('bounties')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'bounties'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Demon Bounties
            </button>
          </div>

          {feedback && (
            <div
              className={`text-xs font-medium px-3 py-1.5 rounded border ${
                feedback.ok
                  ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                  : 'bg-red-950/60 border-red-700/60 text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 'weapons' && (
            <>
              {/* Active 3-Weapon Loadout Strip */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-zinc-200">
                      Active 3-Weapon Loadout
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Select a slot below, then click Equip on any owned weapon to assign it
                    </p>
                  </div>
                  <button
                    onClick={() => onOpenCustomizer(equippedWeapons[selectedSlot] ?? equippedWeapons[0])}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-amber-400 border border-zinc-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Customize Weapon
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[0, 1, 2].map((slotIdx) => {
                    const wId = equippedWeapons[slotIdx];
                    const def = wId ? WEAPON_CATALOG[wId] : null;
                    const isSelected = selectedSlot === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        onClick={() => setSelectedSlot(slotIdx)}
                        className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-800 border-amber-500'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
                          <span>Slot {slotIdx + 1} · Key {slotIdx + 1}</span>
                          {isSelected && <span className="text-amber-400 font-semibold">Target</span>}
                        </div>
                        <div className="font-display font-semibold text-sm text-zinc-100 truncate">
                          {def ? def.name : 'Empty Slot'}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {def ? def.category : 'Purchase a weapon below'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weapon Catalog Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {WEAPON_ORDER.map((id) => {
                  const def = WEAPON_CATALOG[id];
                  const owned = ownedWeapons.includes(id);
                  const equippedIdx = equippedWeapons.indexOf(id);
                  const canAfford = cash >= def.price;

                  return (
                    <div
                      key={id}
                      className="flex flex-col justify-between p-4 bg-zinc-900 border border-zinc-800 rounded-lg"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs text-zinc-400">
                              {def.category} · {def.automatic ? 'Full-Auto' : 'Semi / Burst'}
                            </div>
                            <h4 className="font-display text-base font-bold text-zinc-100 mt-0.5">
                              {def.name}
                            </h4>
                          </div>
                          <div className="text-right shrink-0">
                            {owned ? (
                              <span className="text-xs font-semibold text-emerald-400">
                                {equippedIdx !== -1 ? `Equipped · Slot ${equippedIdx + 1}` : 'Owned'}
                              </span>
                            ) : (
                              <span className="font-mono-num text-sm font-bold text-amber-400">
                                ${def.price.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                          {def.description}
                        </p>

                        <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-zinc-800 text-xs">
                          <div>
                            <div className="text-zinc-500">Damage</div>
                            <div className="font-mono-num font-semibold text-zinc-200">
                              {def.damage}
                              {def.pellets > 1 ? ` ×${def.pellets}` : ''}
                            </div>
                          </div>
                          <div>
                            <div className="text-zinc-500">Rate</div>
                            <div className="font-mono-num font-semibold text-zinc-200">
                              {def.fireRate}/s
                            </div>
                          </div>
                          <div>
                            <div className="text-zinc-500">Mag</div>
                            <div className="font-mono-num font-semibold text-zinc-200">
                              {def.magSize}
                            </div>
                          </div>
                          <div>
                            <div className="text-zinc-500">Range</div>
                            <div className="font-mono-num font-semibold text-zinc-200">
                              {def.range}m
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mt-4">
                        {!owned ? (
                          <button
                            onClick={() => notify(onBuyOrEquipWeapon(id, selectedSlot))}
                            disabled={!canAfford}
                            className={`flex-1 py-2 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            Buy Weapon (${def.price.toLocaleString()})
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => notify(onBuyOrEquipWeapon(id, selectedSlot))}
                              disabled={equippedIdx === selectedSlot}
                              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                                equippedIdx === selectedSlot
                                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/60'
                                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700'
                              }`}
                            >
                              {equippedIdx === selectedSlot
                                ? `Active in Slot ${selectedSlot + 1}`
                                : `Equip to Slot ${selectedSlot + 1}`}
                            </button>
                            <button
                              onClick={() => onOpenCustomizer(id)}
                              className="py-2 px-3 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-amber-400 border border-zinc-700 rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              Customize
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'armor' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Upgradeable Armor Section */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-sky-400" />
                      Combat Armor Plating
                    </h3>
                    <span className="font-mono-num text-xs text-sky-400">
                      Tier {armorLevel} / {ARMOR_TIERS.length}
                    </span>
                  </div>
                  <div className="mt-3 p-3.5 bg-zinc-950 border border-zinc-800 rounded-lg">
                    <div className="text-sm font-semibold text-zinc-100">{currentTier.name}</div>
                    <div className="text-xs text-zinc-400 mt-1">{currentTier.description}</div>
                    <div className="flex items-center justify-between mt-3 text-xs">
                      <span className="text-zinc-400">Integrity</span>
                      <span className="font-mono-num font-semibold text-sky-400">
                        {armor} / {currentTier.maxArmor}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full bg-sky-500 transition-all"
                        style={{ width: `${Math.min(100, (armor / currentTier.maxArmor) * 100)}%` }}
                      />
                    </div>
                  </div>

                  {nextTier && (
                    <div className="mt-4 p-3.5 bg-zinc-950/70 border border-zinc-800 rounded-lg">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-400 font-semibold">Next Upgrade: {nextTier.name}</span>
                        <span className="font-mono-num font-bold text-amber-400">
                          ${nextTier.upgradeCost.toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">
                        Max Armor {currentTier.maxArmor} → {nextTier.maxArmor} · Damage Absorption{' '}
                        {Math.round(nextTier.absorption * 100)}%
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => notify(onRepairArmor())}
                    disabled={armor >= currentTier.maxArmor || cash < ARMOR_REPAIR_PRICE}
                    className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      armor < currentTier.maxArmor && cash >= ARMOR_REPAIR_PRICE
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    Repair Armor (${ARMOR_REPAIR_PRICE})
                  </button>
                  {nextTier && (
                    <button
                      onClick={() => notify(onUpgradeArmor())}
                      disabled={cash < nextTier.upgradeCost}
                      className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        cash >= nextTier.upgradeCost
                          ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      Upgrade Tier (${nextTier.upgradeCost.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>

              {/* Med Kits & Ammo Resupply */}
              <div className="space-y-4">
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                      <Heart className="w-4 h-4 text-emerald-400" />
                      Bio-Stim Health Kits
                    </h3>
                    <span className="font-mono-num text-xs text-emerald-400">
                      Carried: {medKits} / {MAX_MEDKITS}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                    Your suit automatically regenerates health after 4 seconds out of combat. Carry
                    Bio-Stim Med Kits to instantly restore +{MEDKIT_HEAL_AMOUNT} HP anytime with [H]
                    during heavy firefights.
                  </p>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-zinc-800 text-xs text-zinc-300">
                    <span>Current Health: {hp} / {maxHp} HP</span>
                    <span className="font-mono-num font-bold text-amber-400">${MEDKIT_PRICE} each</span>
                  </div>
                  <button
                    onClick={() => notify(onBuyMedKit())}
                    disabled={medKits >= MAX_MEDKITS || cash < MEDKIT_PRICE}
                    className={`w-full mt-3 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      medKits < MAX_MEDKITS && cash >= MEDKIT_PRICE
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {medKits >= MAX_MEDKITS ? 'Med Kit Pouch Full' : `Buy Med Kit ($${MEDKIT_PRICE})`}
                  </button>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                      <PackageCheck className="w-4 h-4 text-amber-400" />
                      Full Ammo &amp; Vehicle Maintenance
                    </h3>
                    <span className="font-mono-num text-xs font-bold text-amber-400">
                      ${AMMO_RESUPPLY_PRICE}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">
                    Refills magazines and reserve ammunition for all owned weapons, and restores hull
                    integrity on your AH-64 Apache &amp; UAC Recon 4x4.
                  </p>
                  <button
                    onClick={() => notify(onBuyAmmoResupply())}
                    disabled={cash < AMMO_RESUPPLY_PRICE}
                    className={`w-full mt-4 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      cash >= AMMO_RESUPPLY_PRICE
                        ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    Resupply Ammo &amp; Repair Vehicles (${AMMO_RESUPPLY_PRICE})
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'bounties' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.keys(DEMON_CATALOG) as DemonType[]).map((dt) => {
                const def = DEMON_CATALOG[dt];
                return (
                  <div
                    key={dt}
                    className="p-4 bg-zinc-900 border border-zinc-800 rounded-lg flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h4 className="font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                          <Crosshair className="w-4 h-4 text-red-400" />
                          {def.name}
                        </h4>
                        <span className="font-mono-num text-sm font-bold text-emerald-400">
                          +${def.reward.toLocaleString()}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-zinc-400 pt-3 border-t border-zinc-800">
                        <div>
                          <div>Health</div>
                          <div className="font-mono-num font-semibold text-zinc-200">{def.maxHp}</div>
                        </div>
                        <div>
                          <div>Damage</div>
                          <div className="font-mono-num font-semibold text-zinc-200">{def.damage}</div>
                        </div>
                        <div>
                          <div>Combat</div>
                          <div className="font-semibold text-zinc-200">
                            {def.flying ? 'Aerial' : def.ranged ? 'Ranged' : 'Charger'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
