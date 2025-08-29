export const maxDuration = 60;

import connectDB from "@/config/db";
import Chat from "@/models/Chat";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/* -----------------------------
   BRAVE SEARCH (primary)
----------------------------- */
async function fetchBraveResults(query) {
  console.log("🔍 Running Brave search for:", query);

  const res = await fetch(
    `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`,
    {
      headers: {
        "X-Subscription-Token": process.env.BRAVE_API_KEY, // ✅ FIXED
        "User-Agent": "my-app/1.0",
      },
    }
  );

  if (!res.ok) {
    const body = await res.text();
    console.error("❌ Brave API error:", res.status, body);
    throw new Error(`Brave search failed: ${res.status} ${body}`);
  }

  const data = await res.json();
  const results = data?.web?.results?.slice(0, 5) || [];
  console.log("✅ Brave parsed results:", results.length);

  return results.map((r) => ({
    title: r.title,
    url: r.url,
    description: r.description || "No description",
  }));
}

/* -----------------------------
   SERPER.DEV (Google fallback)
----------------------------- */
async function fetchSerperResults(query) {
  console.log("🌐 Running Serper.dev Google search for:", query);

  const res = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": process.env.SERPER_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error("❌ Serper API error:", res.status, body);
    throw new Error(`Serper search failed: ${res.status} ${body}`);
  }

  const data = await res.json();
  const results = data?.organic?.slice(0, 5) || [];
  console.log("✅ Serper parsed results:", results.length);

  return results.map((r) => ({
    title: r.title,
    url: r.link,
    description: r.snippet || "No description",
  }));
}

/* -----------------------------
   DUCKDUCKGO (last resort)
----------------------------- */
async function fetchDuckDuckGoResults(query) {
  console.log("🦆 Running DuckDuckGo fallback search for:", query);

  const res = await fetch(
    `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`
  );

  if (!res.ok) {
    const body = await res.text();
    console.error("❌ DuckDuckGo API error:", res.status, body);
    throw new Error(`DuckDuckGo search failed: ${res.status} ${body}`);
  }

  const data = await res.json();
  const results = [];

  if (data.AbstractText) {
    results.push({
      title: data.Heading || "DuckDuckGo Result",
      url: data.AbstractURL || "https://duckduckgo.com",
      description: data.AbstractText,
    });
  }

  const related = data?.RelatedTopics?.slice(0, 5) || [];
  related.forEach((r) => {
    if (r.Text && r.FirstURL) {
      results.push({
        title: r.Text,
        url: r.FirstURL,
        description: r.Text,
      });
    }
  });

  console.log("✅ DuckDuckGo parsed results:", results.length);
  return results;
}

/* -----------------------------
   UNIFIED SEARCH (with fallbacks)
----------------------------- */
async function fetchWebResults(query) {
  let results = [];

  try {
    results = await fetchBraveResults(query);
  } catch (err) {
    console.warn("⚠️ Brave failed, trying Serper:", err.message);
    try {
      results = await fetchSerperResults(query);
    } catch (err2) {
      console.warn("⚠️ Serper failed, falling back to DuckDuckGo:", err2.message);
    }
  }

  if (!results.length) {
    results = await fetchDuckDuckGoResults(query);
  }

  const structured = results.map((r) => ({
    title: r.title,
    url: r.url,
    description: r.description,
  }));

  const formatted = structured
    .map((r, i) => `[${i + 1}] ${r.title} (${r.url})\n${r.description}`)
    .join("\n\n");

  return { structured, formatted };
}

/* -----------------------------
   Timeout wrapper
----------------------------- */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout exceeded")), ms)
    ),
  ]);
}

/* -----------------------------
   Route to Model
----------------------------- */
async function routeToModel(prompt, useR1 = false, useWebSearch = false) {
  let sources = [];
  let augmentedPrompt = prompt;

  if (useWebSearch) {
    const { structured, formatted } = await fetchWebResults(prompt);
    sources = structured;
    augmentedPrompt = `Here are some recent web search results:\n\n${formatted}\n\nUser question: ${prompt}\n\nPlease answer using the results above and cite sources with [number].`;
  }

  const payload = {
    messages: [{ role: "user", content: augmentedPrompt }],
    stream: false,
  };

  const providers = [];

  if (useR1) {
    providers.push({
      name: "deepseek-r1",
      model: "deepseek-reasoner",
      url: "https://api.deepseek.com/v1/chat/completions",
      key: process.env.DEEPSEEK_API_KEY,
    });
  } else {
    providers.push({
      name: "deepseek-v3",
      model: "deepseek-chat",
      url: "https://api.deepseek.com/v1/chat/completions",
      key: process.env.DEEPSEEK_API_KEY,
    });
  }

  providers.push({
    name: "openrouter",
    model: useWebSearch
      ? "openai/gpt-4o-mini"
      : useR1
      ? "deepseek/deepseek-r1:free"
      : "deepseek/deepseek-chat",
    url: "https://openrouter.ai/api/v1/chat/completions",
    key: process.env.OPENROUTER_API_KEY,
  });

  let result;
  try {
    result = await Promise.any(
      providers.map(async ({ name, model, url, key }) => {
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
            15000
          );

          if (!res.ok) {
            const body = await res.text();
            throw new Error(`[${name}] failed: ${res.status} ${body}`);
          }

          const data = await res.json();
          const content = data?.choices?.[0]?.message?.content?.trim();
          if (!content) throw new Error(`[${name}] empty response`);

          return { content, provider: name, model };
        } catch (err) {
          console.warn(`[${name}] error:`, err.message);
          throw err;
        }
      })
    );
  } catch (err) {
    console.warn("All providers failed:", err.errors?.map((e) => e.message));
    return { content: "", provider: "none", model: "none", sources };
  }

  return { ...result, sources };
}

/* -----------------------------
   POST handler
----------------------------- */
export async function POST(req) {
  const label = `POST /chat/ai ${Date.now()}`;
  console.time(label);

  try {
    const { userId } = getAuth(req);
    const { chatId, prompt, useR1, useWebSearch } = await req.json();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "User not authenticated" },
        { status: 401 }
      );
    }

    await connectDB();

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      return NextResponse.json(
        { success: false, message: "Chat not found" },
        { status: 404 }
      );
    }

    const userMessage = {
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };

    let content = "";
    let providerUsed = "none";
    let modelUsed = "none";
    let sources = [];
    const start = Date.now();

    try {
      const result = await routeToModel(prompt, useR1, useWebSearch);
      content = result.content;
      providerUsed = result.provider;
      modelUsed = result.model;
      sources = result.sources || [];
    } catch (err) {
      console.warn("All providers failed:", err.message);
      content =
        "I'm having trouble reaching my models right now. Try again in a few minutes.";
      sources = [];
    }

    const aiMessage = {
      role: "assistant",
      content,
      timestamp: Date.now(),
      sources,
    };

    chat.messages.push(userMessage, aiMessage);
    await chat.save();

    const latency = Date.now() - start;

    console.timeEnd(label);

    return NextResponse.json({
      success: true,
      data: {
        content,
        model: modelUsed,
        provider: providerUsed,
        sources,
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
    console.error("POST /chat/ai failed:", error.message);
    console.timeEnd(label);

    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

