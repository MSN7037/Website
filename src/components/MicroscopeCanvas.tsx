import { useEffect, useRef, useState } from 'react';
import { sampleField } from '../sim/biophysics';
import type { CytolabEngine } from '../sim/engine';
import type { Cell, FieldOverlays, GodTool, OpticsMode, SpeciesDef } from '../sim/types';

interface Props {
  engineRef: React.MutableRefObject<CytolabEngine>;
  isRunning: boolean;
  speedMultiplier: number;
  activeTool: GodTool;
  brushRadius: number;
  spawnSpeciesId: string;
  selectedCellId: number | null;
  optics: OpticsMode;
  overlays: FieldOverlays;
  onSelectCell: (id: number | null) => void;
  onMutated: () => void;
  frameVersion: number;
}

interface HoverReadout {
  xUm: number;
  yUm: number;
  nutrient: number;
  toxin: number;
  tempC: number;
  screenX: number;
  screenY: number;
}

export function MicroscopeCanvas({
  engineRef,
  isRunning,
  speedMultiplier,
  activeTool,
  brushRadius,
  spawnSpeciesId,
  selectedCellId,
  optics,
  overlays,
  onSelectCell,
  onMutated,
  frameVersion,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fieldCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{
    down: boolean;
    xUm: number;
    yUm: number;
    lastXUm: number;
    lastYUm: number;
    screenX: number;
    screenY: number;
    inside: boolean;
  }>({
    down: false,
    xUm: 0,
    yUm: 0,
    lastXUm: 0,
    lastYUm: 0,
    screenX: 0,
    screenY: 0,
    inside: false,
  });

  const [hoverInfo, setHoverInfo] = useState<HoverReadout | null>(null);
  const [scaleInfo, setScaleInfo] = useState<{ um: number; px: number }>({ um: 40, px: 100 });

  // Store latest props in refs so the RAF loop never tears down
  const stateRef = useRef({
    isRunning,
    speedMultiplier,
    activeTool,
    brushRadius,
    spawnSpeciesId,
    selectedCellId,
    optics,
    overlays,
    onMutated,
  });
  stateRef.current = {
    isRunning,
    speedMultiplier,
    activeTool,
    brushRadius,
    spawnSpeciesId,
    selectedCellId,
    optics,
    overlays,
    onMutated,
  };

  useEffect(() => {
    const offscreen = document.createElement('canvas');
    fieldCanvasRef.current = offscreen;

    let rafId = 0;
    let lastTs = performance.now();
    let accumBrush = 0;
    let lastHoverUpdate = 0;

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const engine = engineRef.current;
      const st = stateRef.current;

      // Resize canvas crisply to container
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(200, Math.floor(rect.width * dpr));
      const targetH = Math.max(160, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Compute uniform aspect-preserving viewport fit inside canvas
      const cssW = rect.width;
      const cssH = rect.height;
      const pad = 10;
      const availW = Math.max(80, cssW - pad * 2);
      const availH = Math.max(80, cssH - pad * 2);
      const scale = Math.min(availW / engine.env.widthUm, availH / engine.env.heightUm);
      const drawW = engine.env.widthUm * scale;
      const drawH = engine.env.heightUm * scale;
      const originX = (cssW - drawW) * 0.5;
      const originY = (cssH - drawH) * 0.5;

      // Keep scale bar calibrated to nice round micrometer value
      const niceSteps = [10, 20, 25, 50, 100];
      let chosenUm = 25;
      for (const s of niceSteps) {
        if (s * scale >= 48 && s * scale <= 135) {
          chosenUm = s;
          break;
        }
      }
      if (Math.abs(chosenUm * scale - scaleInfo.px) > 6) {
        setScaleInfo({ um: chosenUm, px: Math.round(chosenUm * scale) });
      }

      // Advance simulation if running
      if (st.isRunning) {
        const totalSimDt = rawDt * st.speedMultiplier;
        const substeps = Math.max(1, Math.min(6, Math.ceil(totalSimDt / 0.045)));
        const subDt = totalSimDt / substeps;
        for (let s = 0; s < substeps; s++) {
          engine.step(subDt);
        }
      }

      // Handle continuous pointer drag tool actions
      const ptr = pointerRef.current;
      if (ptr.down && ptr.inside && st.activeTool !== 'inspect') {
        accumBrush += rawDt;
        const dx = ptr.xUm - ptr.lastXUm;
        const dy = ptr.yUm - ptr.lastYUm;
        if (st.activeTool === 'vortex') {
          if (Math.hypot(dx, dy) > 0.2) {
            engine.vortexAt(ptr.xUm, ptr.yUm, dx * 6, dy * 6, st.brushRadius * 1.4);
          }
        } else if (accumBrush >= 0.06) {
          accumBrush = 0;
          if (st.activeTool === 'feed') {
            engine.feedAt(ptr.xUm, ptr.yUm, st.brushRadius, 3.8);
          } else if (st.activeTool === 'toxin') {
            engine.toxinAt(ptr.xUm, ptr.yUm, st.brushRadius, 3.2);
          } else if (st.activeTool === 'heat') {
            engine.heatAt(ptr.xUm, ptr.yUm, st.brushRadius * 1.2, 16);
          } else if (st.activeTool === 'uv') {
            engine.uvAt(ptr.xUm, ptr.yUm, st.brushRadius * 1.15, 0.24);
          } else if (st.activeTool === 'lyse') {
            engine.lyseAt(ptr.xUm, ptr.yUm, st.brushRadius * 0.85);
          } else if (st.activeTool === 'spawn') {
            engine.spawnAt(st.spawnSpeciesId, ptr.xUm, ptr.yUm, 1, Math.min(14, st.brushRadius * 0.5));
          }
        }
        ptr.lastXUm = ptr.xUm;
        ptr.lastYUm = ptr.yUm;
      }

      // Throttled live readout at cursor
      if (ptr.inside && now - lastHoverUpdate > 90) {
        lastHoverUpdate = now;
        const nut = sampleField(engine.fields.nutrient, engine.fields.cols, engine.fields.rows, ptr.xUm, ptr.yUm, engine.env.widthUm, engine.env.heightUm);
        const tox = sampleField(engine.fields.toxin, engine.fields.cols, engine.fields.rows, ptr.xUm, ptr.yUm, engine.env.widthUm, engine.env.heightUm);
        const heat = sampleField(engine.fields.heatSpot, engine.fields.cols, engine.fields.rows, ptr.xUm, ptr.yUm, engine.env.widthUm, engine.env.heightUm);
        setHoverInfo({
          xUm: ptr.xUm,
          yUm: ptr.yUm,
          nutrient: nut,
          toxin: tox,
          tempC: engine.env.temperatureC + heat,
          screenX: ptr.screenX,
          screenY: ptr.screenY,
        });
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Surround aperture background
      const isBright = st.optics === 'brightfield';
      const isPhase = st.optics === 'phase';
      ctx.fillStyle = isBright ? '#DCE3EB' : isPhase ? '#0D131A' : '#05080E';
      ctx.fillRect(0, 0, cssW, cssH);

      // Clip inside chamber aperture
      ctx.save();
      ctx.beginPath();
      ctx.rect(originX, originY, drawW, drawH);
      ctx.clip();

      // Chamber background glass
      const bgGrad = ctx.createRadialGradient(
        originX + drawW * 0.5,
        originY + drawH * 0.5,
        drawW * 0.08,
        originX + drawW * 0.5,
        originY + drawH * 0.5,
        drawW * 0.72
      );
      if (isBright) {
        bgGrad.addColorStop(0, '#F8FAFC');
        bgGrad.addColorStop(1, '#E2E8F0');
      } else if (isPhase) {
        bgGrad.addColorStop(0, '#1C242E');
        bgGrad.addColorStop(1, '#121820');
      } else {
        bgGrad.addColorStop(0, '#0B1220');
        bgGrad.addColorStop(1, '#060A12');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(originX, originY, drawW, drawH);

      // 1. Reaction-Diffusion Spatial Heatmaps (offscreen ImageData upscaled smoothly)
      if (st.overlays.nutrient || st.overlays.toxin || engine.fields.heatSpot.some((h) => h > 0.4)) {
        const { cols, rows, nutrient, toxin, heatSpot } = engine.fields;
        if (offscreen.width !== cols || offscreen.height !== rows) {
          offscreen.width = cols;
          offscreen.height = rows;
        }
        const octx = offscreen.getContext('2d');
        if (octx) {
          const img = octx.createImageData(cols, rows);
          const data = img.data;
          for (let i = 0; i < cols * rows; i++) {
            let r = 0;
            let g = 0;
            let b = 0;
            let a = 0;
            if (st.overlays.nutrient) {
              const nv = Math.min(1, nutrient[i] / 14);
              if (nv > 0.015) {
                r += 16 * nv;
                g += (isBright ? 155 : 185) * nv;
                b += (isBright ? 115 : 138) * nv;
                a += nv * (isBright ? 88 : 96);
              }
            }
            if (st.overlays.toxin) {
              const tv = Math.min(1, toxin[i] / 8);
              if (tv > 0.02) {
                r += 245 * tv;
                g += 135 * tv;
                b += 35 * tv;
                a += tv * (isBright ? 115 : 128);
              }
            }
            const hv = Math.min(1, (heatSpot[i] || 0) / 28);
            if (hv > 0.03) {
              r += 244 * hv;
              g += 63 * hv;
              b += 94 * hv;
              a += hv * 140;
            }
            const p = i * 4;
            data[p] = Math.min(255, Math.round(r));
            data[p + 1] = Math.min(255, Math.round(g));
            data[p + 2] = Math.min(255, Math.round(b));
            data[p + 3] = Math.min(200, Math.round(a));
          }
          octx.putImageData(img, 0, 0);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(offscreen, originX, originY, drawW, drawH);
        }
      }

      // 2. Micrometer Scale Grid
      if (st.overlays.grid) {
        ctx.strokeStyle = isBright ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.075)';
        ctx.lineWidth = 1;
        const stepUm = engine.env.widthUm > 420 ? 50 : 25;
        ctx.beginPath();
        for (let gx = stepUm; gx < engine.env.widthUm; gx += stepUm) {
          const sx = originX + gx * scale;
          ctx.moveTo(sx, originY);
          ctx.lineTo(sx, originY + drawH);
        }
        for (let gy = stepUm; gy < engine.env.heightUm; gy += stepUm) {
          const sy = originY + gy * scale;
          ctx.moveTo(originX, sy);
          ctx.lineTo(originX + drawW, sy);
        }
        ctx.stroke();
      }

      // 3. Fluid Flow Vectors
      if (st.overlays.flow) {
        const gFx = Math.cos(engine.env.flowAngleRad) * engine.env.flowSpeedUmS;
        const gFy = Math.sin(engine.env.flowAngleRad) * engine.env.flowSpeedUmS;
        ctx.strokeStyle = isBright ? 'rgba(2, 132, 199, 0.45)' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.1;
        const { cols, rows, flowVx, flowVy } = engine.fields;
        for (let r = 2; r < rows; r += 3) {
          for (let c = 2; c < cols; c += 3) {
            const idx = r * cols + c;
            const vx = gFx + flowVx[idx];
            const vy = gFy + flowVy[idx];
            const mag = Math.hypot(vx, vy);
            if (mag < 0.15) continue;
            const sx = originX + ((c + 0.5) / cols) * drawW;
            const sy = originY + ((r + 0.5) / rows) * drawH;
            const len = Math.min(18, 4 + mag * 1.6);
            const ux = (vx / mag) * len;
            const uy = (vy / mag) * len;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + ux, sy + uy);
            ctx.stroke();
          }
        }
      }

      // 4. Chemotactic Motion Trails
      if (st.overlays.trails) {
        ctx.lineWidth = 1;
        for (const c of engine.cells) {
          if (c.trail.length < 2) continue;
          const sp = engine.getSpecies(c.speciesId);
          if (!sp) continue;
          ctx.strokeStyle = sp.color;
          ctx.globalAlpha = isBright ? 0.32 : 0.25;
          ctx.beginPath();
          for (let k = 0; k < c.trail.length; k++) {
            const pt = c.trail[k];
            const sx = originX + pt.x * scale;
            const sy = originY + pt.y * scale;
            if (k === 0) ctx.moveTo(sx, sy);
            else if (Math.hypot(pt.x - c.trail[k - 1].x, pt.y - c.trail[k - 1].y) < 30) {
              ctx.lineTo(sx, sy);
            } else {
              ctx.moveTo(sx, sy);
            }
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 5. Render Single-Celled Organisms
      for (const cell of engine.cells) {
        const sp = engine.getSpecies(cell.speciesId);
        if (!sp) continue;
        drawOrganism(
          ctx,
          cell,
          sp,
          originX + cell.x * scale,
          originY + cell.y * scale,
          scale,
          st.optics,
          cell.id === st.selectedCellId
        );
      }

      // 6. Combat, Lysis, Division, & Mutation Optical Events
      if (st.overlays.events) {
        for (const ev of engine.combatEvents) {
          const p = ev.age / ev.maxAge;
          const sx = originX + ev.x * scale;
          const sy = originY + ev.y * scale;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p);

          if (ev.type === 't6ss' && ev.targetX !== undefined && ev.targetY !== undefined) {
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2.2 * (1 - p);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(originX + ev.targetX * scale, originY + ev.targetY * scale);
            ctx.stroke();
          } else if (ev.type === 'phagocytosis') {
            ctx.strokeStyle = ev.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, (4 + p * 18) * Math.max(0.7, scale * 0.4), 0, Math.PI * 2);
            ctx.stroke();
          } else if (ev.type === 'mutation') {
            ctx.strokeStyle = '#A78BFA';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.arc(sx, sy, 6 + p * 16, 0, Math.PI * 2);
            ctx.stroke();
          } else if (ev.type === 'lysis') {
            ctx.strokeStyle = ev.color;
            ctx.lineWidth = 1.4;
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * Math.PI * 2 + ev.id;
              ctx.beginPath();
              ctx.moveTo(sx + Math.cos(a) * (2 + p * 6), sy + Math.sin(a) * (2 + p * 6));
              ctx.lineTo(sx + Math.cos(a) * (5 + p * 11), sy + Math.sin(a) * (5 + p * 11));
              ctx.stroke();
            }
          } else {
            ctx.strokeStyle = ev.color;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(sx, sy, 3 + p * 10, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 7. Ambient UV-C wash when global UV > 0
      if (engine.env.uvFlux > 0.1) {
        ctx.fillStyle = `rgba(139, 92, 246, ${Math.min(0.16, engine.env.uvFlux * 0.016)})`;
        ctx.fillRect(originX, originY, drawW, drawH);
      }

      // 8. Active Pointer Tool Brush Ring
      if (ptr.inside && st.activeTool !== 'inspect') {
        const bx = originX + ptr.xUm * scale;
        const by = originY + ptr.yUm * scale;
        const rPx = st.brushRadius * scale * (st.activeTool === 'vortex' ? 1.4 : 1);
        const toolColor: Record<GodTool, string> = {
          inspect: '#38BDF8',
          feed: '#10B981',
          spawn: '#38BDF8',
          toxin: '#F59E0B',
          heat: '#F43F5E',
          uv: '#A78BFA',
          vortex: '#22D3EE',
          lyse: '#EF4444',
        };
        ctx.save();
        ctx.strokeStyle = toolColor[st.activeTool];
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(8, rPx), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end chamber clip

      // Crisp Chamber Frame Border distinguishing boundary topology
      ctx.save();
      if (engine.env.boundary === 'periodic') {
        ctx.strokeStyle = isBright ? '#0284C7' : '#0EA5E9';
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 1.5;
      } else if (engine.env.boundary === 'agar') {
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = isBright ? '#64748B' : '#334155';
        ctx.lineWidth = 1.5;
      }
      ctx.strokeRect(originX, originY, drawW, drawH);
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [engineRef, frameVersion, scaleInfo.px]);

  // Helper converting client pointer coordinates into chamber micrometers
  const pointerToUm = (clientX: number, clientY: number) => {
    const container = containerRef.current;
    if (!container) return { xUm: 0, yUm: 0, inside: false, screenX: 0, screenY: 0 };
    const engine = engineRef.current;
    const rect = container.getBoundingClientRect();
    const cssW = rect.width;
    const cssH = rect.height;
    const pad = 10;
    const scale = Math.min(Math.max(80, cssW - pad * 2) / engine.env.widthUm, Math.max(80, cssH - pad * 2) / engine.env.heightUm);
    const drawW = engine.env.widthUm * scale;
    const drawH = engine.env.heightUm * scale;
    const originX = (cssW - drawW) * 0.5;
    const originY = (cssH - drawH) * 0.5;

    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const xUm = (sx - originX) / scale;
    const yUm = (sy - originY) / scale;
    const inside = xUm >= 0 && xUm <= engine.env.widthUm && yUm >= 0 && yUm <= engine.env.heightUm;
    return { xUm, yUm, inside, screenX: sx, screenY: sy };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = pointerToUm(e.clientX, e.clientY);
    if (!pos.inside) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = {
      down: true,
      xUm: pos.xUm,
      yUm: pos.yUm,
      lastXUm: pos.xUm,
      lastYUm: pos.yUm,
      screenX: pos.screenX,
      screenY: pos.screenY,
      inside: true,
    };

    const engine = engineRef.current;
    if (activeTool === 'inspect') {
      let closest: Cell | null = null;
      let bestDist = 18;
      for (const c of engine.cells) {
        const d = Math.hypot(c.x - pos.xUm, c.y - pos.yUm);
        if (d < Math.max(c.radius * 2.1, 8) && d < bestDist) {
          bestDist = d;
          closest = c;
        }
      }
      onSelectCell(closest ? closest.id : null);
    } else if (activeTool === 'feed') {
      engine.feedAt(pos.xUm, pos.yUm, brushRadius, 6.2);
      onMutated();
    } else if (activeTool === 'toxin') {
      engine.toxinAt(pos.xUm, pos.yUm, brushRadius, 4.8);
      onMutated();
    } else if (activeTool === 'heat') {
      engine.heatAt(pos.xUm, pos.yUm, brushRadius * 1.2, 18);
      onMutated();
    } else if (activeTool === 'uv') {
      engine.uvAt(pos.xUm, pos.yUm, brushRadius * 1.15, 0.3);
      onMutated();
    } else if (activeTool === 'spawn') {
      engine.spawnAt(spawnSpeciesId, pos.xUm, pos.yUm, 3, Math.min(14, brushRadius * 0.55));
      onMutated();
    } else if (activeTool === 'lyse') {
      engine.lyseAt(pos.xUm, pos.yUm, brushRadius * 0.9);
      onMutated();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = pointerToUm(e.clientX, e.clientY);
    pointerRef.current.xUm = pos.xUm;
    pointerRef.current.yUm = pos.yUm;
    pointerRef.current.screenX = pos.screenX;
    pointerRef.current.screenY = pos.screenY;
    pointerRef.current.inside = pos.inside;
    if (!pos.inside) setHoverInfo(null);
  };

  const handlePointerUp = () => {
    pointerRef.current.down = false;
  };

  const isBright = optics === 'brightfield';

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-[340px] w-full overflow-hidden rounded-lg border border-slate-800 bg-[#05080E] select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="microscope-canvas"
        aria-label="Interactive microscopy simulation chamber"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          pointerRef.current.down = false;
          pointerRef.current.inside = false;
          setHoverInfo(null);
        }}
        className={`block w-full h-full touch-none ${activeTool === 'inspect' ? 'cursor-crosshair' : 'cursor-none'}`}
      />

      {/* Scale Bar (Bottom-Right) */}
      <div
        className={`pointer-events-none absolute bottom-3 right-4 flex flex-col items-end gap-1 ${
          isBright ? 'text-slate-800' : 'text-slate-300'
        }`}
      >
        <span className="font-mono text-[11px] tabular-nums">{scaleInfo.um} μm</span>
        <div
          className={`h-[2px] ${isBright ? 'bg-slate-800' : 'bg-slate-200'}`}
          style={{ width: `${scaleInfo.px}px` }}
        />
      </div>

      {/* Live Optical Probe Coordinates (Bottom-Left) */}
      {hoverInfo && (
        <div
          className={`pointer-events-none absolute bottom-3 left-4 flex flex-wrap items-center gap-x-3 gap-y-0.5 px-2.5 py-1 rounded text-[11px] font-mono tabular-nums ${
            isBright
              ? 'bg-white/85 text-slate-800 border border-slate-300/80'
              : 'bg-[#0B1220]/85 text-slate-300 border border-slate-700/70'
          }`}
        >
          <span>
            {hoverInfo.xUm.toFixed(0)}, {hoverInfo.yUm.toFixed(0)} μm
          </span>
          <span className="opacity-40">·</span>
          <span className={isBright ? 'text-emerald-700' : 'text-emerald-400'}>
            Glc {hoverInfo.nutrient.toFixed(1)} mM
          </span>
          {hoverInfo.toxin > 0.1 && (
            <>
              <span className="opacity-40">·</span>
              <span className={isBright ? 'text-amber-700' : 'text-amber-400'}>
                Tox {hoverInfo.toxin.toFixed(1)} mM
              </span>
            </>
          )}
          <span className="opacity-40">·</span>
          <span>{hoverInfo.tempC.toFixed(1)}°C</span>
        </div>
      )}

      {/* Chamber Topology Label (Top-Left subtle unboxed metadata) */}
      <div
        className={`pointer-events-none absolute top-3 left-4 flex items-center gap-2 text-[11px] font-mono tabular-nums ${
          isBright ? 'text-slate-600' : 'text-slate-400'
        }`}
      >
        <span>
          {engineRef.current.env.widthUm} × {engineRef.current.env.heightUm} μm
        </span>
        <span aria-hidden="true">·</span>
        <span className="capitalize">{engineRef.current.env.boundary}</span>
      </div>

      {/* Live Medium Summary (Top-Right unboxed metadata) */}
      <div
        className={`pointer-events-none absolute top-3 right-4 hidden sm:flex items-center gap-2 text-[11px] font-mono tabular-nums ${
          isBright ? 'text-slate-600' : 'text-slate-400'
        }`}
      >
        <span>{engineRef.current.env.temperatureC.toFixed(1)}°C</span>
        <span aria-hidden="true">·</span>
        <span>pH {engineRef.current.env.ph.toFixed(1)}</span>
        <span aria-hidden="true">·</span>
        <span>O₂ {engineRef.current.env.oxygenPct.toFixed(0)}%</span>
        {engineRef.current.env.antibioticUgMl > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className={isBright ? 'text-rose-700' : 'text-rose-400'}>
              AB {engineRef.current.env.antibioticUgMl.toFixed(0)} μg/mL
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function drawOrganism(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  sp: SpeciesDef,
  sx: number,
  sy: number,
  scale: number,
  optics: OpticsMode,
  isSelected: boolean
) {
  const r = Math.max(2.6, cell.radius * scale);
  const isBright = optics === 'brightfield';
  const isPhase = optics === 'phase';

  ctx.save();
  ctx.translate(sx, sy);

  // Selected reticle
  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = isBright ? '#0284C7' : '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(cell.angle);

  const adderProgress = Math.min(1, cell.addedMass / Math.max(0.2, cell.birthMass * sp.adderDeltaFraction));
  const strokeCol = cell.flashTimer > 0 ? '#FFFFFF' : isPhase ? '#CBD5E1' : sp.color;
  const fillAlpha = isBright ? 0.52 : isPhase ? 0.25 : 0.28 + Math.min(0.24, cell.energy * 0.16);

  // Phase-contrast outer halo
  if (isPhase) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (sp.morphology === 'bacillus') {
    // Flagella wave
    const wave = Math.sin(cell.swimPhase);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, 0);
    ctx.quadraticCurveTo(-r * 1.8, wave * r * 0.7, -r * 2.5, -wave * r * 0.45);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Rod elongation as cell grows toward Adder fission
    const halfLen = r * (0.95 + adderProgress * 0.42);
    const halfW = r * 0.58;
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = fillAlpha;
    drawCapsule(ctx, halfLen, halfW);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(1.1, r * 0.14);
    drawCapsule(ctx, halfLen, halfW);
    ctx.stroke();

    // Septum constriction hint near division
    if (adderProgress > 0.78) {
      ctx.strokeStyle = sp.accentColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -halfW * 0.85);
      ctx.lineTo(0, halfW * 0.85);
      ctx.stroke();
    }
  } else if (sp.morphology === 'flagellate') {
    const wave = Math.sin(cell.swimPhase * 1.4);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, 0);
    ctx.bezierCurveTo(-r * 1.6, wave * r * 0.9, -r * 2.2, -wave * r * 0.8, -r * 2.8, wave * r * 0.35);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = sp.color;
    ctx.globalAlpha = fillAlpha;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Subtle T6SS tip glint
    if (sp.warfare === 't6ss' || sp.warfare === 'hybrid') {
      ctx.fillStyle = sp.accentColor;
      ctx.beginPath();
      ctx.arc(r * 1.05, 0, Math.max(1.2, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.morphology === 'ciliate') {
    // Oscillating cilia halo
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    const ciliaCount = 14;
    ctx.beginPath();
    for (let k = 0; k < ciliaCount; k++) {
      const a = (k / ciliaCount) * Math.PI * 2;
      const beat = Math.sin(cell.swimPhase * 1.5 + k * 0.9) * 1.6;
      const rx = Math.cos(a) * r * 1.22;
      const ry = Math.sin(a) * r * 0.72;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a + beat * 0.15) * (r * 0.28), ry + Math.sin(a + beat * 0.15) * (r * 0.28));
    }
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = sp.color;
    ctx.globalAlpha = fillAlpha;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.22, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Macronucleus
    ctx.fillStyle = sp.accentColor;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, 0, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Food vacuole when recently fed
    if (cell.vacuoleTimer > 0) {
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(r * 0.36, r * 0.16, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (sp.morphology === 'amoeba') {
    const lobes = 7;
    ctx.beginPath();
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const wob =
        1 +
        0.19 * Math.sin(a * 3 + cell.swimPhase * 0.55) +
        0.12 * Math.cos(a * lobes - cell.swimPhase * 0.35 + cell.id);
      const px = Math.cos(a) * r * wob;
      const py = Math.sin(a) * r * wob;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = fillAlpha * 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Nucleus & vacuoles
    ctx.fillStyle = sp.accentColor;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    if (cell.vacuoleTimer > 0) {
      ctx.fillStyle = '#FBBF24';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.2, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (sp.morphology === 'tetrad') {
    const sr = r * 0.52;
    const offsets = [
      [-sr * 0.65, -sr * 0.65],
      [sr * 0.65, -sr * 0.65],
      [-sr * 0.65, sr * 0.65],
      [sr * 0.65, sr * 0.65],
    ];
    for (const [ox, oy] of offsets) {
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = fillAlpha + 0.1;
      ctx.beginPath();
      ctx.arc(ox, oy, sr * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    // Armored S-layer ring
    ctx.strokeStyle = sp.accentColor;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (sp.morphology === 'spirillum') {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = Math.max(2, r * 0.52);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const len = r * 1.3;
    for (let k = -6; k <= 6; k++) {
      const t = k / 6;
      const px = t * len;
      const py = Math.sin(t * Math.PI * 2 + cell.swimPhase * 0.8) * r * 0.45;
      if (k === -6) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    // Coccus (cyanobacteria / spherical cell)
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = fillAlpha;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    // Inner thylakoid ring
    if (sp.guild === 'phototroph') {
      ctx.strokeStyle = sp.accentColor;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Subtle low-health indicator ring when critically damaged
  if (cell.health < 0.45) {
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2 * Math.max(0.08, cell.health));
    ctx.stroke();
  }

  ctx.restore();
}

function drawCapsule(ctx: CanvasRenderingContext2D, halfLen: number, halfW: number) {
  ctx.beginPath();
  ctx.moveTo(-halfLen + halfW, -halfW);
  ctx.lineTo(halfLen - halfW, -halfW);
  ctx.arc(halfLen - halfW, 0, halfW, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(-halfLen + halfW, halfW);
  ctx.arc(-halfLen + halfW, 0, halfW, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath();
}
