import React, { useEffect, useRef, useState } from 'react';
import { decodeBase64, decodeAudioData } from '../services/audioUtils';

interface ResultViewProps {
  audioBase64: string;
  onReset: () => void;
  script: string;
}

export const ResultView: React.FC<ResultViewProps> = ({ audioBase64, onReset, script }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0); // Track where we paused
  const animationFrameRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize Audio Context and Decode Data
  useEffect(() => {
    const initAudio = async () => {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        audioContextRef.current = ctx;

        const rawBytes = decodeBase64(audioBase64);
        const buffer = await decodeAudioData(rawBytes, ctx);
        
        setAudioBuffer(buffer);
        setDuration(buffer.duration);
        
        // Initial draw
        drawWaveform(buffer, 0);
      } catch (err) {
        console.error("Error initializing audio:", err);
      }
    };

    initAudio();

    return () => {
      stopAudio();
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    };
  }, [audioBase64]);

  const drawWaveform = (buffer: AudioBuffer, playedPercentage: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    const rawData = buffer.getChannelData(0); // Mono is fine for vis
    const totalBars = 80; // Increased resolution
    const step = Math.ceil(rawData.length / totalBars);
    const amp = height / 2;
    
    const barWidth = (width / totalBars) - 2;
    
    // Draw Bars
    for (let i = 0; i < totalBars; i++) {
        let min = 1.0;
        let max = -1.0;
        
        // Simple downsampling: Find min/max in the chunk
        for (let j = 0; j < step; j++) {
            const datum = rawData[(i * step) + j];
            if (datum < min) min = datum;
            if (datum > max) max = datum;
        }
        
        // Sanity check for silence
        if (max < min) { max = 0; min = 0; }
        
        // Calculate visual height. Ensure minimum visibility.
        const val = Math.max((max - min) * amp, 3); 
        
        const x = i * (width / totalBars);
        const barHeight = val;
        const y = (height - barHeight) / 2;
        
        // Determine color based on playback progress
        const barProgress = i / totalBars;
        const isPlayed = barProgress < playedPercentage;
        
        ctx.fillStyle = isPlayed ? '#818cf8' : '#334155'; // Indigo-400 vs Slate-700
        
        // Add a slight glow to played bars
        if (isPlayed) {
          ctx.shadowBlur = 0;
          ctx.shadowColor = 'transparent';
        }

        // Draw rounded rect
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 4);
        ctx.fill();
    }

    // Draw Playhead Indicator
    if (playedPercentage >= 0 && playedPercentage <= 1) {
      const playheadX = width * playedPercentage;
      
      // Glow effect for the playhead
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#a5b4fc'; // Light indigo glow
      
      // Draw Line
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(playheadX, 0, 2, height);
      
      // Reset shadow for next frame
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
    }
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
      sourceNodeRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    setIsPlaying(false);
  };

  const playAudio = () => {
    if (!audioContextRef.current || !audioBuffer) return;

    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    
    // Resume from pausedAt or 0
    const offset = pausedAtRef.current;
    startTimeRef.current = audioContextRef.current.currentTime - offset;

    source.start(0, offset);
    sourceNodeRef.current = source;
    setIsPlaying(true);

    source.onended = () => {
        // We can't rely solely on onended because it fires on .stop() too.
        // We check the currentTime in the animation loop usually, but for resetting:
        const currentTime = audioContextRef.current?.currentTime || 0;
        const elapsed = currentTime - startTimeRef.current;
        
        // Small buffer to ensure we reached the end visually
        if (elapsed >= duration - 0.1) { 
             setIsPlaying(false);
             pausedAtRef.current = 0;
             drawWaveform(audioBuffer, 0);
        }
    };

    const animate = () => {
      if (!audioContextRef.current) return;
      
      const elapsed = audioContextRef.current.currentTime - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      
      drawWaveform(audioBuffer, progress);
      
      if (progress < 1 && isPlaying) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else if (progress >= 1) {
        setIsPlaying(false);
        pausedAtRef.current = 0;
        drawWaveform(audioBuffer, 1); // Draw full state briefly before reset or leave it
        setTimeout(() => drawWaveform(audioBuffer, 0), 500); // Reset visual after complete
      }
    };
    
    animationFrameRef.current = requestAnimationFrame(animate);
  };

  const pauseAudio = () => {
    if (!audioContextRef.current) return;
    
    // Calculate where we paused
    const elapsed = audioContextRef.current.currentTime - startTimeRef.current;
    pausedAtRef.current = elapsed;
    
    stopAudio();
    
    // Keep the waveform at the paused state
    if (audioBuffer) {
        drawWaveform(audioBuffer, elapsed / duration);
    }
  };

  const togglePlayback = () => {
    if (isPlaying) {
      pauseAudio();
    } else {
      playAudio();
    }
  };

  const handleDownload = () => {
    if (!audioBuffer) return;
    
    const buffer = audioBuffer;
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const outBuffer = new ArrayBuffer(length);
    const view = new DataView(outBuffer);
    const channels = [];
    let i;
    let sample;
    let offset = 0;
    let pos = 0;

    // write WAVE header (standard 16-bit PCM)
    setUint32(0x46464952);                         // "RIFF"
    setUint32(length - 8);                         // file length - 8
    setUint32(0x45564157);                         // "WAVE"

    setUint32(0x20746d66);                         // "fmt " chunk
    setUint32(16);                                 // length = 16
    setUint16(1);                                  // PCM (uncompressed)
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan);  // avg. bytes/sec
    setUint16(numOfChan * 2);                      // block-align
    setUint16(16);                                 // 16-bit

    setUint32(0x61746164);                         // "data" - chunk
    setUint32(length - pos - 4);                   // chunk length

    for(i = 0; i < buffer.numberOfChannels; i++)
      channels.push(buffer.getChannelData(i));

    while(pos < buffer.length) {
      for(i = 0; i < numOfChan; i++) {
        sample = Math.max(-1, Math.min(1, channels[i][pos]));
        sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767)|0;
        view.setInt16(44 + offset, sample, true);
        offset += 2;
      }
      pos++;
    }

    function setUint16(data: number) { view.setUint16(pos, data, true); pos += 2; }
    function setUint32(data: number) { view.setUint32(pos, data, true); pos += 4; }

    const blob = new Blob([outBuffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cloned_voice.wav";
    link.click();
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  return (
    <div className="w-full max-w-2xl mx-auto mt-8 animate-fade-in text-center">
      <div className="bg-slate-800/50 rounded-2xl p-8 border border-slate-700 shadow-xl backdrop-blur-sm">
        <h2 className="text-2xl font-bold text-white mb-2">Voice Successfully Cloned</h2>
        <p className="text-slate-400 mb-8">Generated using Gemini 2.5 Flash TTS</p>

        <div className="flex flex-col items-center justify-center">
            {/* Play Button */}
            <div className="relative w-20 h-20 mb-6">
                <div className={`absolute inset-0 rounded-full bg-indigo-500/20 blur-xl transition-all duration-300 ${isPlaying ? 'animate-pulse scale-110' : ''}`}></div>
                <button 
                    onClick={togglePlayback}
                    className="relative w-full h-full bg-indigo-600 rounded-full flex items-center justify-center text-white hover:bg-indigo-500 transition-colors z-10 shadow-lg shadow-indigo-500/40"
                >
                    {isPlaying ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 ml-1" viewBox="0 0 20 20" fill="currentColor">
                             <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                        </svg>
                    )}
                </button>
            </div>

            {/* Waveform Canvas */}
            <div className="w-full bg-slate-900/50 rounded-xl p-4 border border-slate-700/50 mb-2 shadow-inner relative group">
                 <canvas 
                    ref={canvasRef} 
                    width={500} 
                    height={80} 
                    className="w-full h-20 cursor-pointer"
                    onClick={(e) => {
                        // Click to seek functionality
                        if (!audioBuffer || !canvasRef.current) return;
                        const rect = canvasRef.current.getBoundingClientRect();
                        const x = e.clientX - rect.left;
                        const pct = Math.max(0, Math.min(1, x / rect.width));
                        pausedAtRef.current = pct * duration;
                        stopAudio(); // Stop if playing
                        drawWaveform(audioBuffer, pct); // Update visual
                    }}
                 />
                 
                 <div className="flex justify-between mt-2 text-xs text-slate-500 font-mono px-1">
                    <span>{isPlaying && audioContextRef.current 
                        ? formatTime(audioContextRef.current.currentTime - startTimeRef.current) 
                        : formatTime(pausedAtRef.current)}</span>
                    <span>{formatTime(duration)}</span>
                </div>
            </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-8">
            <button 
                onClick={handleDownload}
                className="flex items-center justify-center px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors font-medium"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download WAV
            </button>
            <button 
                onClick={onReset}
                className="flex items-center justify-center px-4 py-3 border border-slate-600 hover:border-slate-400 text-slate-300 hover:text-white rounded-lg transition-colors font-medium"
            >
                Create New
            </button>
        </div>
        
        <div className="mt-8 pt-6 border-t border-slate-700/50">
            <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Script</p>
            <p className="text-slate-300 italic text-sm leading-relaxed max-h-32 overflow-y-auto">"{script}"</p>
        </div>
      </div>
    </div>
  );
};