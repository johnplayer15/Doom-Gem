import React from 'react';
import { Shield, Heart, Volume2, VolumeX, HelpCircle, Wrench, ShoppingBag } from 'lucide-react';
import type { HudSnapshot, KillFeedItem } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  killFeed: KillFeedItem[];
  toastMessage: string | null;
  muted: boolean;
  showControls: boolean;
  onToggleMute: () => void;
  onToggleControls: () => void;
  onOpenCustomizer: () => void;
  onOpenSafeHouse: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  killFeed,
  toastMessage,
  muted,
  showControls,
  onToggleMute,
  onToggleControls,
  onOpenCustomizer,
  onOpenSafeHouse,
}) => {
  const radarSize = 132;
  const radarRadius = radarSize / 2;
  const radarRange = 220; // meters shown on radar

  const cosY = Math.cos(hud.playerYaw);
  const sinY = Math.sin(hud.playerYaw);

  const projectBlip = (bx: number, bz: number) => {
    const dx = bx - hud.playerX;
    const dz = bz - hud.playerZ;
    // Rotate into player heading frame where -Z is up on radar
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    const dist = Math.hypot(rx, rz);
    const clampedDist = Math.min(dist, radarRange - 12);
    const scale = dist > 0 ? (clampedDist / radarRange) * (radarRadius - 8) / dist : 0;
    return {
      x: radarRadius + rx * scale,
      y: radarRadius + rz * scale,
      clamped: dist > radarRange,
    };
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Screen Vignettes (Damage / Heal) */}
      {hud.damageFlashTime > 0 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity"
          style={{
            background: 'radial-gradient(circle, transparent 50%, rgba(220, 38, 38, 0.45) 100%)',
            opacity: Math.min(1, hud.damageFlashTime * 3.5),
          }}
        />
      )}
      {hud.healFlashTime > 0 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity"
          style={{
            background: 'radial-gradient(circle, transparent 55%, rgba(16, 185, 129, 0.35) 100%)',
            opacity: Math.min(1, hud.healFlashTime * 2),
          }}
        />
      )}

      {/* TOP-LEFT: Tactical Radar & Sector Name */}
      <div className="fixed top-4 left-4 flex items-start gap-3">
        <div className="bg-zinc-950/90 border border-zinc-800 rounded-xl p-2 shadow-lg">
          <svg width={radarSize} height={radarSize} className="block">
            <circle
              cx={radarRadius}
              cy={radarRadius}
              r={radarRadius - 2}
              fill="#0c0e12"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1"
            />
            <circle
              cx={radarRadius}
              cy={radarRadius}
              r={(radarRadius - 2) * 0.55}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <line
              x1={radarRadius}
              y1={4}
              x2={radarRadius}
              y2={radarSize - 4}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />
            <line
              x1={4}
              y1={radarRadius}
              x2={radarSize - 4}
              y2={radarRadius}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />

            {hud.radarBlips.map((b, i) => {
              const p = projectBlip(b.x, b.z);
              if (b.kind === 'safehouse') {
                return (
                  <rect
                    key={i}
                    x={p.x - 4}
                    y={p.y - 4}
                    width={8}
                    height={8}
                    rx={1.5}
                    fill="#22c55e"
                  />
                );
              }
              if (b.kind === 'apache') {
                return (
                  <polygon
                    key={i}
                    points={`${p.x},${p.y - 5} ${p.x + 4},${p.y + 3} ${p.x - 4},${p.y + 3}`}
                    fill="#38bdf8"
                  />
                );
              }
              if (b.kind === 'buggy') {
                return (
                  <rect
                    key={i}
                    x={p.x - 3}
                    y={p.y - 3}
                    width={6}
                    height={6}
                    fill="#f59e0b"
                  />
                );
              }
              if (b.kind === 'outpost') {
                return (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={3}
                    fill="none"
                    stroke="#a1a1aa"
                    strokeWidth="1.2"
                  />
                );
              }
              if (p.clamped && b.kind !== 'boss') return null;
              return (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={b.kind === 'boss' ? 4.2 : 2.5}
                  fill={b.kind === 'boss' ? '#f97316' : '#ef4444'}
                />
              );
            })}

            {/* Player Arrow at Center */}
            <polygon
              points={`${radarRadius},${radarRadius - 6} ${radarRadius + 4},${radarRadius + 4} ${radarRadius},${radarRadius + 2} ${radarRadius - 4},${radarRadius + 4}`}
              fill="#f8fafc"
            />
          </svg>
        </div>

        <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-3.5 py-2.5">
          <div className="font-display text-sm font-bold text-zinc-100 leading-tight">
            {hud.zoneName}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {hud.inSafeHouse ? (
              <span className="text-emerald-400 font-medium">Safe House Sanctuary</span>
            ) : (
              <span className="text-red-400 font-medium">Hostile Sector</span>
            )}
            <span className="mx-1.5 text-zinc-600">·</span>
            <span className="font-mono-num">
              {Math.round(hud.playerX)}, {Math.round(hud.playerZ)}
            </span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Green: Safe House · Blue: Apache · Amber: 4x4
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: Cash, Kills, Quick Action Buttons */}
      <div className="fixed top-4 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-4 py-2 flex items-center gap-4">
            <div>
              <div className="text-[11px] text-zinc-400">Cash</div>
              <div className="font-mono-num text-lg font-bold text-amber-400 leading-tight">
                ${hud.cash.toLocaleString()}
              </div>
            </div>
            <div className="w-px h-7 bg-zinc-800" />
            <div>
              <div className="text-[11px] text-zinc-400">Kills</div>
              <div className="font-mono-num text-lg font-bold text-zinc-100 leading-tight">
                {hud.kills}
              </div>
            </div>
          </div>

          {hud.inSafeHouse && (
            <button
              onClick={onOpenSafeHouse}
              className="px-3 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Open Safe House Armory [B]"
            >
              <ShoppingBag className="w-4 h-4" />
              Armory [B]
            </button>
          )}

          <button
            onClick={onOpenCustomizer}
            className="px-3 py-2.5 bg-zinc-950/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Customize Weapons [C]"
          >
            <Wrench className="w-4 h-4 text-amber-400" />
            Customize [C]
          </button>

          <button
            onClick={onToggleControls}
            className="p-2.5 bg-zinc-950/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg transition-colors cursor-pointer"
            title="Controls Guide"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleMute}
            className="p-2.5 bg-zinc-950/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg transition-colors cursor-pointer"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Kill Feed */}
        <div className="flex flex-col items-end gap-1.5 mt-1">
          {killFeed.map((item) => (
            <div
              key={item.id}
              className="bg-zinc-950/90 border border-zinc-800 rounded-md px-3 py-1.5 text-xs flex items-center gap-2"
            >
              <span className="text-zinc-300 font-medium">{item.demonName}</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400">{item.weaponName}</span>
              <span className="font-mono-num font-bold text-emerald-400 ml-1">
                +${item.reward.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CENTER CROSSHAIR & HITMARKER */}
      {!hud.isDead && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          {hud.controlMode === 'apache' ? (
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div className="w-12 h-12 border border-amber-400/70 rounded-full" />
              <div className="absolute w-2 h-2 bg-amber-400 rounded-full" />
              <div className="absolute -left-3 w-4 h-0.5 bg-amber-400/80" />
              <div className="absolute -right-3 w-4 h-0.5 bg-amber-400/80" />
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              <div
                className={`rounded-full border border-white/80 transition-all ${
                  hud.isAiming ? 'w-1.5 h-1.5 bg-red-500 border-red-400' : 'w-2 h-2 bg-white/70'
                }`}
              />
              {!hud.isAiming && (
                <>
                  <div className="absolute -top-3 w-0.5 h-2 bg-white/70" />
                  <div className="absolute -bottom-3 w-0.5 h-2 bg-white/70" />
                  <div className="absolute -left-3 w-2 h-0.5 bg-white/70" />
                  <div className="absolute -right-3 w-2 h-0.5 bg-white/70" />
                </>
              )}
            </div>
          )}

          {hud.hitMarkerTime > 0 && (
            <div className="absolute w-6 h-6 pointer-events-none">
              <span className="absolute top-0 left-0 w-2 h-0.5 bg-red-500 rotate-45 origin-left" />
              <span className="absolute top-0 right-0 w-2 h-0.5 bg-red-500 -rotate-45 origin-right" />
              <span className="absolute bottom-0 left-0 w-2 h-0.5 bg-red-500 -rotate-45 origin-left" />
              <span className="absolute bottom-0 right-0 w-2 h-0.5 bg-red-500 rotate-45 origin-right" />
            </div>
          )}
        </div>
      )}

      {/* CENTER-LOWER INTERACTION PROMPT / TOAST */}
      <div className="fixed bottom-32 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {toastMessage && (
          <div className="bg-zinc-950/95 border border-amber-500/60 text-amber-300 text-xs font-medium px-4 py-2 rounded-lg shadow-lg">
            {toastMessage}
          </div>
        )}
        {hud.nearbyPrompt && (
          <div className="bg-zinc-950/90 border border-zinc-700 text-zinc-100 text-xs font-medium px-4 py-2 rounded-lg shadow">
            {hud.nearbyPrompt}
          </div>
        )}
        {!hud.pointerLocked && !hud.isDead && (
          <div className="bg-amber-500 text-zinc-950 text-xs font-bold px-4 py-1.5 rounded-lg shadow">
            Click anywhere on viewport to lock mouse aim
          </div>
        )}
      </div>

      {/* CONTROLS HELP POPUP */}
      {showControls && (
        <div className="fixed top-20 right-4 w-80 bg-zinc-950/95 border border-zinc-800 rounded-xl p-4 text-xs space-y-2 shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="font-display font-bold text-sm text-zinc-100">Field Controls</span>
            <button
              onClick={onToggleControls}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="space-y-1.5 text-zinc-300">
            <div className="flex justify-between"><span>Move / Drive / Cyclic</span><span className="font-mono-num text-amber-400">W A S D</span></div>
            <div className="flex justify-between"><span>Sprint / Buggy Turbo</span><span className="font-mono-num text-amber-400">Shift</span></div>
            <div className="flex justify-between"><span>Fire / ADS Zoom</span><span className="font-mono-num text-amber-400">LMB / RMB</span></div>
            <div className="flex justify-between"><span>Reload / Use Med Kit</span><span className="font-mono-num text-amber-400">R / H</span></div>
            <div className="flex justify-between"><span>Switch 3 Weapon Slots</span><span className="font-mono-num text-amber-400">1 2 3 / Wheel</span></div>
            <div className="flex justify-between"><span>Safe House Shop / Customize</span><span className="font-mono-num text-amber-400">B / C</span></div>
            <div className="flex justify-between"><span>Enter / Exit Vehicle</span><span className="font-mono-num text-amber-400">E</span></div>
            <div className="flex justify-between"><span>Apache Ascend / Descend</span><span className="font-mono-num text-amber-400">Space / Ctrl, C</span></div>
            <div className="flex justify-between"><span>Apache Rockets / Cockpit Cam</span><span className="font-mono-num text-amber-400">RMB, F / V</span></div>
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Health, Armor Tier & Med Kits */}
      <div className="fixed bottom-4 left-4 w-72 bg-zinc-950/90 border border-zinc-800 rounded-xl p-3.5 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <Heart className="w-3.5 h-3.5 text-red-500" />
              Health
              {hud.isRegenerating && (
                <span className="text-[11px] text-emerald-400 font-normal">Regenerating</span>
              )}
            </span>
            <span className="font-mono-num font-bold text-zinc-100">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-red-500 transition-all duration-100"
              style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              Armor · Tier {hud.armorLevel}
            </span>
            <span className="font-mono-num font-bold text-sky-400">
              {hud.armor} / {hud.maxArmor}
            </span>
          </div>
          <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-500 transition-all duration-100"
              style={{ width: `${Math.max(0, (hud.armor / Math.max(1, hud.maxArmor)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-zinc-800 text-xs">
          <span className="text-zinc-400">Bio-Stim Med Kits [H]</span>
          <span className="font-mono-num font-bold text-emerald-400">
            {hud.medKits} / {hud.maxMedKits}
          </span>
        </div>
      </div>

      {/* BOTTOM-RIGHT: 3-Slot Weapon Strip & Ammo OR Vehicle Telemetry */}
      <div className="fixed bottom-4 right-4 w-80 bg-zinc-950/90 border border-zinc-800 rounded-xl p-3.5">
        {hud.controlMode === 'foot' ? (
          <div className="space-y-2.5">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-[11px] text-zinc-400">Active Weapon</div>
                <div className="font-display text-sm font-bold text-zinc-100">
                  {hud.activeWeaponName}
                </div>
              </div>
              <div className="text-right">
                {hud.isReloading ? (
                  <div className="text-xs font-semibold text-amber-400">Reloading...</div>
                ) : (
                  <div className="font-mono-num">
                    <span className="text-2xl font-bold text-zinc-100">{hud.magAmmo}</span>
                    <span className="text-xs text-zinc-400 ml-1">/ {hud.reserveAmmo}</span>
                  </div>
                )}
              </div>
            </div>

            {hud.isReloading && (
              <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            )}

            {/* 3-Slot Weapon Bar */}
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-zinc-800">
              {[0, 1, 2].map((slotIdx) => {
                const slot = hud.equippedSlots[slotIdx];
                const isActive = hud.activeSlot === slotIdx;
                return (
                  <div
                    key={slotIdx}
                    className={`px-2 py-1.5 rounded border text-[11px] ${
                      isActive
                        ? 'bg-zinc-800 border-amber-500 text-zinc-100'
                        : 'bg-zinc-900/70 border-zinc-800 text-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num font-bold">{slotIdx + 1}</span>
                      {slot && <span className="font-mono-num">{slot.mag}</span>}
                    </div>
                    <div className="truncate mt-0.5">
                      {slot ? slot.name.split(' ')[0] : 'Empty'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] text-amber-400 font-semibold">
                  {hud.controlMode === 'apache' ? 'AH-64 Apache Attack Helicopter' : 'UAC Recon 4x4 Buggy'}
                </div>
                <div className="text-xs text-zinc-400">
                  {hud.cockpitView ? 'Cockpit View [V]' : 'Chase Camera [V]'}
                </div>
              </div>
              <div className="text-right font-mono-num">
                <div className="text-sm font-bold text-zinc-100">{hud.speedKmh} km/h</div>
                {hud.controlMode === 'apache' && (
                  <div className="text-xs text-sky-400">ALT {hud.altitudeM}m</div>
                )}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-400">Hull Integrity</span>
                <span className="font-mono-num text-zinc-200">
                  {hud.vehicleHp} / {hud.vehicleMaxHp}
                </span>
              </div>
              <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500"
                  style={{ width: `${Math.max(0, (hud.vehicleHp / hud.vehicleMaxHp) * 100)}%` }}
                />
              </div>
            </div>

            {hud.controlMode === 'apache' ? (
              <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-zinc-800 text-zinc-300">
                <span>LMB: 30mm Chain Gun</span>
                <span className={hud.apacheRocketCooldown <= 0 ? 'text-emerald-400 font-semibold' : 'text-zinc-500'}>
                  {hud.apacheRocketCooldown <= 0 ? 'RMB/F: Rockets Ready' : `Reload ${hud.apacheRocketCooldown.toFixed(1)}s`}
                </span>
              </div>
            ) : (
              <div className="text-[11px] pt-1.5 border-t border-zinc-800 text-zinc-300">
                LMB: Roof Heavy MG · Shift: Turbo · Space: Handbrake
              </div>
            )}
          </div>
        )}
      </div>

      {/* RESPAWN BANNER */}
      {hud.isDead && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-red-950/75">
          <div className="text-center space-y-2 bg-zinc-950 border border-red-800 px-8 py-6 rounded-xl">
            <h2 className="font-display text-3xl font-bold text-red-500">Suit Integrity Critical</h2>
            <p className="text-sm text-zinc-300">Emergency evacuation to Safe House Bastion...</p>
          </div>
        </div>
      )}
    </div>
  );
};
