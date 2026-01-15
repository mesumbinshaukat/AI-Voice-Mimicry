import React, { useState } from 'react';
import { AppStep, ReferenceMedia } from './types';
import { StepIndicator } from './components/StepIndicator';
import { FileUpload } from './components/FileUpload';
import { ScriptInput } from './components/ScriptInput';
import { ResultView } from './components/ResultView';
import { generateClonedSpeech } from './services/geminiService';

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.UPLOAD);
  const [referenceMedia, setReferenceMedia] = useState<ReferenceMedia | null>(null);
  const [script, setScript] = useState<string>('');
  const [generatedAudioBase64, setGeneratedAudioBase64] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = (media: ReferenceMedia) => {
    setReferenceMedia(media);
    setCurrentStep(AppStep.SCRIPT);
  };

  const handleScriptSubmit = async (scriptText: string) => {
    if (!referenceMedia) return;

    setScript(scriptText);
    setCurrentStep(AppStep.PROCESSING);
    setError(null);

    try {
      const audioBase64 = await generateClonedSpeech(referenceMedia, scriptText);
      if (audioBase64) {
        setGeneratedAudioBase64(audioBase64);
        setCurrentStep(AppStep.RESULT);
      } else {
        throw new Error("No audio returned from API");
      }
    } catch (err: any) {
      if (err.message === "AI_LIMIT_REACHED") {
        // Handle Browser Fallback
        handleBrowserSpeech(scriptText);
      } else {
        console.error(err);
        setError(err.message || "An unexpected error occurred during voice cloning.");
        setCurrentStep(AppStep.SCRIPT);
      }
    }
  };

  const handleBrowserSpeech = (text: string) => {
    setError("⚠️ Note: AI quotas reached. Using local browser voice as a professional fallback.");

    // Simple Web Speech API Implementation
    const utterance = new SpeechSynthesisUtterance(text);

    // Try to find a voice that matches the language
    const voices = window.speechSynthesis.getVoices();
    const isUrdu = /[\u0600-\u06FF]/.test(text) || text.toLowerCase().includes('mein') || text.toLowerCase().includes('apko');

    if (isUrdu) {
      // Try to find Urdu or Hindi voice as fallback
      const urduVoice = voices.find(v => v.lang.includes('ur') || v.lang.includes('hi'));
      if (urduVoice) utterance.voice = urduVoice;
      utterance.pitch = 0.9;
      utterance.rate = 0.95;
    } else {
      const engVoice = voices.find(v => v.lang.includes('en'));
      if (engVoice) utterance.voice = engVoice;
    }

    window.speechSynthesis.speak(utterance);

    // We don't have base64, so we just stay on the SCRIPT step but show the notification
    // or we could show a "Playing Local Speech" state.
    setCurrentStep(AppStep.SCRIPT);
  };

  const resetApp = () => {
    setReferenceMedia(null);
    setScript('');
    setGeneratedAudioBase64(null);
    setCurrentStep(AppStep.UPLOAD);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200">
      {/* Background gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-900/20 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-900/20 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 mb-4 tracking-tight">
            Mimicry AI
          </h1>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">
            Upload a voice sample and generate realistic speech in English or Urdu using advanced AI voice cloning.
          </p>
        </div>

        {/* Progress */}
        <StepIndicator currentStep={currentStep} />

        {/* Content Area */}
        <div className="min-h-[400px] flex flex-col items-center justify-start">

          {error && (
            <div className="w-full max-w-2xl bg-red-500/10 border border-red-500/50 text-red-300 p-4 rounded-lg mb-6 flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-3 mt-0.5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {currentStep === AppStep.UPLOAD && (
            <FileUpload onFileSelected={handleFileSelected} />
          )}

          {currentStep === AppStep.SCRIPT && referenceMedia && (
            <ScriptInput
              referenceMedia={referenceMedia}
              onSubmit={handleScriptSubmit}
              onBack={() => setCurrentStep(AppStep.UPLOAD)}
            />
          )}

          {currentStep === AppStep.PROCESSING && (
            <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
              <div className="relative w-24 h-24 mb-8">
                <div className="absolute inset-0 border-4 border-indigo-500/30 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Generating Voice...</h3>
              <p className="text-slate-400 text-center max-w-md">
                Analyzing original audio and synthesizing speech patterns.
              </p>
            </div>
          )}

          {currentStep === AppStep.RESULT && generatedAudioBase64 && (
            <ResultView
              audioBase64={generatedAudioBase64}
              onReset={resetApp}
              script={script}
            />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="fixed bottom-4 w-full text-center text-slate-600 text-xs z-10 pointer-events-none">
        Powered by Gemini 2.0 Flash Exp (Auto-Fallback Enabled)
      </div>
    </div>
  );
};

export default App;