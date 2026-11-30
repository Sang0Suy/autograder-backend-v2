import { useState, useRef } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

interface VoiceRecorderProps {
    onTranscriptionComplete: (text: string) => void;
}

export default function VoiceRecorder({ onTranscriptionComplete }: VoiceRecorderProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<BlobPart[]>([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: { noiseSuppression: true, echoCancellation: true }
            });

            const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                ? 'audio/webm;codecs=opus'
                : MediaRecorder.isTypeSupported('audio/webm')
                    ? 'audio/webm'
                    : '';

            const mediaRecorder = preferredMime
                ? new MediaRecorder(stream, { mimeType: preferredMime })
                : new MediaRecorder(stream);

            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                const chunkType = preferredMime ? preferredMime.split(';')[0] : (mediaRecorder.mimeType?.split(';')[0] || 'audio/webm');
                const audioBlob = new Blob(audioChunksRef.current, { type: chunkType });
                stream.getTracks().forEach(track => track.stop());

                if (audioBlob.size < 1500) {
                    toast.error("Bản ghi âm quá ngắn hoặc micro chưa thu được tiếng. Vui lòng thử lại!");
                    return;
                }

                await processAudio(audioBlob);
            };

            mediaRecorder.start(250);
            setIsRecording(true);
        } catch (error) {
            toast.error("Vui lòng cấp quyền sử dụng Microphone!");
            console.error(error);
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const processAudio = async (audioBlob: Blob) => {
        setIsProcessing(true);
        const toastId = toast.loading("🤖 AI đang nghe và viết lại nhận xét...");
        try {
            const formData = new FormData();
            formData.append('audioFile', audioBlob, 'recording.webm');

            // Không tự ép Content-Type để Axios/trình duyệt tự gắn boundary chính xác
            const response = await axios.post('/api/Tutor/voice-to-text', formData);

            if (response.data && response.data.text) {
                toast.success("Đã hoàn thiện văn bản!", { id: toastId });
                onTranscriptionComplete(response.data.text);
            } else {
                toast.error("Không nhận được văn bản từ AI.", { id: toastId });
            }
        } catch (error) {
            console.error(error);
            let msg = "Lỗi khi xử lý giọng nói. Vui lòng thử lại.";
            if (axios.isAxiosError(error)) {
                msg = error.response?.data?.message || (typeof error.response?.data === 'string' ? error.response.data : msg);
            }
            toast.error(msg, { id: toastId });
        } finally {
            setIsProcessing(false);
        }
    };

    if (isProcessing) {
        return (
            <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs cursor-not-allowed"
            >
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang bóc băng AI...
            </button>
        );
    }

    if (isRecording) {
        return (
            <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold text-xs shadow-md animate-pulse transition-all"
            >
                <Square className="w-3.5 h-3.5 fill-current" />
                Dừng &amp; Xử lý
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all"
        >
            <Mic className="w-4 h-4" />
            Đọc nhận xét
        </button>
    );
}
