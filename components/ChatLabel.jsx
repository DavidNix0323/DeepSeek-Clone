import { assets } from '@/assets/assets';
import { useAppContext } from '@/context/AppContext';
import axios from 'axios';
import Image from 'next/image';
import React, { useCallback } from 'react';
import toast from 'react-hot-toast';

const ChatLabel = ({ openMenu, setOpenMenu, id, name }) => {
  const { fetchUsersChats, chats, setSelectedChat } = useAppContext();

  // 🧠 Select chat by ID
  const selectChat = useCallback(() => {
    const chatData = chats.find(chat => chat._id === id);
    if (chatData) {
      setSelectedChat(chatData);
      console.log('[Selected Chat]', chatData);
    } else {
      toast.error('Chat not found');
    }
  }, [chats, id, setSelectedChat]);

  // ✏️ Rename chat
  const renameHandler = useCallback(async () => {
    try {
      const newName = prompt('Enter new name');
      if (!newName?.trim()) return toast.error('Name cannot be empty');
      const { data } = await axios.post('/api/chat/rename', { chatId: id, name: newName });
      if (data.success) {
        fetchUsersChats();
        setOpenMenu({ id: 0, open: false });
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error?.message || 'Rename failed');
    }
  }, [id, fetchUsersChats, setOpenMenu]);

  // 🗑️ Delete chat
  const deleteHandler = useCallback(async () => {
    try {
      const confirmDelete = window.confirm('Are you sure you want to delete this chat?');
      if (!confirmDelete) return;
      const { data } = await axios.post('/api/chat/delete', { chatId: id });
      if (data.success) {
        fetchUsersChats();
        setOpenMenu({ id: 0, open: false });
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error?.message || 'Delete failed');
    }
  }, [id, fetchUsersChats, setOpenMenu]);

  // 🧠 Toggle menu visibility
  const toggleMenu = useCallback(
    (e) => {
      e.stopPropagation();
      setOpenMenu(prev => ({
        id,
        open: prev.id !== id || !prev.open,
      }));
    },
    [id, setOpenMenu]
  );

  const isOpen = openMenu.id === id && openMenu.open;

  return (
    <div
      onClick={selectChat}
      className="flex items-center justify-between p-2 text-white/80 hover:bg-white/10 rounded-lg text-sm group cursor-pointer"
    >
      {/* Chat Name */}
      <p className="truncate max-w-[80%]">{name}</p>

      {/* Menu Button */}
      <div
        onClick={toggleMenu}
        className="relative flex items-center justify-center h-6 w-6 aspect-square rounded-lg hover:bg-black/60"
      >
        <Image
          src={assets.three_dots}
          alt="Menu"
          className="w-4 opacity-70 group-hover:opacity-100"
          loading="eager"
        />

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute right-0 top-7 bg-gray-700 rounded-xl w-36 p-2 z-10 shadow-lg">
            <div
              onClick={renameHandler}
              className="flex items-center gap-3 hover:bg-white/10 px-3 py-2 rounded-lg cursor-pointer"
            >
              <Image src={assets.pencil_icon} alt="Rename" className="w-4" loading="eager" />
              <p>Rename</p>
            </div>
            <div
              onClick={deleteHandler}
              className="flex items-center gap-3 hover:bg-white/10 px-3 py-2 rounded-lg cursor-pointer"
            >
              <Image src={assets.delete_icon} alt="Delete" className="w-4" loading="eager" />
              <p>Delete</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatLabel;
