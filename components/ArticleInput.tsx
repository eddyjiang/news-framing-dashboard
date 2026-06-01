'use client';
import { useState } from 'react';
import { Search, FileText, Loader2 } from 'lucide-react';

interface Props {
  onSubmit: (payload: { url?: string; pastedText?: string; pastedTitle?: string }) => void;
  loading: boolean;
}

export default function ArticleInput({ onSubmit, loading }: Props) {
  const [mode, setMode] = useState<'url' | 'paste'>('url');
  const [url, setUrl] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [pastedTitle, setPastedTitle] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'url' && url.trim()) {
      onSubmit({ url: url.trim() });
    } else if (mode === 'paste' && pastedText.trim()) {
      onSubmit({ pastedText: pastedText.trim(), pastedTitle: pastedTitle.trim() || 'Untitled' });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      {/* Mode toggle */}
      <div className="flex gap-0.5 mb-4 p-1 bg-surface2 rounded-lg w-fit border border-border">
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all border ${
            mode === 'url'
              ? 'bg-surface text-text shadow-sm border-border'
              : 'border-transparent text-muted hover:text-text'
          }`}
        >
          <Search className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" />
          URL
        </button>
        <button
          type="button"
          onClick={() => setMode('paste')}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all border ${
            mode === 'paste'
              ? 'bg-surface text-text shadow-sm border-border'
              : 'border-transparent text-muted hover:text-text'
          }`}
        >
          <FileText className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" />
          Paste text
        </button>
      </div>

      {mode === 'url' ? (
        <div className="flex gap-2.5">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://nytimes.com/…"
            className="flex-1 px-4 py-2.5 bg-surface border border-border rounded-lg text-text placeholder-faint focus:outline-none focus:ring-2 focus:ring-text/10 focus:border-muted text-sm transition-colors"
            disabled={loading}
            autoFocus
          />
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="px-5 py-2.5 bg-text text-bg font-semibold rounded-lg text-sm disabled:opacity-30 hover:opacity-80 transition-opacity flex items-center gap-2 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <input
            type="text"
            value={pastedTitle}
            onChange={(e) => setPastedTitle(e.target.value)}
            placeholder="Article title (optional)"
            className="px-4 py-2.5 bg-surface border border-border rounded-lg text-text placeholder-faint focus:outline-none focus:ring-2 focus:ring-text/10 focus:border-muted text-sm transition-colors"
            disabled={loading}
          />
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Paste the article text here…"
            rows={6}
            className="px-4 py-3 bg-surface border border-border rounded-lg text-text placeholder-faint focus:outline-none focus:ring-2 focus:ring-text/10 focus:border-muted text-sm resize-none transition-colors"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !pastedText.trim()}
            className="self-end px-5 py-2.5 bg-text text-bg font-semibold rounded-lg text-sm disabled:opacity-30 hover:opacity-80 transition-opacity flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>
      )}
    </form>
  );
}
