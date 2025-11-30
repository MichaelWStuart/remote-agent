import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { startVoiceSession, sendVoiceChunk, endVoiceSession } from '@/lib/api';

interface MicButtonProps {
  onTranscription?: (text: string) => void;
  disabled?: boolean;
}

export function MicButton({ onTranscription, disabled }: MicButtonProps) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceSessionIdRef = useRef<string | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      // Start voice session on server
      voiceSessionIdRef.current = await startVoiceSession();

      mediaRecorder.ondataavailable = async (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);

          // Convert to base64 and send
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = (reader.result as string).split(',')[1];
            if (voiceSessionIdRef.current) {
              await sendVoiceChunk(voiceSessionIdRef.current, base64);
            }
          };
          reader.readAsDataURL(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());

        if (voiceSessionIdRef.current) {
          setProcessing(true);
          try {
            const text = await endVoiceSession(voiceSessionIdRef.current);
            if (onTranscription && text) {
              onTranscription(text);
            }
          } catch (err) {
            console.error('Failed to end voice session:', err);
          } finally {
            setProcessing(false);
          }
        }

        voiceSessionIdRef.current = null;
      };

      mediaRecorder.start(1000); // Send chunks every second
      setRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const handleClick = () => {
    if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <Button
      type="button"
      variant={recording ? 'destructive' : 'secondary'}
      size="icon"
      onClick={handleClick}
      disabled={disabled || processing}
      title={recording ? 'Stop recording' : 'Start voice input'}
    >
      {processing ? (
        <span className="animate-spin">...</span>
      ) : recording ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="currentColor"
        >
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      )}
    </Button>
  );
}
