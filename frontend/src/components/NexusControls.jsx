import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { Activity, Volume2 } from 'lucide-react';

export default function NexusControls({ volume, setVolume }) {
  const dialVolRef = useRef(null);
  const canvasRef = useRef(null);
  const dialInstanceRef = useRef(null);

  useEffect(() => {
    let dialInstance = null;

    import('nexusui').then((nexusModule) => {
      const Nexus = nexusModule.default || nexusModule;
      if (!Nexus || !dialVolRef.current) return;

      dialVolRef.current.innerHTML = '';

      Nexus.colors.accent = '#f59e0b';
      Nexus.colors.fill = '#1e293b';
      Nexus.colors.white = '#f8fafc';

      dialInstance = new Nexus.Dial(dialVolRef.current, {
        size: [52, 52],
        interaction: 'vertical',
        mode: 'relative',
        min: 0,
        max: 1,
        step: 0.01,
        value: volume
      });

      dialInstance.colorize('accent', '#f59e0b');
      dialInstance.colorize('fill', '#1e293b');

      if (dialInstance.position) {
        dialInstance.position.sensitivity = 0.25;
      }

      dialInstance.on('change', (v) => {
        setVolume(v);
        soundEngine.setVolume(v);
      });

      dialInstanceRef.current = dialInstance;
    }).catch((err) => {
      console.error('NexusUI initialization error:', err);
    });

    return () => {
      if (dialInstanceRef.current && typeof dialInstanceRef.current.destroy === 'function') {
        dialInstanceRef.current.destroy();
      }
    };
  }, []);

  useEffect(() => {
    if (dialInstanceRef.current && typeof dialInstanceRef.current.value === 'number') {
      if (Math.abs(dialInstanceRef.current.value - volume) > 0.02) {
        dialInstanceRef.current.value = volume;
      }
    }
  }, [volume]);

  useEffect(() => {
    let animId;

    const renderWave = () => {
      animId = requestAnimationFrame(renderWave);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const values = soundEngine.getWaveform();
      const width = canvas.width;
      const height = canvas.height;

      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();

      const len = values && values.length > 0 ? values.length : 512;
      const sliceWidth = width / len;
      let x = 0;

      for (let i = 0; i < len; i++) {
        const v = values ? values[i] : 0;
        const y = ((v + 1) / 2) * height;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.stroke();
    };

    renderWave();
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="flex items-center gap-4 bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2 shadow-xl backdrop-blur-md">

      <div className="flex flex-col items-center">
        <div
          ref={dialVolRef}
          className="w-[52px] h-[52px] flex items-center justify-center cursor-pointer select-none"
          title="Przeciągnij w pionie, aby zmienić głośność"
        />
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 mt-0.5 flex items-center gap-1 select-none">
          <Volume2 className="w-3 h-3" /> Głośność {Math.round(volume * 100)}%
        </span>
      </div>

      <div className="flex flex-col items-center">
        <div className="flex items-center gap-1 text-[9px] font-mono text-slate-400 mb-1 select-none">
          <Activity className="w-2.5 h-2.5 text-amber-400 animate-pulse" />
          <span>OSCYLOSKOP</span>
        </div>
        <canvas
          ref={canvasRef}
          width={180}
          height={46}
          className="rounded border border-slate-800/80 bg-slate-950"
        />
      </div>
    </div>
  );
}
