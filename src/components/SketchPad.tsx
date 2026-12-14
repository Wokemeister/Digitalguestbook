import React, {useEffect, useRef, useState} from 'react';
import {Check, RotateCcw, Trash2} from 'lucide-react';

interface SketchPadProps {
  onAttach: (dataUrl: string) => Promise<void>;
  onCancel: () => void;
  busy: boolean;
}

const INK_COLORS = [
  {label: 'Ink', value: '#111113'},
  {label: 'Vermilion', value: '#E63E21'},
  {label: 'Cobalt', value: '#1D4ED8'},
  {label: 'Forest', value: '#15803D'},
];

export function SketchPad({onAttach, onCancel, busy}: SketchPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ink, setInk] = useState('#111113');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [hasStrokes, setHasStrokes] = useState(false);
  const isDrawingRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || busy) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    isDrawingRef.current = true;
    ctx.strokeStyle = ink;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || busy) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 20) {
      historyRef.current.shift();
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length <= 1) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyRef.current.pop();
    const previous = historyRef.current[historyRef.current.length - 1];
    if (previous) {
      ctx.putImageData(previous, 0, 0);
    }
    setHasStrokes(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setHasStrokes(false);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes || busy) return;
    let dataUrl = canvas.toDataURL('image/webp', 0.9);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/png');
    }
    await onAttach(dataUrl);
  };

  return (
    <div className="border border-black/10 rounded-xl bg-[#FCFBF8] p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {INK_COLORS.map((swatch) => (
            <button
              key={swatch.value}
              type="button"
              onClick={() => setInk(swatch.value)}
              aria-label={`Select ${swatch.label} ink`}
              className={`w-6 h-6 rounded-md border transition-transform ${
                ink === swatch.value
                  ? 'border-black scale-110 ring-2 ring-black/20'
                  : 'border-black/15 hover:scale-105'
              }`}
              style={{backgroundColor: swatch.value}}
            />
          ))}
          <span className="text-black/20 mx-1" aria-hidden="true">
            |
          </span>
          {[2, 4, 7].map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => setStrokeWidth(size)}
              className={`px-2 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                strokeWidth === size
                  ? 'bg-[#111113] text-white'
                  : 'text-[#5A5A62] hover:bg-black/5'
              }`}
            >
              {size}px
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyRef.current.length <= 1 || busy}
            className="p-1.5 rounded-md text-[#5A5A62] hover:text-[#111113] hover:bg-black/5 disabled:opacity-40 transition-colors"
            title="Undo stroke"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasStrokes || busy}
            className="p-1.5 rounded-md text-[#5A5A62] hover:text-[#E63E21] hover:bg-black/5 disabled:opacity-40 transition-colors"
            title="Clear canvas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={380}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-44 rounded-lg border border-black/10 bg-[#FCFBF8] touch-none cursor-crosshair"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#6B6B73]">Draw directly with mouse or touch</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-3 py-1.5 text-xs font-medium text-[#5A5A62] hover:text-[#111113] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!hasStrokes || busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111113] text-white rounded-lg hover:bg-[#27272B] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            {busy ? 'Attaching...' : 'Attach Sketch'}
          </button>
        </div>
      </div>
    </div>
  );
}
