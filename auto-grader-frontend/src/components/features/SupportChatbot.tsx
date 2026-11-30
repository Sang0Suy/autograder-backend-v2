import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, Loader2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from 'axios';

interface ChatMessage {
    id: string;
    role: 'user' | 'bot';
    content: string;
}

export default function SupportChatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        { id: '1', role: 'bot', content: 'Chào bạn! Mình là Trợ lý AI của AutoGrader. Mình có thể giúp gì cho bạn trong việc tạo đề, chấm thi hay quản lý lớp học?' }
    ]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);

    const handleSendMessage = async () => {
        if (!inputText.trim() || isTyping) return;

        const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: inputText.trim() };
        setMessages(prev => [...prev, userMsg]);
        setInputText('');
        setIsTyping(true);

        try {
            const response = await axios.post('/api/Chatbot/ask', { message: userMsg.content });
            const botReply = response.data?.reply || "Mình chưa nhận được phản hồi từ hệ thống AI.";
            setMessages(prev => [...prev, { id: Date.now().toString(), role: 'bot', content: botReply }]);
        } catch {
            setMessages(prev => [...prev, { id: Date.now().toString(), role: 'bot', content: 'Xin lỗi, hệ thống AI đang bận. Vui lòng thử lại sau.' }]);
        } finally {
            setIsTyping(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-[9999]">
            {isOpen ? (
                <div className="w-80 sm:w-96 h-[480px] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white p-4 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <Bot className="w-6 h-6" />
                            <div>
                                <h3 className="font-bold text-sm">AutoGrader AI</h3>
                                <p className="text-xs text-indigo-100">Đang trực tuyến</p>
                            </div>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-1.5 rounded-full transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
                        {messages.map(msg => (
                            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed ${
                                    msg.role === 'user'
                                        ? 'bg-indigo-600 text-white rounded-br-sm'
                                        : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm shadow-sm'
                                }`}>
                                    {msg.content}
                                </div>
                            </div>
                        ))}
                        {isTyping && (
                            <div className="flex justify-start">
                                <div className="bg-white border border-slate-200 px-4 py-2.5 rounded-2xl rounded-bl-sm shadow-sm flex items-center gap-2 text-xs text-slate-500">
                                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                    AI đang suy nghĩ...
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
                        <Input
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            placeholder="Hỏi AI về cách sử dụng hệ thống..."
                            disabled={isTyping}
                            className="rounded-full bg-slate-50 border-slate-200"
                        />
                        <Button
                            onClick={handleSendMessage}
                            disabled={isTyping || !inputText.trim()}
                            size="icon"
                            className="rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shrink-0"
                        >
                            <Send className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            ) : (
                <button
                    onClick={() => setIsOpen(true)}
                    className="w-14 h-14 rounded-full bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xl hover:shadow-2xl hover:scale-105 transition-all flex items-center justify-center"
                    aria-label="Mở trợ lý AI"
                >
                    <MessageCircle className="w-7 h-7" />
                </button>
            )}
        </div>
    );
}
