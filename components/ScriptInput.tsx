import React, { useState, useEffect } from 'react';
import { ReferenceMedia } from '../types';
import { detectLanguage } from '../services/audioUtils';

interface ScriptInputProps {
  referenceMedia: ReferenceMedia;
  onSubmit: (script: string) => void;
  onBack: () => void;
}

export const ScriptInput: React.FC<ScriptInputProps> = ({ referenceMedia, onSubmit, onBack }) => {
  const [script, setScript] = useState('');
  const [detectedLang, setDetectedLang] = useState<'Urdu' | 'English' | 'Other'>('Other');

  useEffect(() => {
    if (script.trim()) {
      setDetectedLang(detectLanguage(script));
    } else {
      setDetectedLang('Other');
    }
  }, [script]);

  const handleSubmit = () => {
    if (script.trim().length > 0) {
      onSubmit(script);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto mt-8 animate-fade-in">
      <div className="flex items-center space-x-4 mb-6 p-4 bg-slate-800 rounded-lg border border-slate-700">
        <div className="w-10 h-10 bg-indigo-900 rounded-full flex items-center justify-center text-indigo-300">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="text-sm text-slate-400">Reference File</p>
          <p className="text-white font-medium truncate">{referenceMedia.file.name}</p>
        </div>
        <button 
          onClick={onBack}
          className="text-xs text-slate-400 hover:text-white underline"
        >
          Change
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-end mb-2">
           <label className="block text-slate-300 font-medium">
            Enter text to generate
          </label>
          {script.trim().length > 0 && (
            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
              detectedLang === 'Urdu' ? 'bg-green-500/20 text-green-400' : 
              detectedLang === 'English' ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-600/20 text-slate-400'
            }`}>
              Detected: {detectedLang}
            </span>
          )}
        </div>
       
        <textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder="e.g. Aaj yeh mera pehla din hai vlogging ka... or Hello everyone, this is my new AI voice."
          className="w-full h-48 bg-slate-900 border border-slate-700 rounded-xl p-4 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none text-lg leading-relaxed"
          dir={detectedLang === 'Urdu' ? 'rtl' : 'ltr'}
        />

        <div className="flex justify-between items-center pt-4">
          <p className="text-slate-500 text-sm">
            {script.length} characters
          </p>
          <button
            onClick={handleSubmit}
            disabled={script.trim().length === 0}
            className={`
              px-8 py-3 rounded-full font-bold text-white transition-all duration-300 flex items-center
              ${script.trim().length > 0 
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:shadow-lg hover:shadow-indigo-500/30 transform hover:-translate-y-0.5' 
                : 'bg-slate-700 cursor-not-allowed text-slate-400'
              }
            `}
          >
            <span>Clone Voice</span>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};