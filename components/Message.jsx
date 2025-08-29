'use client';

import { assets } from '@/assets/assets';
import Image from 'next/image';
import React, { useEffect } from 'react';
import Markdown from 'react-markdown';
import Prism from 'prismjs';
import toast from 'react-hot-toast';

const Message = React.memo(({ role, content, sources = [] }) => {
  if (!content || typeof content !== 'string') return null;

  // 🔦 Highlight code blocks when content updates
  useEffect(() => {
    const timeout = setTimeout(() => Prism.highlightAll(), 50);
    return () => clearTimeout(timeout);
  }, [content]);

  const copyMessage = () => {
    if (!content.trim()) return toast.error('No content to copy');
    navigator.clipboard.writeText(content);
    toast.success('Message copied to clipboard');
  };

  return (
    <div className="flex flex-col items-center w-full max-w-3xl text-sm">
      <div className={`flex flex-col w-full mb-8 ${role === 'user' ? 'items-end' : ''}`}>
        <div
          className={`group relative flex w-full max-w-2xl py-3 px-4 rounded-xl ${
            role === 'user'
              ? 'bg-[#414158] justify-end'
              : 'gap-3 bg-[#1e1e2f] items-start'
          }`}
        >
          {/* Hover actions */}
          <div
            className={`opacity-0 group-hover:opacity-100 absolute ${
              role === 'user' ? '-left-16 top-2.5' : 'left-9 -bottom-6'
            } transition-all`}
          >
            <div className="flex items-center gap-2 opacity-70">
              {role === 'user' ? (
                <>
                  <Image
                    onClick={copyMessage}
                    src={assets.copy_icon}
                    alt="Copy"
                    width={16}
                    height={16}
                    className="cursor-pointer"
                    loading="eager"
                  />
                  <Image
                    src={assets.pencil_icon}
                    alt="Edit"
                    width={18}
                    height={18}
                    className="cursor-pointer"
                    loading="eager"
                  />
                </>
              ) : (
                <>
                  <Image
                    onClick={copyMessage}
                    src={assets.copy_icon}
                    alt="Copy"
                    width={18}
                    height={18}
                    className="cursor-pointer"
                    loading="eager"
                  />
                  <Image
                    src={assets.regenerate_icon}
                    alt="Regenerate"
                    width={16}
                    height={16}
                    className="cursor-pointer"
                    loading="eager"
                  />
                  <Image
                    src={assets.like_icon}
                    alt="Like"
                    width={16}
                    height={16}
                    className="cursor-pointer"
                    loading="eager"
                  />
                  <Image
                    src={assets.dislike_icon}
                    alt="Dislike"
                    width={16}
                    height={16}
                    className="cursor-pointer"
                    loading="eager"
                  />
                </>
              )}
            </div>
          </div>

          {/* Message Content */}
          {role === 'user' ? (
            <span className="text-white/90 whitespace-pre-line">{content}</span>
          ) : (
            <>
              <Image
                src={assets.logo_icon}
                alt="Logo"
                width={36}
                height={36}
                className="h-9 w-9 p-1 border border-white/15 rounded-full"
                loading="eager"
              />
              <div className="space-y-4 w-full">
                <Markdown>{content}</Markdown>

                {/* Sources for web search */}
                {Array.isArray(sources) && sources.length > 0 && (
                  <div className="mt-3 border-t border-white/10 pt-2 text-xs text-gray-400">
                    <p className="mb-1 font-medium">Sources:</p>
                    <ul className="list-disc list-inside space-y-1">
                      {sources.map((src, i) => (
                        <li key={i}>
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline"
                          >
                            {src.title || src.url}
                          </a>
                          {src.description && (
                            <p className="ml-4 text-gray-500">{src.description}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export default Message;
