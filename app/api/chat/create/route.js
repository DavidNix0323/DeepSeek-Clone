import connectDB from "@/config/db";
import Chat from "@/models/Chat";
import { getAuth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function POST(req) {
  console.time("POST /chat/create");

  try {
    const { userId } = getAuth(req);

    if (!userId) {
      console.warn("Blocked: unauthenticated user");
      return NextResponse.json(
        { success: false, message: "User not authenticated" },
        { status: 401 }
      );
    }

    const chatData = {
      userId,
      messages: [],
      name: "New Chat",
      createdAt: Date.now(),
    };

    await connectDB().catch((err) => {
      console.error("MongoDB connection failed:", err);
      throw err;
    });

    const newChat = await Chat.create(chatData);

    console.log("Chat created:", {
      chatId: newChat._id,
      userId: newChat.userId,
      timestamp: newChat.createdAt,
    });

    console.timeEnd("POST /chat/create");

    return NextResponse.json({
      success: true,
      message: "Chat created",
      chatId: newChat._id,
      fingerprint: {
        timestamp: newChat.createdAt,
        messageCount: newChat.messages.length,
      },
    });
  } catch (error) {
    const message =
      error && typeof error.message === "string"
        ? error.message
        : "Unknown error";

    console.error("POST /chat/create failed:", message);
    console.timeEnd("POST /chat/create");

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
