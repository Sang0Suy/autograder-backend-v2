import { useState, useEffect, useRef } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import * as signalR from '@microsoft/signalr';
import { toast } from 'sonner';
import { SIGNALR_HUB_URL } from '@/lib/apiConfig';

interface Notification {
    id: string;
    message: string;
    time: Date;
    isRead: boolean;
}

export default function NotificationBell() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(SIGNALR_HUB_URL, {
                accessTokenFactory: () => localStorage.getItem('token') || ''
            })
            .withAutomaticReconnect()
            .build();

        connection.start()
            .then(() => console.log("🔔 SignalR Connected for Notifications"))
            .catch(err => console.error("SignalR Connection Error: ", err));

        connection.on("ReceiveNotification", (message: string) => {
            const newNotif: Notification = {
                id: Date.now().toString(),
                message,
                time: new Date(),
                isRead: false
            };
            setNotifications(prev => [newNotif, ...prev]);
            setUnreadCount(prev => prev + 1);
            toast(message, { icon: '🔔' });
        });

        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            connection.stop();
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const toggleDropdown = () => {
        setIsOpen(!isOpen);
        if (!isOpen) {
            setUnreadCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        }
    };

    const clearAll = () => setNotifications([]);

    return (
        <div className="relative z-50" ref={dropdownRef}>
            <button
                onClick={toggleDropdown}
                className="relative p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-600 outline-none"
                aria-label="Thông báo"
            >
                <Bell className="w-6 h-6" />
                {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-black leading-none text-white transform translate-x-1/4 -translate-y-1/4 bg-red-500 rounded-full">
                        {unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                        <span className="font-bold text-slate-800 text-sm">Thông báo</span>
                        {notifications.length > 0 && (
                            <button
                                onClick={clearAll}
                                className="text-xs text-indigo-600 hover:underline font-semibold"
                            >
                                Xóa tất cả
                            </button>
                        )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                        {notifications.length === 0 ? (
                            <div className="p-6 text-center text-sm text-slate-400">
                                Chưa có thông báo mới.
                            </div>
                        ) : (
                            notifications.map(n => (
                                <div key={n.id} className="p-3.5 hover:bg-slate-50 flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="text-sm text-slate-700 font-medium">{n.message}</p>
                                        <span className="text-xs text-slate-400">
                                            {n.time.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
