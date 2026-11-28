'use client';

import * as React from 'react';
import Image from 'next/image';
import { Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function ImageUpload({
  value,
  onChange,
  className,
  label = 'Upload image',
}: {
  value?: string;
  onChange: (url: string) => void;
  className?: string;
  label?: string;
}) {
  const [loading, setLoading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Upload failed');
      onChange(json.url);
      toast.success('Image uploaded');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Preview" className="h-full w-full object-cover" />
        ) : (
          <Upload className="h-5 w-5 text-muted-foreground" />
        )}
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="text-left text-sm font-medium text-primary hover:underline"
        >
          {value ? 'Replace image' : label}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">PNG, JPG up to 5MB</span>
        )}
      </div>
    </div>
  );
}

export function FileUpload({
  value,
  onChange,
  accept = '.pdf,.doc,.docx,.jpg,.png',
  label = 'Upload file',
}: {
  value?: string;
  onChange: (url: string) => void;
  accept?: string;
  label?: string;
}) {
  const [loading, setLoading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setLoading(true);
          try {
            const fd = new FormData();
            fd.append('file', file);
            const res = await fetch('/api/upload', { method: 'POST', body: fd });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message || 'Upload failed');
            onChange(json.url);
            toast.success('File uploaded');
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Upload failed');
          } finally {
            setLoading(false);
          }
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {value ? 'Replace file' : label}
      </button>
      {value ? (
        <a href={value} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
          View file
        </a>
      ) : null}
    </div>
  );
}
