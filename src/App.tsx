import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Shield, Crosshair, Wrench, Plane } from 'lucide-react';
import { GameHUD } from './components/GameHUD';
import { SafeHouseModal } from './components/SafeHouseModal';
import { WeaponCustomizerModal } from './components/WeaponCustomizerModal';
import { audioEngine } from './game/audio';
import { DoomOpenWorldEngine } from './game/engine';
import {
  WEAPON_CATALOG,
  type HudSnapshot,
  type KillFeedItem,
  type WeaponCustomization,
  type WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  armor: 50,
  maxArmor: 50,
  armorLevel: 1,
  cash: 0,
  medKits: 1,
  maxMedKits: 5,
  kills: 0,
  isRegenerating: false,
  inSafeHouse: true,
  nearbyPrompt: null,
  controlMode: 'foot',
  vehicleHp: 450,
  vehicleMaxHp: 450,
  speedKmh: 0,
  altitudeM: 0,
  cockpitView: false,
  isAiming: false,
  isReloading: false,
  reloadProgress: 0,
  activeWeaponId: 'pistol',
  activeWeaponName: WEAPON_CATALOG.pistol.name,
  magAmmo: 15,
  magMax: 15,
  reserveAmmo: 150,
  equippedSlots: [{ id: 'pistol', name: WEAPON_CATALOG.pistol.name, mag: 15, reserve: 150 }],
  activeSlot: 0,
  zoneName: 'UAC Safe House Bastion',
  playerX: 0,
  playerZ: 12,
  playerYaw: Math.PI,
  radarBlips: [],
  hitMarkerTime: 0,
  damageFlashTime: 0,
  healFlashTime: 0,
  pointerLocked: false,
  isDead: false,
  apacheRocketCooldown: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DoomOpenWorldEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [activeModal, setActiveModal] = useState<'none' | 'safehouse' | 'customizer'>('none');
  const [customizerTarget, setCustomizerTarget] = useState<WeaponId>('pistol');
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [, setVersionTick] = useState(0);

  const toastTimerRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  };

  useEffect(() => {
    if (!canvasMountRef.current) return;

    const engine = new DoomOpenWorldEngine(canvasMountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onKillFeed: (item) => {
        setKillFeed((prev) => [item, ...prev].slice(0, 4));
      },
      onOpenSafeHouse: () => {
        engine.setMenuOpen(true);
        setActiveModal('safehouse');
      },
      onOpenCustomizer: () => {
        engine.setMenuOpen(true);
        const snap = engine.getStateSnapshot();
        setCustomizerTarget(snap.equippedWeapons[snap.activeSlot] ?? 'pistol');
        setActiveModal('customizer');
      },
      onPauseMenu: () => {
        engine.setPaused(true);
        setPaused(true);
      },
      onToast: (msg) => showToast(msg),
    });

    engineRef.current = engine;

    return () => {
      window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleDeploy = () => {
    setStarted(true);
    setPaused(false);
    setActiveModal('none');
    if (engineRef.current) {
      engineRef.current.setPaused(false);
      engineRef.current.setMenuOpen(false);
      engineRef.current.requestPointerLock();
    }
  };

  const handleCloseModal = () => {
    setActiveModal('none');
    if (engineRef.current) {
      engineRef.current.setMenuOpen(false);
      engineRef.current.requestPointerLock();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
  };

  const engineState = engineRef.current?.getStateSnapshot();

  return (
    <div className="relative w-full h-full overflow-hidden bg-zinc-950">
      {/* Dedicated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* In-Game HUD */}
      {started && !paused && activeModal === 'none' && (
        <GameHUD
          hud={hud}
          killFeed={killFeed}
          toastMessage={toast}
          muted={muted}
          showControls={showControls}
          onToggleMute={handleToggleMute}
          onToggleControls={() => setShowControls((v) => !v)}
          onOpenCustomizer={() => {
            if (!engineRef.current) return;
            engineRef.current.setMenuOpen(true);
            const snap = engineRef.current.getStateSnapshot();
            setCustomizerTarget(snap.equippedWeapons[snap.activeSlot] ?? 'pistol');
            setActiveModal('customizer');
          }}
          onOpenSafeHouse={() => {
            if (!engineRef.current) return;
            engineRef.current.setMenuOpen(true);
            setActiveModal('safehouse');
          }}
        />
      )}

      {/* Safe House Armory & Shop Modal */}
      {activeModal === 'safehouse' && engineState && engineRef.current && (
        <SafeHouseModal
          cash={engineState.cash}
          hp={Math.round(engineState.hp)}
          maxHp={engineState.maxHp}
          armor={Math.round(engineState.armor)}
          armorLevel={engineState.armorLevel}
          medKits={engineState.medKits}
          ownedWeapons={engineState.ownedWeapons}
          equippedWeapons={engineState.equippedWeapons}
          activeSlot={engineState.activeSlot}
          onBuyOrEquipWeapon={(id, targetSlot) => {
            const res = engineRef.current!.buyOrEquipWeapon(id, targetSlot);
            setVersionTick((t) => t + 1);
            return res;
          }}
          onUpgradeArmor={() => {
            const res = engineRef.current!.upgradeArmor();
            setVersionTick((t) => t + 1);
            return res;
          }}
          onRepairArmor={() => {
            const res = engineRef.current!.repairArmor();
            setVersionTick((t) => t + 1);
            return res;
          }}
          onBuyMedKit={() => {
            const res = engineRef.current!.buyMedKit();
            setVersionTick((t) => t + 1);
            return res;
          }}
          onBuyAmmoResupply={() => {
            const res = engineRef.current!.buyAmmoResupply();
            setVersionTick((t) => t + 1);
            return res;
          }}
          onOpenCustomizer={(weaponId) => {
            setCustomizerTarget(weaponId ?? engineState.equippedWeapons[0] ?? 'pistol');
            setActiveModal('customizer');
          }}
          onClose={handleCloseModal}
        />
      )}

      {/* Weapon Customization Workbench Modal */}
      {activeModal === 'customizer' && engineState && engineRef.current && (
        <WeaponCustomizerModal
          cash={engineState.cash}
          ownedWeapons={engineState.ownedWeapons}
          initialWeaponId={customizerTarget}
          customizations={engineState.customizations}
          unlockedAttachments={engineState.unlockedAttachments}
          onApplyCustomization={(wId: WeaponId, slotKey: keyof WeaponCustomization, optId: string, price: number) => {
            const res = engineRef.current!.applyCustomization(wId, slotKey, optId, price);
            setVersionTick((t) => t + 1);
            return res;
          }}
          onClose={handleCloseModal}
        />
      )}

      {/* Start / Pause Overlay */}
      {(!started || paused) && activeModal === 'none' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-6">
          <div className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-xl p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-amber-400 tracking-wide">
                  Phobos Open-World Sector
                </div>
                <h1 className="font-display text-4xl font-bold text-zinc-100 mt-1">
                  DOOM: Hellscape
                </h1>
              </div>
              {started && (
                <div className="text-right font-mono-num">
                  <div className="text-xs text-zinc-400">Cash</div>
                  <div className="text-lg font-bold text-amber-400">${hud.cash.toLocaleString()}</div>
                </div>
              )}
            </div>

            <p className="text-sm text-zinc-300 mt-3 leading-relaxed">
              Hunt tiered demon packs across the volcanic wasteland, earn cash bounties, customize
              your 3-weapon loadout at any time, upgrade Praetor armor and stock Med Kits in your
              Safe House, drive the UAC Recon 4x4, and pilot the AH-64 Apache Attack Helicopter.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg">
                <Crosshair className="w-4 h-4 text-red-400 mb-1.5" />
                <div className="text-xs font-semibold text-zinc-100">6 Demon Tiers</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">$150 to $1,500 bounties</div>
              </div>
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg">
                <Wrench className="w-4 h-4 text-amber-400 mb-1.5" />
                <div className="text-xs font-semibold text-zinc-100">Full Weapon Mods</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Optics, barrels, mags, camo</div>
              </div>
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg">
                <Plane className="w-4 h-4 text-sky-400 mb-1.5" />
                <div className="text-xs font-semibold text-zinc-100">AH-64 &amp; 4x4</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">30mm gun, Hydra rockets</div>
              </div>
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg">
                <Shield className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="text-xs font-semibold text-zinc-100">Safe House</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Armory, 5 armor tiers, meds</div>
              </div>
            </div>

            <div className="mt-6 p-3.5 bg-zinc-900/70 border border-zinc-800 rounded-lg grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-zinc-300">
              <div className="flex justify-between"><span>Move / Drive</span><span className="font-mono-num text-amber-400">W A S D</span></div>
              <div className="flex justify-between"><span>Fire / ADS Zoom</span><span className="font-mono-num text-amber-400">LMB / RMB</span></div>
              <div className="flex justify-between"><span>Enter / Exit Vehicle</span><span className="font-mono-num text-amber-400">E</span></div>
              <div className="flex justify-between"><span>Apache Ascend / Descend</span><span className="font-mono-num text-amber-400">Space / Ctrl, C</span></div>
              <div className="flex justify-between"><span>Safe House / Customize</span><span className="font-mono-num text-amber-400">B / C</span></div>
              <div className="flex justify-between"><span>Med Kit / Reload / Slots</span><span className="font-mono-num text-amber-400">H / R / 1-3</span></div>
            </div>

            <div className="flex items-center justify-between gap-4 mt-6">
              <button
                onClick={handleDeploy}
                className="flex-1 py-3 px-6 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold text-base rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {started ? 'Resume Combat' : 'Deploy to Safe House'}
              </button>

              {started && (
                <button
                  onClick={() => {
                    engineRef.current?.resetProgress();
                    setVersionTick((t) => t + 1);
                    showToast('Progress reset to starter pistol & Lv.1 armor');
                  }}
                  className="py-3 px-4 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Save
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
