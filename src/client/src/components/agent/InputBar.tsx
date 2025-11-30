import React, { useState, useRef, useEffect } from 'react';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { MicButton } from './MicButton';
import { FileUploadButton } from './FileUploadButton';

interface InputBarProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export function InputBar({ onSend, disabled }: InputBarProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTranscription = (transcribedText: string) => {
    if (transcribedText) {
      onSend(transcribedText);
    }
  };

  const handleUpload = (files: { id: string; originalName: string }[]) => {
    // Show uploaded files in input or send notification
    const fileNames = files.map((f) => f.originalName).join(', ');
    console.log('Uploaded:', fileNames);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [text]);

  return (
    <div className="border-t border-border p-2 bg-card">
      <div className="flex gap-2 items-end">
        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Ctrl+Enter to send)"
          disabled={disabled}
          className="flex-1 min-h-[40px] max-h-[150px] resize-none"
          rows={1}
        />
        <div className="flex gap-1">
          <MicButton onTranscription={handleTranscription} disabled={disabled} />
          <FileUploadButton onUpload={handleUpload} disabled={disabled} />
          <Button
            onClick={handleSend}
            disabled={disabled || !text.trim()}
            size="icon"
          >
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
              <path d="m22 2-7 20-4-9-9-4Z" />
              <path d="M22 2 11 13" />
            </svg>
          </Button>
        </div>
      </div>
    </div>
  );
}
