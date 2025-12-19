import React, { useRef, useState } from 'react';
import { ArticleType, InputState, InputType, SourceItem, Platform } from '../types';
import { extractTextFromPdf } from '../services/geminiService';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Youtube,
  FileUp,
  TrendingUp,
  ArrowRight,
  X,
  Plus,
  Globe,
  Linkedin,
  MessageCircle,
  Layout,
  PlayCircle,
  Link,
  ClipboardPaste,
  Check
} from 'lucide-react';

interface StepInputProps {
  inputState: InputState;
  setInputState: React.Dispatch<React.SetStateAction<InputState>>;
  onNext: () => void;
}

type InputMode = 'TEXT' | 'LINK' | null;

const StepInput: React.FC<StepInputProps> = ({ inputState, setInputState, onNext }) => {
  const { t } = useTranslation();
  const [inputMode, setInputMode] = useState<InputMode>(null);
  const [sourceInputValue, setSourceInputValue] = useState('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Robust YouTube ID Extractor
  // Supports: Shorts, Embeds, youtu.be, standard watch URLs
  const getYouTubeVideoId = (url: string): string | null => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  // Helper to clean generic URLs (remove tracking params)
  const cleanGenericUrl = (urlObj: URL): string => {
    const paramsToRemove = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'si'];
    paramsToRemove.forEach(param => urlObj.searchParams.delete(param));
    return urlObj.toString();
  };

  // Helper to generate a readable preview title from URL metadata
  const getUrlMetadata = (urlObj: URL): string => {
    const hostname = urlObj.hostname.replace(/^www\./, '');

    // Try to get title from the path slug
    const pathSegments = urlObj.pathname.split('/').filter(p => p.length > 0 && p !== 'index.html' && p !== 'home');

    if (pathSegments.length > 0) {
      const lastSegment = pathSegments[pathSegments.length - 1];
      // Convert slugs like "my-article-title" to "My Article Title"
      let readableTitle = lastSegment
        .replace(/[-_]/g, ' ')
        .replace(/\.html?$/, '')
        .replace(/\b\w/g, l => l.toUpperCase());

      if (readableTitle.length > 3 && readableTitle.length < 60) {
        return `${readableTitle} | ${hostname}`;
      }
    }

    return `${hostname}${urlObj.pathname !== '/' ? urlObj.pathname : ''}`;
  };

  const addSource = (source: SourceItem) => {
    setInputState(prev => ({ ...prev, sources: [...prev.sources, source] }));
    resetSourceInput();
  };

  const removeSource = (id: string) => {
    setInputState(prev => ({ ...prev, sources: prev.sources.filter(s => s.id !== id) }));
  };

  const resetSourceInput = () => {
    setSourceInputValue('');
    setInputMode(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddTextSource = () => {
    if (!sourceInputValue.trim()) return;
    addSource({
      id: Date.now().toString(),
      type: InputType.TEXT,
      content: sourceInputValue,
      preview: sourceInputValue.substring(0, 60) + (sourceInputValue.length > 60 ? '...' : '')
    });
  };

  const handleAddLink = () => {
    let rawInput = sourceInputValue.trim();
    if (!rawInput) return;

    // Auto-prepend https:// if missing
    if (!/^https?:\/\//i.test(rawInput)) {
      rawInput = 'https://' + rawInput;
    }

    try {
      const videoId = getYouTubeVideoId(rawInput);

      if (videoId) {
        addSource({
          id: Date.now().toString(),
          type: InputType.YOUTUBE,
          content: `https://www.youtube.com/watch?v=${videoId}`,
          preview: `YouTube Video (${videoId})`
        });
      } else {
        const urlObj = new URL(rawInput);
        const cleanedUrl = cleanGenericUrl(urlObj);
        const previewTitle = getUrlMetadata(urlObj);

        addSource({
          id: Date.now().toString(),
          type: InputType.URL,
          content: cleanedUrl,
          preview: previewTitle
        });
      }
    } catch (e) {
      // Fallback for invalid URLs that might just be text
      console.warn("Invalid URL input, treating as text/search query if intended?");
      // Alternatively, we could show an error. For now, we just don't add it.
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setIsProcessingFile(true);
      try {
        const extractedText = await extractTextFromPdf(file);

        addSource({
          id: Date.now().toString(),
          type: InputType.PDF,
          content: extractedText,
          fileName: file.name,
          preview: `${file.name}`
        });
      } catch (err) {
        console.error("Error reading file", err);
        alert("Failed to extract text from PDF. Please check the file.");
      } finally {
        setIsProcessingFile(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    }
  };

  const renderSourceIconOrThumbnail = (source: SourceItem) => {
    if (source.type === InputType.YOUTUBE) {
      const videoId = getYouTubeVideoId(source.content);
      if (videoId) {
        return (
          <div className="w-10 h-10 rounded-lg bg-black relative overflow-hidden shrink-0 shadow-sm border border-gray-100 group-hover:border-gray-300 transition-colors">
            <img
              src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
              alt="Thumbnail"
              className="w-full h-full object-cover opacity-90"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <PlayCircle size={16} className="text-white fill-black/40 drop-shadow-md" />
            </div>
          </div>
        );
      }
      return <div className="shrink-0 w-10 h-10 rounded-lg bg-red-50 text-red-500 flex items-center justify-center"><Youtube size={20} /></div>;
    }

    let icon;
    let colorClass = "bg-gray-100 text-gray-500";

    switch (source.type) {
      case InputType.TEXT: icon = <FileText size={20} />; break;
      case InputType.URL: icon = <Globe size={20} />; colorClass = "bg-blue-50 text-blue-600"; break;
      case InputType.PDF: icon = <FileUp size={20} />; colorClass = "bg-orange-50 text-orange-600"; break;
      default: icon = <FileText size={20} />;
    }

    return (
      <div className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${colorClass} border border-transparent group-hover:border-black/5 transition-colors`}>
        {icon}
      </div>
    );
  };

  return (
    <div className="animate-fade-in-up max-w-2xl mx-auto space-y-10">

      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white tracking-tight">{t('input.topic_label')}</h1>
        <p className="text-gray-500 dark:text-gray-400 text-lg">{t('input.source_label')}</p>
      </div>

      {/* Main Composer Section */}
      <div className="space-y-6">

        {/* 1. Instructions / Prompt */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1">{t('steps.input')}</label>
          <div className="relative group">
            <textarea
              placeholder={t('input.topic_placeholder')}
              className="w-full min-h-[140px] p-6 pb-8 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:focus:ring-brand-500/20 outline-none resize-none text-lg placeholder:text-gray-300 dark:placeholder:text-gray-600 transition-all text-gray-800 dark:text-gray-100 leading-relaxed"
              value={inputState.userPrompt}
              onChange={(e) => setInputState(prev => ({ ...prev, userPrompt: e.target.value }))}
            />
            {inputState.userPrompt.length === 0 && (
              <div className="absolute top-6 right-6 pointer-events-none text-gray-300">
                <FileText size={24} strokeWidth={1.5} />
              </div>
            )}
            <div className={`absolute bottom-3 right-5 text-xs font-medium transition-colors duration-200 pointer-events-none ${inputState.userPrompt.length > 0 ? 'text-gray-400' : 'text-transparent'}`}>
              {inputState.userPrompt.length} chars
            </div>
          </div>
        </div>

        {/* 2. Reference Materials (Sources) */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1">{t('input.source_label')}</label>

          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">

            {/* Source List */}
            {inputState.sources.length > 0 && (
              <div className="divide-y divide-gray-100">
                {inputState.sources.map((source) => (
                  <div key={source.id} className="group flex items-center justify-between p-3 pl-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-4 overflow-hidden">
                      {renderSourceIconOrThumbnail(source)}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate pr-4">
                          {source.type === InputType.PDF ? source.fileName : (source.type === InputType.TEXT ? 'Text Snippet' : source.content)}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {source.type === InputType.YOUTUBE ? 'YouTube Video' : (source.type === InputType.PDF ? 'PDF Document' : source.preview)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeSource(source.id)}
                      className="text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full p-2 transition-all mr-1"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State / Toolbar Area */}
            {inputState.sources.length === 0 && !inputMode && (
              <div className="p-8 text-center bg-gray-50/30 dark:bg-gray-800/50">
                <p className="text-sm text-gray-400 mb-4">{t('input.source_label')}</p>
                <div className="flex justify-center gap-3">
                  <button onClick={() => setInputMode('LINK')} className="px-4 py-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 shadow-sm hover:border-brand-500 hover:text-brand-600 dark:hover:text-white transition-all flex items-center gap-2">
                    <Link size={16} /> {t('input.add_url')}
                  </button>
                  <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 shadow-sm hover:border-brand-500 hover:text-brand-600 dark:hover:text-white transition-all flex items-center gap-2">
                    <FileUp size={16} /> {t('input.add_pdf')}
                  </button>
                  <button onClick={() => setInputMode('TEXT')} className="px-4 py-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 shadow-sm hover:border-brand-500 hover:text-brand-600 dark:hover:text-white transition-all flex items-center gap-2">
                    <ClipboardPaste size={16} /> Text
                  </button>
                </div>
              </div>
            )}

            {/* Input Forms */}
            {inputMode && (
              <div className="p-3 bg-gray-50/50 dark:bg-gray-800/50 animate-fade-in-up border-t border-gray-100 dark:border-gray-700">
                {inputMode === 'LINK' ? (
                  <div className="flex gap-2">
                    <input
                      type="url"
                      autoFocus
                      placeholder="Paste URL (YouTube, Web Article)..."
                      className="flex-1 bg-white dark:bg-gray-700 p-3 rounded-xl border border-gray-200 dark:border-gray-600 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none text-sm shadow-sm text-gray-900 dark:text-white placeholder:text-gray-400"
                      value={sourceInputValue}
                      onChange={e => setSourceInputValue(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddLink()}
                    />
                    <button onClick={handleAddLink} disabled={!sourceInputValue.trim()} className="px-4 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-medium text-sm hover:bg-black dark:hover:bg-gray-200 disabled:opacity-50 shadow-sm">Add</button>
                    <button onClick={resetSourceInput} className="px-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <textarea
                      autoFocus
                      placeholder="Paste background text here..."
                      className="w-full h-32 bg-white dark:bg-gray-700 p-3 rounded-xl border border-gray-200 dark:border-gray-600 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none resize-none text-sm shadow-sm text-gray-900 dark:text-white placeholder:text-gray-400"
                      value={sourceInputValue}
                      onChange={e => setSourceInputValue(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button onClick={resetSourceInput} className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">Cancel</button>
                      <button onClick={handleAddTextSource} disabled={!sourceInputValue.trim()} className="px-4 py-2 bg-gray-900 dark:bg-white text-white dark:text-black rounded-lg text-sm font-medium hover:bg-black dark:hover:bg-gray-200 disabled:opacity-50 shadow-sm">Add Text</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Collapsed Toolbar (Only visible when items exist and not in input mode) */}
            {inputState.sources.length > 0 && !inputMode && (
              <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 flex gap-2">
                <button onClick={() => setInputMode('LINK')} className="text-xs font-medium text-gray-500 hover:text-brand-600 py-1.5 px-3 rounded-md hover:bg-white transition-all flex items-center gap-1.5">
                  <Plus size={14} /> Add Link
                </button>
                <div className="w-px h-6 bg-gray-200 my-auto"></div>
                <button onClick={() => fileInputRef.current?.click()} className="text-xs font-medium text-gray-500 hover:text-brand-600 py-1.5 px-3 rounded-md hover:bg-white transition-all flex items-center gap-1.5">
                  <FileUp size={14} /> PDF
                </button>
                <div className="w-px h-6 bg-gray-200 my-auto"></div>
                <button onClick={() => setInputMode('TEXT')} className="text-xs font-medium text-gray-500 hover:text-brand-600 py-1.5 px-3 rounded-md hover:bg-white transition-all flex items-center gap-1.5">
                  <ClipboardPaste size={14} /> Text
                </button>
              </div>
            )}

            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
            />
          </div>
        </div>

      </div>

      {/* 3. Configuration / Settings */}
      <div className="pt-6 border-t border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-8">

        {/* Platform */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1">{t('input.platform_label')}</label>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: Platform.LINKEDIN, label: 'LinkedIn', icon: Linkedin, color: 'text-blue-600' },
              { id: Platform.WECHAT, label: 'WeChat OA', icon: MessageCircle, color: 'text-green-600' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setInputState(prev => ({ ...prev, platform: p.id }))}
                className={`
                    relative p-3 rounded-xl border text-left transition-all duration-200 flex flex-col gap-2 hover:shadow-md
                    ${inputState.platform === p.id
                    ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20 ring-1 ring-brand-500/20'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'}
                  `}
              >
                <div className="flex justify-between items-start w-full">
                  <p.icon size={20} className={inputState.platform === p.id ? p.color : 'text-gray-400 dark:text-gray-500'} />
                  {inputState.platform === p.id && <div className="w-2 h-2 rounded-full bg-brand-500"></div>}
                </div>
                <span className={`text-sm font-semibold ${inputState.platform === p.id ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Style (Segmented Control) */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1">{t('input.type_label')}</label>
          <div className="bg-gray-100 dark:bg-gray-700 p-1 rounded-xl flex relative">
            {/* Sliding background could be implemented with framer-motion, but simple conditional rendering works for MVP */}
            <button
              onClick={() => setInputState(prev => ({ ...prev, articleType: ArticleType.TRENDING }))}
              className={`
                  flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2
                  ${inputState.articleType === ArticleType.TRENDING
                  ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}
                `}
            >
              <TrendingUp size={16} className={inputState.articleType === ArticleType.TRENDING ? 'text-brand-600' : ''} />
              {t('input.types.trending')}
            </button>
            <button
              onClick={() => setInputState(prev => ({ ...prev, articleType: ArticleType.DEEP_ANALYSIS }))}
              className={`
                   flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2
                  ${inputState.articleType === ArticleType.DEEP_ANALYSIS
                  ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}
                `}
            >
              <Layout size={16} className={inputState.articleType === ArticleType.DEEP_ANALYSIS ? 'text-brand-600' : ''} />
              {t('input.types.deep_analysis')}
            </button>
          </div>
          <p className="text-xs text-gray-400 pl-1">
            {inputState.articleType === ArticleType.TRENDING
              ? "Short, punchy, viral-ready content optimized for engagement."
              : "Structured, insightful, and comprehensive deep dives."}
          </p>
        </div>

      </div>

      <div className="pt-6">
        <button
          onClick={onNext}
          disabled={!inputState.userPrompt.trim() && inputState.sources.length === 0}
          className="w-full py-4 bg-gray-900 dark:bg-white text-white dark:text-black rounded-2xl font-bold text-lg hover:bg-black dark:hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-[0.99] flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
        >
          {t('input.next_button')}
          <ArrowRight size={20} />
        </button>
      </div>

    </div>
  );
};

export default StepInput;