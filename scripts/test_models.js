import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
dotenv.config();

async function listModels() {
    const genAI = new GoogleGenerativeAI(process.env.VITE_GEMINI_API_KEY || process.env.VITE_API_KEY || "");
    try {
        // Note: listModels is not directly on the main class in some versions, 
        // but the REST API is usually /v1beta/models
        // We'll try to find a way to list them or just test a few common names.
        console.log("Attempting to list models...");
        // The SDK might not have listModels exported directly in a 0.x version
        // We'll just test common IDs in the service.
    } catch (e) {
        console.error(e);
    }
}
listModels();
