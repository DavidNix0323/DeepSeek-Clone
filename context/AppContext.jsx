"use client";
import { useAuth, useUser } from "@clerk/nextjs";
import axios from "axios";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

export const AppContext = createContext();

export const useAppContext = () => useContext(AppContext);

export const AppContextProvider = ({ children }) => {
  const { user } = useUser();
  const { getToken } = useAuth();

  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);

  const createNewChat = async () => {
    try {
      if (!user) return null;
      const token = await getToken();

      await axios.post("/api/chat/create", {}, {
        headers: { Authorization: `Bearer ${token}` },
      });

      await fetchUsersChats(); // retry after creation
    } catch (error) {
      toast.error(error.message || "Failed to create chat");
      console.error("[Create Chat Error]", error);
    }
  };

  const fetchUsersChats = async () => {
    try {
      const token = await getToken();
      const { data } = await axios.get("/api/chat/get", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!data.success) {
        toast.error(data.message || "Failed to fetch chats");
        return;
      }

      const sortedChats = [...data.data].sort(
        (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
      );

      setChats(sortedChats);

      if (sortedChats.length === 0) {
        await createNewChat(); // create and retry
      } else {
        setSelectedChat(sortedChats[0]); // always keep pointer fresh
        console.log("[Selected Chat]", sortedChats[0]);
      }
    } catch (error) {
      toast.error(error.message || "Chat fetch failed");
      console.error("[Fetch Chats Error]", error);
    }
  };

  useEffect(() => {
    if (user) fetchUsersChats();
  }, [user]);

  const contextValue = useMemo(() => ({
    user,
    chats,
    setChats,
    selectedChat,
    setSelectedChat,
    fetchUsersChats,
    createNewChat,
  }), [user, chats, selectedChat]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};
