import { GoogleGenAI, Type } from "@google/genai";
import { Item } from '../types';

// The API key is injected from the environment.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: {
      data: await base64EncodedDataPromise,
      mimeType: file.type,
    },
  };
};

const urlToGenerativePart = async (url: string) => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
        console.warn(`Failed to fetch image from URL: ${url}, status: ${response.status}`);
        return null;
    }
    const blob = await response.blob();
    const base64EncodedDataPromise = new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64Data = (reader.result as string).split(',')[1];
            resolve(base64Data);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(blob);
    });
    return {
        inlineData: {
            data: await base64EncodedDataPromise,
            mimeType: blob.type,
        },
    };
  } catch (error) {
      console.warn(`Error fetching or processing image from URL ${url}:`, error instanceof Error ? error.message : String(error));
      return null;
  }
};


/**
 * Generates a name and description for an item from an image.
 */
export const generateDescriptionFromImage = async (
  imageFile: File
): Promise<{ name: string; description: string; }> => {
  const imagePart = await fileToGenerativePart(imageFile);
  const prompt = "Analyze the image and provide a suitable 'name' and 'description' for a lost and found report. The name should be short and descriptive (e.g., 'Black Leather Wallet', 'Stainless Steel Water Bottle'). The description should provide a few more details about the item. Return your answer as a single JSON object with two keys: 'name' and 'description'.";

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: prompt }, imagePart] },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING, description: "The concise name of the item." },
                    description: { type: Type.STRING, description: "A brief description of the item." },
                },
                required: ['name', 'description'],
            },
        },
    });

    const result = JSON.parse(response.text);
    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Error generating description from image:", errorMessage);
    throw new Error("AI analysis failed. Please try again or enter details manually.");
  }
};

/**
 * Finds potential matches for a lost item among a list of found items.
 * @param lostItem - The lost item to find matches for.
 * @param foundItems - An array of found items to compare against.
 * @returns A promise that resolves with an array of matched items with details.
 */
export const findPotentialMatches = async (
  lostItem: Item,
  foundItems: Item[]
): Promise<{ id: string; matchConfidence: number; reason: string; }[]> => {
  
  const prompt = `You are an AI assistant for a college's lost and found. Your task is to find potential matches for a 'lost item' from a list of 'found items'.
You must consider both the images and the text descriptions (name, description). An item might be a match even if the image is slightly different (e.g., different angle, lighting) or if the description is more detailed for one than the other. Look for strong similarities in item type, brand, color, and unique features.

Analyze all the found items against the lost item.
Respond with a JSON object containing a single key, 'matches'. This key should hold an array of objects for each potential match.
Each object in the array must have:
- 'id': The ID of the found item.
- 'matchConfidence': A number from 0 to 100 representing how confident you are that it's a match.
- 'reason': A brief string explaining your reasoning.

Only include items in the array with a 'matchConfidence' of 50 or higher. If no items are a potential match, return an empty array: \`{\"matches\": []}\`.`;

  const parts: any[] = [
    { text: prompt },
    { text: "--- LOST ITEM ---" },
    { text: `Name: ${lostItem.name}\nDescription: ${lostItem.description}` },
  ];
  if (lostItem.imageUrl) {
    const imagePart = await urlToGenerativePart(lostItem.imageUrl);
    if (imagePart) {
      parts.push(imagePart);
    } else {
      parts.push({ text: "Image for lost item is unavailable." });
    }
  } else {
    parts.push({ text: "No image provided for the lost item." });
  }

  parts.push({ text: "\n--- FOUND ITEMS ---" });
  
  if (foundItems.length === 0) {
    return [];
  }

  const foundItemPartsPromises = foundItems.map(async (item) => {
    const itemTextParts = [
      { text: `\nFOUND ITEM ID: ${item.id}` },
      { text: `Name: ${item.name}\nDescription: ${item.description}` },
    ];
    if (item.imageUrl) {
      const imagePart = await urlToGenerativePart(item.imageUrl);
      if (imagePart) {
        return [...itemTextParts, imagePart];
      }
      return [...itemTextParts, { text: "Image for this found item is unavailable." }];
    }
    return [...itemTextParts, { text: "No image provided for this found item." }];
  });

  const resolvedFoundItemParts = await Promise.all(foundItemPartsPromises);
  resolvedFoundItemParts.forEach(itemParts => parts.push(...itemParts));

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    matches: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                id: { type: Type.STRING, description: "The ID of the found item." },
                                matchConfidence: { type: Type.NUMBER, description: "Confidence score from 0-100." },
                                reason: { type: Type.STRING, description: "Reason for the match assessment." }
                            },
                            required: ['id', 'matchConfidence', 'reason']
                        },
                        description: "An array of potential matches with their confidence score and reason."
                    },
                },
                required: ['matches'],
            },
        },
    });
    
    const result = JSON.parse(response.text);
    return result.matches || [];

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Error finding potential matches:", errorMessage);
    throw new Error("AI matching failed. Please try again.");
  }
};