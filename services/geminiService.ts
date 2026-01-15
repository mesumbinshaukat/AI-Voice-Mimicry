import { GoogleGenerativeAI } from "@google/generative-ai";
import { HfInference } from "@huggingface/inference";
import { ReferenceMedia } from "../types";
import { detectLanguage } from "./audioUtils";

// Model Names - 2026 Stable Lineup
const PRIMARY_MODEL = 'gemini-2.5-flash';
const SECONDARY_MODEL = 'gemini-2.5-pro';
const FALLBACK_MODEL_2_0 = 'gemini-2.0-flash-exp';
const FALLBACK_MODEL_1_5 = 'gemini-1.5-flash';

// Hugging Face Open Source Fallbacks
const HF_URDU_MODEL = 'facebook/mms-tts-urd';
const HF_ENGLISH_MODEL = 'facebook/mms-tts-eng';

export const generateClonedSpeech = async (
  referenceMedia: ReferenceMedia,
  script: string
): Promise<string | undefined> => {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_API_KEY;
  const hfToken = import.meta.env.VITE_HF_TOKEN;

  if (!geminiKey) {
    throw new Error("Gemini API Key is missing. Please add VITE_GEMINI_API_KEY to your .env file.");
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const detectedLang = detectLanguage(script);
  const isRomanUrdu = detectedLang === 'Roman Urdu';

  const systemInstruction = `
    You are a state-of-the-art Voice Cloning AI.
    TASK: Generate spoken audio of the provided text.
    
    REFERENCE ANALYSIS:
    - Analyze the input audio file provided.
    - Mimic the speaker's voice EXACTLY: match pitch, timbre, accent, speed, and emotional tone.
    - The output must be indistinguishable from the original speaker.
    
    LANGUAGE HANDLING:
    - Detected Language: ${detectedLang}.
    - ${isRomanUrdu ? "CRITICAL: The script is in Roman Urdu. You MUST speak this in a natural Urdu accent and pronunciation, NOT an English accent." : `Ensure native ${detectedLang} pronunciation.`}
    
    STYLE: Stay faithful to the speaker's energy and room acoustics.
  `;

  // Helper for Gemini Audio generation
  const tryGemini = async (modelName: string, config: any, useV1Beta: boolean = true) => {
    try {
      // Use v1beta only for experimental/preview features or specific multimodal models
      const model = genAI.getGenerativeModel({ model: modelName }, { apiVersion: useV1Beta ? 'v1beta' : 'v1' });
      const result = await model.generateContent({
        ...config,
        systemInstruction: systemInstruction
      });
      const audioPart = result.response.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
      return audioPart?.inlineData?.data;
    } catch (e: any) {
      console.warn(`Gemini (${modelName}) [${useV1Beta ? 'v1beta' : 'v1'}] failed:`, e.message);
      return null;
    }
  };

  // --- LAYER 1: Gemini 2.5 Flash (2026 Primary) ---
  const voice2_5_flash = await tryGemini(PRIMARY_MODEL, {
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: referenceMedia.mimeType, data: referenceMedia.base64 } },
        { text: `Speak this exactly like the person in the audio: "${script}"` },
      ],
    }],
    generationConfig: { responseModalities: ["AUDIO"] as any },
  }, false); // Try stable first
  if (voice2_5_flash) return voice2_5_flash;

  // --- LAYER 2: Gemini 2.5 Pro (High Quality) ---
  const voice2_5_pro = await tryGemini(SECONDARY_MODEL, {
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: referenceMedia.mimeType, data: referenceMedia.base64 } },
        { text: `Speak this exactly like the person in the audio: "${script}"` },
      ],
    }],
    generationConfig: { responseModalities: ["AUDIO"] as any },
  }, false);
  if (voice2_5_pro) return voice2_5_pro;

  // --- LAYER 3: Gemini 2.0 Flash (Experimental Fallback) ---
  const mimicry2_0 = await tryGemini(FALLBACK_MODEL_2_0, {
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: referenceMedia.mimeType, data: referenceMedia.base64 } },
        { text: `Speak this exactly like the person in the audio: "${script}"` },
      ],
    }],
    generationConfig: { responseModalities: ["AUDIO"] as any },
  }, true);
  if (mimicry2_0) return mimicry2_0;

  // --- LAYER 4: Gemini 1.5 Standard TTS (Robust Fallback) ---
  try {
    const model = genAI.getGenerativeModel({ model: FALLBACK_MODEL_1_5 }); // Stable v1
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: script }] }],
      generationConfig: {
        responseModalities: ["AUDIO"] as any,
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: detectedLang === 'Urdu' || detectedLang === 'Roman Urdu' ? 'Aoife' : 'Puck',
            },
          },
        },
      } as any,
    });
    const audioData = result.response.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
    if (audioData) return audioData;
  } catch (e: any) {
    console.warn("Gemini 1.5 TTS stable fallback failed:", e.message);
  }

  // --- LAYER 5: Open Source Fallback (Hugging Face) ---
  try {
    const hf = hfToken && hfToken !== 'hf_your_token_here' ? new HfInference(hfToken) : new HfInference();
    const hfModel = (detectedLang === 'Urdu' || detectedLang === 'Roman Urdu') ? HF_URDU_MODEL : HF_ENGLISH_MODEL;

    const audioBlob = await hf.textToSpeech({
      model: hfModel,
      inputs: script,
    });

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(audioBlob);
    });
  } catch (hfError: any) {
    console.warn("Hugging Face failed (likely Auth/Quota):", hfError.message);
  }

  // --- LAYER 6: Browser Web Speech API (Final Resilience) ---
  console.error("All AI services exhausted. Falling back to local Browser Speech.");
  throw new Error("AI_LIMIT_REACHED");
};