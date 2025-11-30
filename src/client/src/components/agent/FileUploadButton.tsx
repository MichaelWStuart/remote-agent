import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { uploadFiles } from '@/lib/api';

interface FileUploadButtonProps {
  onUpload?: (files: { id: string; originalName: string }[]) => void;
  disabled?: boolean;
}

export function FileUploadButton({ onUpload, disabled }: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const uploaded = await uploadFiles(files);
      if (onUpload) {
        onUpload(uploaded);
      }
    } catch (err) {
      console.error('Failed to upload files:', err);
    } finally {
      setUploading(false);
      // Reset input so same file can be selected again
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={handleClick}
        disabled={disabled || uploading}
        title="Upload screenshot"
      >
        {uploading ? (
          <span className="animate-spin">...</span>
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
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" x2="12" y1="3" y2="15" />
          </svg>
        )}
      </Button>
    </>
  );
}
