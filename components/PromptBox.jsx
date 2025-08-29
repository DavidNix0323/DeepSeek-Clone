import { assets } from '@/assets/assets';
import { useAppContext } from '@/context/AppContext';
import axios from 'axios';
import Image from 'next/image';
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useMessageAnimator } from '../hooks/useMessageAnimator';

const PromptBox = ({ setIsLoading, isLoading }) => {
  const [prompt, setPrompt] = useState('');
  const [animatedMessage, setAnimatedMessage] = useState('');
  const [showFloatingBox, setShowFloatingBox] = useState(false);

  const { user, chats, setChats, selectedChat, setSelectedChat } = useAppContext();
  const { animateTokens } = useMessageAnimator(setAnimatedMessage);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(e);
    }
  };

  const sendPrompt = async (e) => {
    const promptCopy = prompt;
    const currentChatId = selectedChat?._id;

    try {
      e.preventDefault();
      if (!user) return toast.error('Login to send message');
      if (isLoading) return toast.error('Wait for the previous prompt response');

      setIsLoading(true);
      setPrompt('');
      setAnimatedMessage('');
      setShowFloatingBox(true);

      const userPrompt = {
        role: 'user',
        content: prompt,
        timestamp: Date.now(),
      };

      // Inject user prompt into both states
      setSelectedChat(prev => ({
        ...prev,
        messages: [...prev.messages, userPrompt],
      }));

      setChats(prevChats =>
        prevChats.map(chat =>
          chat._id === currentChatId
            ? { ...chat, messages: [...chat.messages, userPrompt] }
            : chat
        )
      );

      const { data } = await axios.post('/api/chat/ai', {
        chatId: currentChatId,
        prompt,
      });

      if (!data.success || !data.data?.content) {
        toast.error(data.message || 'Malformed AI response');
        setPrompt(promptCopy);
        setShowFloatingBox(false);
        return;
      }

      const message = data.data.content;
      const messageTokens = message.split(' ');

      // Animate assistant response in floating box
      animateTokens(messageTokens);

      // After animation, push assistant message into chat
      setTimeout(() => {
        const assistantMessage = {
          role: 'assistant',
          content: message,
          timestamp: Date.now(),
        };

        setSelectedChat(prev => ({
          ...prev,
          messages: [...prev.messages, assistantMessage],
        }));

        setChats(prevChats =>
          prevChats.map(chat =>
            chat._id === currentChatId
              ? { ...chat, messages: [...chat.messages, assistantMessage] }
              : chat
          )
        );

        setShowFloatingBox(false);
      }, messageTokens.length * 100 + 200);
    } catch (error) {
      toast.error(error.message || 'Prompt failed');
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
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-[#2c2c2f] text-white px-4 py-3 rounded-xl shadow-lg z-50 max-w-xl">
          <p className="text-sm whitespace-pre-wrap">{animatedMessage}</p>
        </div>
      )}

      {/* Prompt Input */}
      <form
        onSubmit={sendPrompt}
        className={`w-full ${selectedChat?.messages?.length > 0 ? 'max-w-3xl' : 'max-w-2xl'} bg-[#404045] p-4 rounded-3xl mt-4 transition-all`}
      >
        <textarea
          onKeyDown={handleKeyDown}
          className="outline-none w-full resize-none overflow-hidden break-words bg-transparent"
          rows={2}
          placeholder="Message DeepSeek"
          required
          onChange={(e) => setPrompt(e.target.value)}
          value={prompt}
        />

        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <p className="flex items-center gap-2 text-xs border border-gray-300/40 px-2 py-1 rounded-full cursor-pointer hover:bg-gray-500/20 transition">
              <Image className="h-5" src={assets.deepthink_icon} alt="" />
              DeepThink (R1)
            </p>
            <p className="flex items-center gap-2 text-xs border border-gray-300/40 px-2 py-1 rounded-full cursor-pointer hover:bg-gray-500/20 transition">
              <Image className="h-5" src={assets.search_icon} alt="" />
              Search
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Image className="w-4 cursor-pointer" src={assets.pin_icon} alt="" />
            <button
              type="submit"
              disabled={!prompt || isLoading}
              className={`${prompt ? 'bg-primary' : 'bg-[#71717a]'} rounded-full p-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Image
                className="w-3.5 aspect-square"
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
