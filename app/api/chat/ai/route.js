export const maxDuration = 60;

import connectDB from "@/config/db";
import Chat from "@/models/Chat";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Validate required env vars
function validateEnv() {
  if (!process.env.DEEPSEEK_API_KEY) throw new Error("Missing DeepSeek API key");
  if (!process.env.OPENROUTER_API_KEY) throw new Error("Missing OpenRouter API key");

  if (process.env.NODE_ENV === "development") {
    console.log("[Env] DeepSeek Key:", process.env.DEEPSEEK_API_KEY.slice(0, 5));
    console.log("[Env] OpenRouter Key:", process.env.OPENROUTER_API_KEY.slice(0, 5));
  }
}

// Timeout wrapper
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout exceeded")), ms)
    ),
  ]);
}

// Modular provider router
async function routeToModel(prompt) {
  const payload = {
    messages: [{ role: "user", content: prompt }],
    stream: false,
  };

  const providers = [
    {
      name: "deepseek",
      model: "deepseek-chat",
      url: "https://api.deepseek.com/v1/chat/completions",
      key: process.env.DEEPSEEK_API_KEY,
    },
    {
      name: "openrouter",
      model: "deepseek/deepseek-r1:free",
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: process.env.OPENROUTER_API_KEY,
    },
  ];

  for (const { name, model, url, key } of providers) {
    try {
      const res = await withTimeout(
        fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...payload, model }),
        }),
        10000
      );

      if (!res.ok) {
        const body = await res.text();
        console.warn(`[${name}] failed:`, res.status, body);
        continue;
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error("Empty response");

      return { content, provider: name, model };
    } catch (err) {
      console.warn(`[${name}] error:`, err.message);
    }
  }

  throw new Error("All providers failed");
}

validateEnv();

export async function POST(req) {
  const label = `POST /chat/ai ${Date.now()}`;
  console.time(label);

  try {
    const { userId } = getAuth(req);
    const { chatId, prompt } = await req.json();

    if (!userId) {
      console.warn("Blocked: unauthenticated user");
      return NextResponse.json({ success: false, message: "User not authenticated" }, { status: 401 });
    }

    await connectDB().catch((err) => {
      console.error("MongoDB connection failed:", err);
      throw err;
    });

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      console.warn("Chat not found for user:", userId);
      return NextResponse.json({ success: false, message: "Chat not found" }, { status: 404 });
    }

    const userMessage = {
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };

    chat.messages.push(userMessage);
    await chat.save();

    let content = "";
    let providerUsed = "none";
    let modelUsed = "none";
    const start = Date.now();

    try {
      const result = await routeToModel(prompt);
      content = result.content;
      providerUsed = result.provider;
      modelUsed = result.model;
    } catch (err) {
      console.warn("All providers failed:", err.message);
      content = "I'm having trouble reaching my models right now. Try again in a few minutes.";
    }

    const aiMessage = {
      role: "assistant",
      content,
      timestamp: Date.now(),
    };

    chat.messages.push(aiMessage);
    await chat.save();

    const latency = Date.now() - start;

    console.timeEnd(label);

    return NextResponse.json({
      success: true,
      data: {
        content,
        model: modelUsed,
        provider: providerUsed,
      },
      fingerprint: {
        length: content.length,
        timestamp: aiMessage.timestamp,
        provider: providerUsed,
        model: modelUsed,
        latency,
      },
    });
  } catch (error) {
    const message = typeof error?.message === "string" ? error.message : "Unknown error";
    console.error("POST /chat/ai failed:", message);
    console.timeEnd(label);

    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
