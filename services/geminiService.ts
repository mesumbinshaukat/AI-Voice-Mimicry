import { GoogleGenAI, Modality } from "@google/genai";
import { ReferenceMedia } from "../types";
import { detectLanguage } from "./audioUtils";

// Primary: Experimental Flash model which often supports audio-to-audio (cloning)
const CLONE_MODEL_NAME = 'gemini-2.0-flash-exp';
// Fallback: Robust TTS model (Standard high-quality speech)
const FALLBACK_MODEL_NAME = 'gemini-2.5-flash-preview-tts';

export const generateClonedSpeech = async (
  referenceMedia: ReferenceMedia,
  script: string
): Promise<string | undefined> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing. Please check your environment configuration.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const detectedLang = detectLanguage(script);

  // --- ATTEMPT 1: Voice Cloning ---
  try {
    const systemInstruction = `
      You are a state-of-the-art Voice Cloning AI.
      TASK: Generate spoken audio of the provided text.
      CRITICAL: You MUST analyze the input audio file provided in the request and mimic the speaker's voice EXACTLY.
      - Match the pitch, timbre, accent, speed, and emotional tone of the reference audio 100%.
      - The output must be indistinguishable from the original speaker.
      - If the text is in ${detectedLang}, ensure native pronunciation while keeping the reference voice's identity.
    `;

    const response = await ai.models.generateContent({
      model: CLONE_MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: referenceMedia.mimeType,
              data: referenceMedia.base64,
            },
          },
          {
            text: `Speak the following text exactly like the person in the audio file above: "${script}"`,
          },
        ],
      },
      config: {
        systemInstruction: systemInstruction,
        responseModalities: [Modality.AUDIO],
      },
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (audioData) {
        return audioData;
    }
    
    // If we get here, the model returned a response but no audio (rare, but possible)
    throw new Error("Model returned no audio data.");

  } catch (error: any) {
    console.warn(`Cloning attempt with ${CLONE_MODEL_NAME} failed. Switching to fallback.`, error.message);
    
    // Check if it's a critical auth error, rethrow if so
    if (error.message?.includes("API key not valid")) {
        throw error;
    }
    
    // --- ATTEMPT 2: Fallback to TTS ---
    try {
        // Use a neutral, high-quality voice
        const voiceName = 'Puck'; 
        
        const response = await ai.models.generateContent({
          model: FALLBACK_MODEL_NAME,
          contents: {
            parts: [
              {
                text: script,
              },
            ],
          },
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voiceName,
                },
              },
            },
          },
        });

        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        
        if (!audioData) {
            throw new Error("Fallback generation failed to produce audio.");
        }
        
        return audioData;
    } catch (fallbackError: any) {
        console.error("Fallback failed:", fallbackError);
        throw new Error("Voice generation service is currently unavailable. Please try again later.");
    }
  }
};