import { assets } from "@/assets/assets";
import { useAppContext } from "@/context/AppContext";
import axios from "axios";
import Image from "next/image";
import React, { useState, useRef } from "react";
import toast from "react-hot-toast";
import { useMessageAnimator } from "../hooks/useMessageAnimator";

const PromptBox = ({ setIsLoading, isLoading }) => {
  const [prompt, setPrompt] = useState("");
  const [animatedMessage, setAnimatedMessage] = useState("");
  const [showFloatingBox, setShowFloatingBox] = useState(false);
  const [useR1, setUseR1] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);

  const { user, chats, setChats, selectedChat, setSelectedChat } =
    useAppContext();
  const { animateTokens } = useMessageAnimator(setAnimatedMessage);

  const fileInputRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(e);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Generate image preview
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImagePreview(null); // Remove the image preview
  };

  const sendPrompt = async (e) => {
    const promptCopy = prompt;
    const currentChatId = selectedChat?._id;

    try {
      e.preventDefault();
      if (!user) return toast.error("Login to send message");
      if (isLoading)
        return toast.error("Wait for the previous prompt response");

      setIsLoading(true);
      setPrompt("");
      setAnimatedMessage("");
      setShowFloatingBox(true);

      const userPrompt = {
        role: "user",
        content: prompt,
        image: imagePreview, // Include image if available
        timestamp: Date.now(),
      };

      // Inject user prompt into both states
      setSelectedChat((prev) => ({
        ...prev,
        messages: [...prev.messages, userPrompt],
      }));

      setChats((prevChats) =>
        prevChats.map((chat) =>
          chat._id === currentChatId
            ? { ...chat, messages: [...chat.messages, userPrompt] }
            : chat
        )
      );

      const { data } = await axios.post("/api/chat/ai", {
        chatId: currentChatId,
        prompt,
        useR1,
        useSearch,
        useWebSearch: useSearch,
      });

      if (!data.success || !data.data?.content) {
        toast.error(data.message || "Malformed AI response");
        setPrompt(promptCopy);
        setShowFloatingBox(false);
        return;
      }

      const message = data.data.content;
      const sources = data.data.sources || [];
      const messageTokens = message.split(" ");

      // Animate assistant response in floating box
      animateTokens(messageTokens);

      // Dynamic linger time based on answer length
      const lingerTime = Math.min(5000, messageTokens.length * 50 + 2000);

      setTimeout(() => {
        const assistantMessage = {
          role: "assistant",
          content: message,
          sources,
          timestamp: Date.now(),
        };

        setSelectedChat((prev) => ({
          ...prev,
          messages: [...prev.messages, assistantMessage],
        }));

        setChats((prevChats) =>
          prevChats.map((chat) =>
            chat._id === currentChatId
              ? { ...chat, messages: [...chat.messages, assistantMessage] }
              : chat
          )
        );

        setShowFloatingBox(false);
      }, messageTokens.length * 100 + lingerTime);
    } catch (error) {
      toast.error(error.message || "Prompt failed");
      setPrompt(promptCopy);
      setShowFloatingBox(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Box */}
      {showFloatingBox && (
        <div className="floating-box">
          <p className="floating-text">{animatedMessage}</p>
        </div>
      )}

      {/* Prompt Input */}
      <form
        onSubmit={sendPrompt}
        className={`prompt-form ${
          selectedChat?.messages?.length > 0 ? "wide" : "narrow"
        }`}
      >
        <textarea
          onKeyDown={handleKeyDown}
          className="prompt-textarea"
          rows={2}
          placeholder="Message DeepSeek"
          required
          onChange={(e) => setPrompt(e.target.value)}
          value={prompt}
        />

        <div className="prompt-actions">
          <div className="prompt-buttons">
            {/* R1 Toggle */}
            <button
              type="button"
              onClick={() => setUseR1(!useR1)}
              className={`toggle-btn ${useR1 ? "active-r1" : ""}`}
            >
              <Image className="icon" src={assets.deepthink_icon} alt="" />
              DeepThink (R1)
            </button>

            {/* Search Toggle */}
            <button
              type="button"
              onClick={() => setUseSearch(!useSearch)}
              className={`toggle-btn ${useSearch ? "active-search" : ""}`}
            >
              <Image className="icon" src={assets.search_icon} alt="" />
              Search
            </button>
          </div>

          <div className="send-btn-wrap">
            {/* Hidden File Input */}
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              style={{ display: "none" }}
              onChange={handleFileSelect}
            />

            {/* Pin icon triggers file dialog */}
            <Image
              className="pin-icon cursor-pointer"
              src={assets.pin_icon}
              alt="Attach"
              onClick={() => fileInputRef.current?.click()}
            />

            {/* Show Image Preview if selected */}
            {imagePreview && (
              <div className="image-preview">
                <Image src={imagePreview} alt="Preview" width={100} height={100} />
                <button type="button" onClick={removeImage} className="remove-image-btn">
                  Remove
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!prompt || isLoading}
              className={`send-btn ${prompt ? "enabled" : "disabled"}`}
            >
              <Image
                className="arrow-icon"
                src={prompt ? assets.arrow_icon : assets.arrow_icon_dull}
                alt=""
              />
            </button>
          </div>
        </div>
      </form>
    </>
  );
};

export default PromptBox;


