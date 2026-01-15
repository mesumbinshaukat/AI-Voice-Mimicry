import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

async function listModels() {
    const key = process.env.VITE_GEMINI_API_KEY || process.env.VITE_API_KEY;
    if (!key) {
        console.error("No API key found in .env");
        return;
    }
    const genAI = new GoogleGenerativeAI(key);
    try {
        // Attempt to list models via the REST API directly since the SDK might not have a helper in all versions
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
        const data = await response.json();
        console.log("Available Models:");
        if (data.models) {
            data.models.forEach(m => console.log(`- ${m.name} (supports: ${m.supportedGenerationMethods.join(', ')})`));
        } else {
            console.log("No models found or error:", data);
        }
    } catch (e) {
        console.error("Error listing models:", e);
    }
}

listModels();
