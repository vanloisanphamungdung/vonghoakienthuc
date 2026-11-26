import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WHEEL_PALETTES, WheelSlot, SpinSpeed, SpinSoundStyle } from '../types/wheel';
import { cryptoRandomFloat, getContrastTextColor } from '../utils/formatters';
import { soundEngine } from '../utils/sound';

interface WheelCanvasProps {
  slots: WheelSlot[];
  paletteId: string;
  spinDurationSec: number;
  spinSpeed: SpinSpeed;
  spinSoundEnabled: boolean;
  spinSoundStyle: SpinSoundStyle;
  isSpinning: boolean;
  onSpinStart?: () => boolean | void;
  onSpinComplete: (winnerSlot: WheelSlot, winnerColor: string) => void;
  size?: number;
  interactive?: boolean;
  externalSpinTrigger?: number;
  showCenterButton?: boolean;
}

const DEWDROP_LIGHT_COUNT = 24;
const LEAF_PAIR_COUNT = 24;
const FLOWER_COUNT = 12;

const WREATH_FLOWER_THEMES = [
  { petal: '#F472B6', inner: '#FBCFE8', center: '#F59E0B' }, // Hồng đào
  { petal: '#FACC15', inner: '#FEF08A', center: '#D97706' }, // Mai vàng
  { petal: '#FFFBEB', inner: '#FEF3C7', center: '#F59E0B' }, // Cúc trắng
  { petal: '#FB7185', inner: '#FECDD3', center: '#FBBF24' }, // San hô
  { petal: '#38BDF8', inner: '#BAE6FD', center: '#F59E0B' }, // Lưu ly xanh
  { petal: '#C084FC', inner: '#E9D5FF', center: '#FBBF24' }, // Oải hương
];

function polarToCartesian(cx: number, cy: number, r: number, angleFromTopDeg: number) {
  const rad = ((angleFromTopDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArcFlag = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)} Z`;
}

function spinEasing(t: number): number {
  const t0 = 0.12;
  const b = 1 / (Math.pow(1 - t0, 3) * (1 + t0));
  const a = (2 * b * Math.pow(1 - t0, 3)) / t0;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t <= t0) {
    return a * t * t;
  }
  return 1 - b * Math.pow(1 - t, 4);
}

export const WheelCanvas: React.FC<WheelCanvasProps> = ({
  slots,
  paletteId,
  spinDurationSec,
  spinSpeed,
  spinSoundEnabled,
  spinSoundStyle,
  isSpinning,
  onSpinStart,
  onSpinComplete,
  size = 510,
  interactive = true,
  externalSpinTrigger = 0,
  showCenterButton = true,
}) => {
  const wheelGroupRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<SVGGElement>(null);
  const rotationRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTriggerRef = useRef<number>(externalSpinTrigger);
  const [pointerBounce, setPointerBounce] = useState(false);
  const [bulbPhase, setBulbPhase] = useState(0);

  const palette = useMemo(
    () => WHEEL_PALETTES.find((p) => p.id === paletteId) || WHEEL_PALETTES[0],
    [paletteId]
  );

  const resolvedSlots = useMemo(() => {
    const count = slots.length;
    return slots.map((slot, index) => {
      let color = slot.color || palette.colors[index % palette.colors.length];
      if (!slot.color && index === count - 1 && count > 1 && color === palette.colors[0]) {
        color = palette.colors[(index + 1) % palette.colors.length];
      }
      return {
        ...slot,
        resolvedColor: color,
        textColor: getContrastTextColor(color),
      };
    });
  }, [slots, palette]);

  useEffect(() => {
    if (!interactive && !isSpinning) return;
    const intervalMs = isSpinning ? 85 : 700;
    const timer = window.setInterval(() => {
      setBulbPhase((p) => (p + 1) % 4);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [interactive, isSpinning]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (wheelGroupRef.current) {
      wheelGroupRef.current.setAttribute('transform', `rotate(${rotationRef.current} 300 300)`);
    }
  }, [resolvedSlots]);

  const computeWinnerAtAngle = useCallback(
    (angleDeg: number) => {
      const n = resolvedSlots.length;
      if (n === 0) return null;
      if (n === 1) return resolvedSlots[0];
      const delta = 360 / n;
      const normalized = ((angleDeg % 360) + 360) % 360;
      const localAngleAtTopPointer = ((360 - normalized) % 360 + 360) % 360;
      const index = Math.min(n - 1, Math.floor(localAngleAtTopPointer / delta));
      return resolvedSlots[index];
    },
    [resolvedSlots]
  );

  const startSpin = useCallback(() => {
    if (!interactive || isSpinning || resolvedSlots.length === 0) return;

    if (onSpinStart) {
      const allowed = onSpinStart();
      if (allowed === false) return;
    }

    const n = resolvedSlots.length;
    const delta = 360 / n;

    const randAngle = cryptoRandomFloat() * 360;
    const randTurnsExtra = cryptoRandomFloat() * 3;
    const baseTurns = spinSpeed === 'slow' ? 4 : spinSpeed === 'fast' ? 11 : 7;
    const totalFullTurns = Math.floor(baseTurns + randTurnsExtra);

    const startAngle = rotationRef.current;
    let targetAngle = startAngle + totalFullTurns * 360 + randAngle;

    if (n > 1) {
      const normalized = ((targetAngle % 360) + 360) % 360;
      const localAtTop = ((360 - normalized) % 360 + 360) % 360;
      const remainder = localAtTop % delta;
      if (remainder < 0.8 || delta - remainder < 0.8) {
        targetAngle += remainder < 0.8 ? 1.4 : -1.4;
      }
    }

    const totalDelta = targetAngle - startAngle;
    const durationMs = Math.max(2000, Math.min(12000, spinDurationSec * 1000));
    const startTime = performance.now();

    let lastSliceIdx = -1;
    let pointerTimeout: number | null = null;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = spinEasing(progress);
      const currentAngle = startAngle + totalDelta * eased;

      rotationRef.current = currentAngle;
      if (wheelGroupRef.current) {
        wheelGroupRef.current.setAttribute('transform', `rotate(${currentAngle.toFixed(4)} 300 300)`);
      }

      if (n > 1) {
        const normalized = ((currentAngle % 360) + 360) % 360;
        const localAtTop = ((360 - normalized) % 360 + 360) % 360;
        const currentSliceIdx = Math.min(n - 1, Math.floor(localAtTop / delta));
        if (lastSliceIdx !== -1 && currentSliceIdx !== lastSliceIdx) {
          if (spinSoundEnabled) {
            soundEngine.playSpinTick(spinSoundStyle);
          }
          if (pointerRef.current) {
            pointerRef.current.setAttribute('transform', 'rotate(-20 300 18)');
            if (pointerTimeout !== null) window.clearTimeout(pointerTimeout);
            pointerTimeout = window.setTimeout(() => {
              pointerRef.current?.setAttribute('transform', 'rotate(0 300 18)');
            }, 55);
          }
        }
        lastSliceIdx = currentSliceIdx;
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        rafRef.current = null;
        rotationRef.current = targetAngle % 360;
        if (wheelGroupRef.current) {
          wheelGroupRef.current.setAttribute('transform', `rotate(${rotationRef.current.toFixed(4)} 300 300)`);
        }
        pointerRef.current?.setAttribute('transform', 'rotate(0 300 18)');
        setPointerBounce(true);
        window.setTimeout(() => setPointerBounce(false), 350);

        const winner = computeWinnerAtAngle(rotationRef.current);
        if (winner) {
          onSpinComplete(winner, winner.resolvedColor);
        }
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [
    interactive,
    isSpinning,
    resolvedSlots,
    onSpinStart,
    spinSpeed,
    spinDurationSec,
    spinSoundEnabled,
    spinSoundStyle,
    computeWinnerAtAngle,
    onSpinComplete,
  ]);

  useEffect(() => {
    if (externalSpinTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = externalSpinTrigger;
      startSpin();
    }
  }, [externalSpinTrigger, startSpin]);

  const count = resolvedSlots.length;
  const delta = count > 0 ? 360 / count : 360;

  const computeFontSize = (label: string) => {
    const baseByCount =
      count <= 4
        ? 30
        : count <= 8
        ? 24
        : count <= 12
        ? 20
        : count <= 18
        ? 16
        : count <= 28
        ? 13
        : count <= 45
        ? 10.5
        : count <= 70
        ? 8.5
        : 7;
    const lenFactor = label.length > 6 ? Math.max(0.58, 6 / label.length) : label.length > 3 ? 0.85 : 1;
    return Math.max(6.5, Number((baseByCount * lenFactor).toFixed(1)));
  };

  const leafClusters = useMemo(() => {
    return Array.from({ length: LEAF_PAIR_COUNT }, (_, i) => {
      const angle = (360 / LEAF_PAIR_COUNT) * i + 7.5;
      const pos = polarToCartesian(300, 300, 290, angle);
      return { index: i, angle, ...pos };
    });
  }, []);

  const wreathFlowers = useMemo(() => {
    // 12 blooming flowers placed smoothly around the wreath (skipping 0 deg so top pointer stays crisp)
    return Array.from({ length: FLOWER_COUNT }, (_, i) => {
      const angle = i * 30;
      const radius = i === 0 ? 295 : i % 2 === 0 ? 294 : 291;
      const pos = polarToCartesian(300, 300, radius, angle);
      const theme = WREATH_FLOWER_THEMES[i % WREATH_FLOWER_THEMES.length];
      return {
        index: i,
        angle,
        scale: i === 0 ? 0.92 : i % 2 === 0 ? 1.05 : 0.88,
        theme,
        ...pos,
      };
    });
  }, []);

  const budPearls = useMemo(() => {
    return Array.from({ length: FLOWER_COUNT }, (_, i) => {
      const angle = i * 30 + 15;
      const pos = polarToCartesian(300, 300, 296, angle);
      return {
        index: i,
        ...pos,
        color: i % 2 === 0 ? '#F9A8D4' : '#FDE047',
      };
    });
  }, []);

  const dewdropLights = useMemo(() => {
    return Array.from({ length: DEWDROP_LIGHT_COUNT }, (_, i) => {
      const angle = (360 / DEWDROP_LIGHT_COUNT) * i;
      const pos = polarToCartesian(300, 300, 274, angle);
      return { index: i, ...pos };
    });
  }, []);

  const centerFlowerPetals = useMemo(() => {
    return Array.from({ length: 8 }, (_, i) => i * 45);
  }, []);

  const hubRivets = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const angle = i * 30;
      return polarToCartesian(300, 300, 62, angle);
    });
  }, []);

  return (
    <div
      className="relative flex flex-col items-center justify-center select-none"
      style={{ width: '100%', maxWidth: `${size}px` }}
    >
      <div className="w-full aspect-square relative">
        <svg
          viewBox="-44 -48 688 692"
          className="w-full h-full drop-shadow-[0_22px_38px_rgba(15,23,42,0.18)] overflow-visible"
          role="img"
          aria-label="Vòng hoa kiến thức"
        >
          <defs>
            <linearGradient id="vineRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#166534" />
              <stop offset="50%" stopColor="#15803D" />
              <stop offset="100%" stopColor="#14532D" />
            </linearGradient>

            <linearGradient id="goldPetalRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>

            <radialGradient id="wheelGloss" cx="38%" cy="26%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.12" />
            </radialGradient>

            <radialGradient id="hubButtonGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="45%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E40AF" />
            </radialGradient>

            <radialGradient id="hubButtonSpinGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </radialGradient>

            <linearGradient id="pointerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="50%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>

          {/* ===== BOTANICAL FLORAL WREATH RING ===== */}
          {/* Woven green vine circle */}
          <circle
            cx="300"
            cy="300"
            r="288"
            fill="none"
            stroke="url(#vineRingGrad)"
            strokeWidth="22"
          />
          <circle
            cx="300"
            cy="300"
            r="294"
            fill="none"
            stroke="#4ADE80"
            strokeOpacity="0.45"
            strokeWidth="3"
            strokeDasharray="18 10"
          />

          {/* Layered Emerald & Sage Leaf Clusters along Wreath */}
          {leafClusters.map((leaf) => (
            <g
              key={`leaf-${leaf.index}`}
              transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.angle})`}
            >
              {/* Outer leaf */}
              <path
                d="M 0 0 C 12 -14, 24 -8, 26 2 C 16 10, 4 8, 0 0 Z"
                fill={leaf.index % 2 === 0 ? '#22C55E' : '#16A34A'}
                stroke="#14532D"
                strokeWidth="1"
              />
              {/* Inner leaf */}
              <path
                d="M 0 2 C -12 -12, -24 -6, -24 4 C -14 11, -3 9, 0 2 Z"
                fill={leaf.index % 2 === 0 ? '#4ADE80' : '#22C55E'}
                stroke="#14532D"
                strokeWidth="1"
              />
              {/* Delicate leaf veins */}
              <path
                d="M 2 1 L 19 -1 M -2 2 L -18 1"
                stroke="#DCFCE7"
                strokeOpacity="0.7"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          ))}

          {/* Inner Cream-Gold Garland Frame */}
          <circle cx="300" cy="300" r="277" fill="none" stroke="url(#goldPetalRim)" strokeWidth="6" />
          <circle cx="300" cy="300" r="269" fill="#FFFDF7" stroke="#E2E8F0" strokeWidth="1.5" />

          {/* 24 Glowing Dewdrop / Firefly Lights nestled inside wreath */}
          {dewdropLights.map((bulb) => {
            const phase = (bulb.index + bulbPhase) % 4;
            const isPeak = phase === 0;
            const isWarm = phase === 1 || phase === 3;
            return (
              <g key={`dew-${bulb.index}`}>
                {isPeak && (
                  <circle
                    cx={bulb.x}
                    cy={bulb.y}
                    r={6.5}
                    fill="#FDE047"
                    opacity={isSpinning ? 0.72 : 0.42}
                  />
                )}
                <circle
                  cx={bulb.x}
                  cy={bulb.y}
                  r={3.2}
                  fill={isPeak ? '#FEF9C3' : isWarm ? '#FBBF24' : '#86EFAC'}
                  stroke="#14532D"
                  strokeWidth="0.7"
                />
              </g>
            );
          })}

          {/* ===== ROTATING WHEEL SLICES ===== */}
          <g ref={wheelGroupRef} transform="rotate(0 300 300)">
            {count === 0 && (
              <circle cx="300" cy="300" r="260" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="2" />
            )}

            {count === 1 && (
              <g>
                <circle cx="300" cy="300" r="260" fill={resolvedSlots[0].resolvedColor} />
                <text
                  x="300"
                  y="165"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={resolvedSlots[0].textColor}
                  fontSize="36"
                  fontWeight="800"
                  fontFamily="Outfit, sans-serif"
                >
                  {resolvedSlots[0].label}
                </text>
              </g>
            )}

            {count > 1 &&
              resolvedSlots.map((slot, index) => {
                const startDeg = index * delta;
                const endDeg = (index + 1) * delta;
                const midDeg = startDeg + delta / 2;
                const fontSize = computeFontSize(slot.label);
                const useRadialText = count > 10 || slot.label.length > 4;
                const textRadius = useRadialText ? 174 : 168;
                const pos = polarToCartesian(300, 300, textRadius, midDeg);
                const pegPos = polarToCartesian(300, 300, 256, startDeg);

                const displayLabel =
                  slot.label.length > 14 ? `${slot.label.slice(0, 12)}…` : slot.label;

                return (
                  <g key={slot.id}>
                    <path
                      d={describeSlicePath(300, 300, 260, startDeg, endDeg)}
                      fill={slot.resolvedColor}
                      stroke="#FFFFFF"
                      strokeWidth={count > 40 ? 1 : 2.5}
                    />

                    {useRadialText ? (
                      <text
                        x={pos.x}
                        y={pos.y}
                        fill={slot.textColor}
                        fontSize={fontSize}
                        fontWeight="700"
                        fontFamily="Outfit, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg - 90} ${pos.x} ${pos.y})`}
                      >
                        {displayLabel}
                      </text>
                    ) : (
                      <text
                        x={pos.x}
                        y={pos.y}
                        fill={slot.textColor}
                        fontSize={fontSize}
                        fontWeight="800"
                        fontFamily="Outfit, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg} ${pos.x} ${pos.y})`}
                      >
                        {displayLabel}
                      </text>
                    )}

                    {/* Floral golden-pearl divider bead */}
                    <circle
                      cx={pegPos.x}
                      cy={pegPos.y}
                      r={count > 36 ? 2.4 : 4}
                      fill="#FFFBEB"
                      stroke="#D97706"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}

            {/* Delicate inner botanical filigree dashed ring */}
            <circle
              cx="300"
              cy="300"
              r="245"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.32"
              strokeWidth="1.6"
              strokeDasharray="4 7"
            />

            {/* Inner floral collar around center hub */}
            <circle
              cx="300"
              cy="300"
              r="70"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.6"
              strokeWidth="2.5"
            />
            <circle cx="300" cy="300" r="62" fill="#0F172A" fillOpacity="0.1" />
            {hubRivets.map((r, i) => (
              <circle
                key={i}
                cx={r.x}
                cy={r.y}
                r="2.6"
                fill="#FEF9C3"
                stroke="#B45309"
                strokeWidth="0.9"
              />
            ))}
          </g>

          {/* Subtle non-rotating studio gloss */}
          <circle cx="300" cy="300" r="260" fill="url(#wheelGloss)" pointerEvents="none" />
          <circle
            cx="300"
            cy="300"
            r="260"
            fill="none"
            stroke="#14532D"
            strokeOpacity="0.22"
            strokeWidth="3"
            pointerEvents="none"
          />

          {/* ===== BLOOMING FLOWERS & BUDS AROUND THE OUTER WREATH ===== */}
          {budPearls.map((bud) => (
            <g key={`bud-${bud.index}`}>
              <circle
                cx={bud.x}
                cy={bud.y}
                r="5.5"
                fill={bud.color}
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
              <circle cx={bud.x - 1.5} cy={bud.y - 1.5} r="1.5" fill="#FFFFFF" opacity="0.7" />
            </g>
          ))}

          {wreathFlowers.map((fl) => {
            if (fl.index === 0) return null; // Top slot reserved for the Floral Pointer Crown
            return (
              <g
                key={`flower-${fl.index}`}
                transform={`translate(${fl.x}, ${fl.y}) rotate(${fl.angle}) scale(${fl.scale})`}
              >
                {/* 5 lush petals */}
                {[0, 72, 144, 216, 288].map((pAngle) => (
                  <g key={pAngle} transform={`rotate(${pAngle})`}>
                    <ellipse
                      cx="0"
                      cy="-11.5"
                      rx="7.5"
                      ry="10.5"
                      fill={fl.theme.petal}
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                    />
                    <ellipse
                      cx="0"
                      cy="-9"
                      rx="3.5"
                      ry="5"
                      fill={fl.theme.inner}
                      opacity="0.75"
                    />
                  </g>
                ))}
                {/* Golden flower stamen center */}
                <circle
                  cx="0"
                  cy="0"
                  r="6.2"
                  fill={fl.theme.center}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
                <circle cx="0" cy="0" r="2.3" fill="#FEF9C3" />
              </g>
            );
          })}

          {/* ===== CENTER FLORAL ROSETTE & BUTTON HUB ===== */}
          {showCenterButton ? (
            <g
              onClick={startSpin}
              className={interactive && !isSpinning && count > 0 ? 'cursor-pointer' : 'cursor-default'}
              role="button"
              aria-label="Quay ngay"
            >
              <circle cx="300" cy="304" r="58" fill="#0F172A" opacity="0.22" />
              {/* 8 flower petals framing the center button */}
              {centerFlowerPetals.map((pDeg) => (
                <g key={pDeg} transform={`translate(300, 300) rotate(${pDeg})`}>
                  <ellipse
                    cx="0"
                    cy="-45"
                    rx="14"
                    ry="17"
                    fill="#FFFBEB"
                    stroke="url(#goldPetalRim)"
                    strokeWidth="2"
                  />
                </g>
              ))}
              <circle cx="300" cy="300" r="47" fill="url(#goldPetalRim)" stroke="#FFFFFF" strokeWidth="2.8" />
              <circle
                cx="300"
                cy="300"
                r="40"
                fill={isSpinning ? 'url(#hubButtonSpinGrad)' : 'url(#hubButtonGrad)'}
                stroke="#FFFFFF"
                strokeOpacity="0.6"
                strokeWidth="1.5"
              />
              <path
                d="M 272 284 A 34 34 0 0 1 328 284"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.38"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <text
                x="300"
                y="300"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="14"
                fontWeight="800"
                fontFamily="Outfit, sans-serif"
                letterSpacing="0.06em"
              >
                {isSpinning ? 'ĐANG QUAY' : 'QUAY'}
              </text>
            </g>
          ) : (
            <g>
              {centerFlowerPetals.map((pDeg) => (
                <g key={pDeg} transform={`translate(300, 300) rotate(${pDeg})`}>
                  <ellipse
                    cx="0"
                    cy="-27"
                    rx="10"
                    ry="12"
                    fill="#FFFBEB"
                    stroke="url(#goldPetalRim)"
                    strokeWidth="1.5"
                  />
                </g>
              ))}
              <circle cx="300" cy="300" r="24" fill="url(#goldPetalRim)" stroke="#FFFFFF" strokeWidth="2.5" />
              <circle cx="300" cy="300" r="10" fill="#15803D" />
              <circle cx="300" cy="300" r="4" fill="#FEF3C7" />
            </g>
          )}

          {/* ===== TOP CROWN BLOSSOM MOUNT & STUDIO PETAL POINTER ===== */}
          <g transform="translate(300, 8)">
            {/* Leaves behind top crown flower */}
            <path d="M -28 8 C -22 -12, -4 -10, 0 6 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1" />
            <path d="M 28 8 C 22 -12, 4 -10, 0 6 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1" />
          </g>

          <g
            ref={pointerRef}
            transform="rotate(0 300 18)"
            className={pointerBounce ? 'transition-transform duration-150' : ''}
          >
            {/* Drop shadow */}
            <path
              d="M 276 4 C 276 -12, 324 -12, 324 4 L 304 60 C 302 65, 298 65, 296 60 Z"
              fill="#0F172A"
              opacity="0.24"
              transform="translate(0, 4)"
            />
            {/* Ruby flower-petal clapper */}
            <path
              d="M 277 4 C 277 -12, 323 -12, 323 4 L 304 58 C 302 63, 298 63, 296 58 Z"
              fill="url(#pointerGrad)"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Crowning golden blossom pivot on pointer */}
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <ellipse
                key={a}
                cx="300"
                cy="3"
                rx="4.2"
                ry="7"
                fill="#FEF08A"
                stroke="#B45309"
                strokeWidth="0.9"
                transform={`rotate(${a} 300 12)`}
              />
            ))}
            <circle cx="300" cy="12" r="6.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        </svg>
      </div>
    </div>
  );
};
