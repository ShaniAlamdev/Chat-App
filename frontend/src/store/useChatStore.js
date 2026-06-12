import { create } from 'zustand'
import toast from 'react-hot-toast'
import { axiosInstance } from '../lib/axios'
import { useAuthStore } from './useAuthStore'

export const useChatStore = create((set, get) => ({
    messages: [],
    users: [],
    selectedUser: null,
    isUsersLoading: false,
    isMessagesLoading: false,
    isTyping: false,
    typingUserId: null,
    unreadMessages: {},

    getUsers: async () => {
        set({ isUsersLoading: true })
        try {
            const res = await axiosInstance.get('/messages/users')
            set({ users: res.data })
        } catch (error) {
            toast.error(error.response.data.message)
        } finally {
            set({ isUsersLoading: false })
        }
    },

    getMessages: async (userId) => {
        set({ isMessagesLoading: true })
        try {
            const res = await axiosInstance.get(`/messages/${userId}`)
            set({ messages: res.data })
        } catch (error) {
            toast.error(error.response.data.message)
        } finally {
            set({ isMessagesLoading: false })
        }
    },
    sendMessage: async (messageData) => {
        const { selectedUser, messages } = get()
        try {
            const res = await axiosInstance.post(
                `/messages/send/${selectedUser._id}`,
                messageData
            )
            set({ messages: [...messages, res.data] })
        } catch (error) {
            toast.error(error.response.data.message)
        }
    },

    subscribeToMessages: () => {
        const socket = useAuthStore.getState().socket

        // remove previous listeners to avoid duplicates
        socket.off('newMessage')
        socket.off('typing')
        socket.off('stopTyping')

        socket.on('newMessage', (newMessage) => {
            const { selectedUser, messages, unreadMessages } = get()

            if (selectedUser?._id === newMessage.senderId) {
                set({ messages: [...messages, newMessage] })
            } else {
                set({
                    unreadMessages: {
                        ...unreadMessages,
                        [newMessage.senderId]:
                            (unreadMessages[newMessage.senderId] || 0) + 1,
                    },
                })
            }
        })

        // typing: set typingUserId to the sender's id
        socket.on('typing', (senderId) => {
            set({ typingUserId: senderId })
        })

        // stopTyping: only clear if it was the same user
        socket.on('stopTyping', (senderId) => {
            const { typingUserId } = get()
            if (typingUserId === senderId) {
                set({ typingUserId: null })
            }
        })
    },

    unsubscribeFromMessages: () => {
        const socket = useAuthStore.getState().socket
        socket.off('newMessage')
        socket.off('typing')
        socket.off('stopTyping')
    },

    
    setSelectedUser: (selectedUser) => {
        // clear unread count when opening that chat
        const { unreadMessages, typingUserId } = get()
        if (selectedUser && unreadMessages[selectedUser._id]) {
            const updated = { ...unreadMessages }
            delete updated[selectedUser._id]
            set({ unreadMessages: updated })
        }

        // also clear typing indicator if opening the chat of the typing user
        if (selectedUser && typingUserId === selectedUser._id) {
            set({ typingUserId: null })
        }

        set({ selectedUser })
    },
}))
