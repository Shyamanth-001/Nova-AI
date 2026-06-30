import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI client lazily to handle missing API keys gracefully
let ai: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required but missing.");
    }
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return ai;
}

// Helper to delay execution
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateContentWithFallback(
  aiClient: GoogleGenAI,
  params: {
    contents: any;
    config?: any;
  }
) {
  const modelsToTry = ["gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.5-flash"];
  
  for (const model of modelsToTry) {
    let retries = 3;
    let delayMs = 1000;
    while (retries > 0) {
      try {
        console.log(`[Gemini] Attempting generation with model: ${model}, retries left: ${retries}`);
        const response = await aiClient.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
        return response;
      } catch (error: any) {
        const status = error.status || error.code;
        console.warn(`[Gemini] Model ${model} returned status/code ${status}. trying next option.`);
        
        // If 429, skip immediately to next model since it indicates quota exceeded
        if (status === 429) {
          console.warn(`[Gemini] 429 received on ${model}. Skipping retries for this model.`);
          break;
        }
        
        // If 503, retry with backoff
        if (status === 503) {
          retries--;
          if (retries > 0) {
            console.warn(`[Gemini] 503 received. Retrying in ${delayMs}ms...`);
            await delay(delayMs);
            delayMs *= 2;
            continue;
          }
        }
        
        break; // Other issues or no retries left
      }
    }
  }
  
  throw new Error("All Gemini models exhausted or unavailable.");
}

// API endpoint to extract multiple tasks with structured details from natural language text
app.post("/api/extract-tasks", async (req, res) => {
  try {
    const { text, clientTime } = req.body;
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: "Text is required and must be a string." });
    }

    const aiClient = getGenAI();
    
    const systemInstruction = `Extract all tasks mentioned in this text. For each task, return an object with: title (string), category (one of: writing, coding, research, meeting, other), deadline (ISO 8601 datetime string in the future, infer a reasonable date/time if the user gives a relative day like Friday or tomorrow, using today's date as reference, if the date is in the past, return null), estimatedMinutes (a reasonable guess as a number). Return ONLY a valid JSON array of these objects, no markdown formatting, no explanation text.`;

    const date = clientTime ? new Date(clientTime) : new Date();
    const referenceDateString = date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const prompt = `Today is ${referenceDateString}. Use this date as the reference for relative dates like "tomorrow" or "Friday".

Text:
"""
${text}
"""`;

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      }
    });

    if (!response) {
      throw new Error("Failed to get response from AI after retries.");
    }

    let responseText = response.text || "[]";
    responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
    let parsed: any[];
    try {
      parsed = JSON.parse(responseText);
    } catch (parseErr) {
      console.error("Failed to parse response text:", responseText);
      return res.status(500).json({ error: "Failed to parse the AI model's response as valid JSON." });
    }

    if (!Array.isArray(parsed)) {
      return res.status(500).json({ error: "AI returned invalid format (expected a JSON list)." });
    }

    // Sanitize and map the returned items to prevent malformed properties
    const validCategories = ["writing", "coding", "research", "meeting", "other"];
    const extractedTasks = parsed.map((item: any) => {
      const category = typeof item.category === 'string' ? item.category.trim().toLowerCase() : "other";
      return {
        title: item.title && typeof item.title === 'string' ? item.title.trim() : "Untitled Task",
        category: validCategories.includes(category) ? category : "other",
        deadline: item.deadline && typeof item.deadline === 'string' ? item.deadline.trim() : null,
        estimatedMinutes: typeof item.estimatedMinutes === 'number' ? item.estimatedMinutes : null,
      };
    });

    res.json({ tasks: extractedTasks });
  } catch (error: any) {
    console.error("Gemini Extraction Error:", error);
    res.status(500).json({ error: error.message || "Failed to extract tasks." });
  }
});

// API endpoint to extract multiple tasks from an image
app.post("/api/extract-tasks-from-image", async (req, res) => {
  try {
    const { base64Image, mimeType, clientTime } = req.body;
    if (!base64Image || !mimeType) {
      return res.status(400).json({ error: "Image data and mime type are required." });
    }

    const aiClient = getGenAI();
    
    const systemInstruction = `Extract all tasks visible in this image. For each task, return an object with: title (string), category (one of: writing, coding, research, meeting, other), deadline (ISO 8601 datetime string in the future, infer a reasonable date/time if the user gives a relative day like Friday or tomorrow, using today's date as reference, if the date is in the past, return null), estimatedMinutes (a reasonable guess as a number). Return ONLY a valid JSON array of these objects, no markdown formatting, no explanation text.`;

    const date = clientTime ? new Date(clientTime) : new Date();
    const referenceDateString = date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const prompt = `Today is ${referenceDateString}. Use this date as the reference for relative dates.`;

    const response = await generateContentWithFallback(aiClient, {
      contents: [
        { text: prompt },
        {
          inlineData: {
            data: base64Image,
            mimeType: mimeType
          }
        }
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      }
    });

    if (!response) {
      throw new Error("Failed to get response from AI after retries.");
    }

    let responseText = response.text || "[]";
    responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
    let parsed: any[];
    try {
      parsed = JSON.parse(responseText);
    } catch (parseErr) {
      console.error("Failed to parse response text:", responseText);
      return res.status(500).json({ error: "Failed to parse the AI model's response as valid JSON." });
    }

    if (!Array.isArray(parsed)) {
      return res.status(500).json({ error: "AI returned invalid format (expected a JSON list)." });
    }

    const validCategories = ["writing", "coding", "research", "meeting", "other"];
    const extractedTasks = parsed.map((item: any) => {
      const category = typeof item.category === 'string' ? item.category.trim().toLowerCase() : "other";
      return {
        title: item.title && typeof item.title === 'string' ? item.title.trim() : "Untitled Task",
        category: validCategories.includes(category) ? category : "other",
        deadline: item.deadline && typeof item.deadline === 'string' ? item.deadline.trim() : null,
        estimatedMinutes: typeof item.estimatedMinutes === 'number' ? item.estimatedMinutes : null,
      };
    });

    res.json({ tasks: extractedTasks });
  } catch (error: any) {
    console.error("Gemini Extraction Error:", error);
    res.status(500).json({ error: error.message || "Failed to extract tasks from image." });
  }
});

// API endpoint to get priority reason for the top task
app.post("/api/get-priority-reason", async (req, res) => {
  try {
    const { title, hoursRemaining, snoozeCount, estimatedMinutes, focusLevel } = req.body || {};
    const aiClient = getGenAI();

    let toneInstruction = "Keep it under 20 words, conversational tone.";
    if (focusLevel === 'Low') {
      toneInstruction = "Keep it under 20 words, gentle and compassionate tone, saying something gentle like: 'Since you're feeling low energy, here's something small and manageable.'";
    } else if (focusLevel === 'High') {
      toneInstruction = "Keep it under 20 words, energetic and motivating tone, saying something energizing like: 'You're feeling sharp - let's tackle the big one.'";
    }

    const prompt = `In one short, friendly sentence, explain why this task should be done first. Task title: ${title}. Hours until deadline: ${hoursRemaining}. Times snoozed: ${snoozeCount}. Estimated time needed: ${estimatedMinutes} minutes. ${toneInstruction}`;

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
    });

    if (!response || !response.text) {
      throw new Error("Failed to get response from AI after retries.");
    }

    res.json({ reason: response.text });
  } catch (error: any) {
    console.error("Gemini Reason Error:", error);
    // Fallback response if AI fails
    res.json({ reason: "This task is critical to keep your project moving efficiently." });
  }
});

// API endpoint to break down a task into micro-steps
app.post("/api/breakdown-task", async (req, res) => {
  const { title, category, estimatedMinutes } = req.body || {};
  try {
    const aiClient = getGenAI();
    
    const prompt = `Break this task into 3 to 5 small, concrete micro-steps with a time estimate in minutes for each. Task: ${title}. Category: ${category}. Total estimated time for the whole task: ${estimatedMinutes} minutes. Return ONLY a valid JSON array of objects with fields: step (string) and minutes (number). No markdown, no explanation.`;

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    if (!response || !response.text) {
      throw new Error("Failed to get micro-steps from AI.");
    }

    let responseText = response.text || "[]";
    responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();
    let parsed;
    try {
        parsed = JSON.parse(responseText);
    } catch {
        parsed = [{ step: "Start task", minutes: estimatedMinutes || 10 }];
    }

    res.json({ microSteps: parsed });
  } catch (error: any) {
    console.error("Gemini Breakdown Error:", error);
    res.json({ microSteps: [{ step: "Start task", minutes: estimatedMinutes || 10 }] });
  }
});

// API endpoint to get motivation suggestion
app.post("/api/get-motivation-suggestion", async (req, res) => {
  try {
    const { level, title, mostRecentRescueHistoryEntry } = req.body || {};
    const aiClient = getGenAI();
    let prompt = "";
    
    if (level === 'Not at all') {
        prompt = `In a warm, compassionate tone, suggest the smallest possible first step for this task: ${title}. ${mostRecentRescueHistoryEntry ? `If available, reference this past success: ${mostRecentRescueHistoryEntry}.` : ''} Keep it under 30 words.`;
    } else if (level === 'Meh') {
        prompt = `In a practical, neutral tone, suggest 2 quick sub-steps to get started on: ${title}. Keep it under 30 words.`;
    } else { // 'Ready'
        prompt = `In an energetic, encouraging tone, suggest tackling the hardest part of this task first: ${title}. Mention this is a good time since the user often performs well around now. Keep it under 30 words.`;
    }

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
    });

    if (!response || !response.text) {
      throw new Error("Failed to get response from AI.");
    }

    res.json({ suggestion: response.text });
  } catch (error: any) {
    console.error("Gemini Motivation Error:", error);
    res.json({ suggestion: "Just take the first small step!" });
  }
});

// API endpoint to get a compassionate, supportive message in Compassionate Mode
app.post("/api/get-compassionate-message", async (req, res) => {
  try {
    const { mostRecentRescueHistoryEntry } = req.body || {};
    const aiClient = getGenAI();

    let prompt = "In a warm, non-judgmental, encouraging tone, write a short message (under 30 words) for someone who's feeling overwhelmed with tasks.";
    if (mostRecentRescueHistoryEntry && mostRecentRescueHistoryEntry.taskTitle) {
      prompt += ` Reference this specific past success: the user rescued a task called ${mostRecentRescueHistoryEntry.taskTitle} with ${mostRecentRescueHistoryEntry.minutesToSpare} minutes to spare.`;
    }

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
    });

    if (!response || !response.text) {
      throw new Error("Failed to get compassionate message from AI.");
    }

    res.json({ message: response.text });
  } catch (error: any) {
    console.error("Gemini Compassionate Message Error:", error);
    res.json({ message: "You've got this. Take a deep breath, and let's tackle just one tiny step. No pressure." });
  }
});

// API endpoint to get specific help based on task category
app.post("/api/get-task-help", async (req, res) => {
  try {
    const { title, category } = req.body || {};
    const aiClient = getGenAI();
    let prompt = "";
    const lowerCategory = (category || "").toLowerCase();

    if (lowerCategory === "writing") {
      prompt = `Write a short first paragraph or outline to help start this task: ${title}. Keep it under 60 words.`;
    } else if (lowerCategory === "research") {
      prompt = `Suggest 2-3 free resources or a good first search query to start researching: ${title}. Keep it under 60 words.`;
    } else if (lowerCategory === "coding") {
      prompt = `Suggest a simple first coding step or starter approach for: ${title}. Keep it under 60 words.`;
    } else if (lowerCategory === "meeting") {
      prompt = `Suggest 2-3 talking points or prep items for: ${title}. Keep it under 60 words.`;
    } else {
      prompt = `Suggest the single smallest possible first action to start: ${title}. Keep it under 30 words.`;
    }

    const response = await generateContentWithFallback(aiClient, {
      contents: prompt,
    });

    if (!response || !response.text) {
      throw new Error("Failed to get help content from AI.");
    }

    res.json({ helpText: response.text });
  } catch (error: any) {
    console.error("Gemini Task Help Error:", error);
    res.json({ helpText: "Let's take a deep breath and start with the simplest possible micro-step." });
  }
});

// Vite middleware setup
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

setupServer();
