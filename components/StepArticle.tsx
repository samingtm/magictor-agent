import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Copy, RotateCcw, Check, ArrowLeft, Edit2, Eye, Layout, FileText, Zap } from 'lucide-react';
import { CarouselData, Platform } from '../types';
import CarouselPreview from './CarouselPreview';
import { useTranslation } from 'react-i18next';

interface StepArticleProps {
  content: string;
  isGenerating: boolean;
  onReset: () => void;
  // New props for enhancements
  shortVariations: string;
  carouselData: CarouselData | null;
  isGeneratingExtra: boolean;
  onGenerateShortPosts: () => void;
  onGenerateCarousel: () => void;
  platform: Platform;
}

type ViewMode = 'ARTICLE' | 'CAROUSEL';
type TextMode = 'LONG' | 'SHORT';

const StepArticle: React.FC<StepArticleProps> = ({
  content,
  isGenerating,
  onReset,
  shortVariations,
  carouselData,
  isGeneratingExtra,
  onGenerateShortPosts,
  onGenerateCarousel,
  platform
}) => {
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<ViewMode>('ARTICLE');
  const [textMode, setTextMode] = useState<TextMode>('LONG');

  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [localContent, setLocalContent] = useState(content);

  // Sync logic
  useEffect(() => {
    if (!isEditing && textMode === 'LONG') {
      setLocalContent(content);
    }
  }, [content, isEditing, textMode]);

  useEffect(() => {
    if (!isEditing && textMode === 'SHORT' && shortVariations) {
      setLocalContent(shortVariations);
    }
  }, [shortVariations, isEditing, textMode]);

  const handleCopy = (text?: string) => {
    navigator.clipboard.writeText(text || localContent || (textMode === 'LONG' ? content : shortVariations));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleEdit = () => {
    setIsEditing(!isEditing);
  };

  const handleTextModeChange = (mode: TextMode) => {
    setTextMode(mode);
    setIsEditing(false); // Reset edit mode when switching
    if (mode === 'SHORT' && !shortVariations) {
      onGenerateShortPosts();
    }
    setLocalContent(mode === 'LONG' ? content : shortVariations);
  };

  const handleCarouselTabClick = () => {
    setViewMode('CAROUSEL');
    if (!carouselData) {
      onGenerateCarousel();
    }
  };

  return (
    <div className="flex flex-col h-full animate-fade-in-up">
      {/* Top Navigation / Tabs */}
      <div className="flex items-center justify-between mb-6 pb-2 border-b border-gray-100 dark:border-gray-700">
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setViewMode('ARTICLE')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'ARTICLE' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <FileText size={16} /> Article
          </button>
          {platform !== Platform.WECHAT && (
            <button
              onClick={handleCarouselTabClick}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === 'CAROUSEL' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Layout size={16} /> Carousel
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button onClick={onReset} className="text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors flex items-center gap-2 text-sm font-medium">
            <ArrowLeft size={16} /> {t('result.reset')}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 relative flex flex-col min-h-0 overflow-hidden">

        {/* Progress Bar (Global) */}
        {(isGenerating || isGeneratingExtra) && (
          <div className="w-full h-1 bg-gray-100 overflow-hidden shrink-0">
            <div className="h-full bg-brand-600 animate-progress-indeterminate"></div>
          </div>
        )}

        {viewMode === 'ARTICLE' && (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Text Options Toolbar */}
            <div className="flex justify-between items-center mb-4 px-1 shrink-0 pt-4">
              <div className="flex gap-2 text-xs">
                <button
                  onClick={() => handleTextModeChange('LONG')}
                  className={`px-3 py-1.5 rounded-full border transition-all ${textMode === 'LONG' ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                >
                  Original
                </button>
                {platform !== Platform.WECHAT && (
                  <button
                    onClick={() => handleTextModeChange('SHORT')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all ${textMode === 'SHORT' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                  >
                    <Zap size={12} /> 3 Short Variations
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                {!isGenerating && (localContent || textMode === 'LONG') && (
                  <>
                    <button onClick={toggleEdit} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${isEditing ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                      {isEditing ? <Eye size={14} /> : <Edit2 size={14} />}
                      {isEditing ? 'Preview' : 'Edit'}
                    </button>
                    <button onClick={() => handleCopy()} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${copied ? 'bg-green-100 text-green-700' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? t('result.copied') : t('result.copy')}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Editor / Markdown */}
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
              {isEditing ? (
                <textarea
                  className="w-full h-full p-4 text-base font-mono text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none resize-none transition-all"
                  value={localContent}
                  onChange={(e) => setLocalContent(e.target.value)}
                  placeholder="Edit content..."
                />
              ) : (
                <div className="prose prose-lg dark:prose-invert prose-slate max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-headings:text-gray-900 dark:prose-headings:text-white prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-p:leading-relaxed prose-a:text-brand-600 prose-a:no-underline hover:prose-a:underline prose-strong:text-gray-900 dark:prose-strong:text-white prose-li:text-gray-600 dark:prose-li:text-gray-300">
                  {/* Short Output Handling: Split into cards if separator detected */}
                  {textMode === 'SHORT' && localContent && localContent.includes('---OPTION BREAK---') ? (
                    <div className="space-y-6">
                      {localContent.split('---OPTION BREAK---').map((optionText, idx) => {
                        const trimmed = optionText.trim();
                        if (!trimmed) return null;
                        // Simple heuristics to identify titles if present, or just show text
                        return (
                          <div key={idx} className="p-6 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-shadow group relative">
                            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(trimmed);
                                  setCopied(true);
                                  setTimeout(() => setCopied(false), 2000);
                                }}
                                className="p-1.5 bg-gray-100 rounded-md text-gray-500 hover:text-gray-900"
                                title="Copy this option"
                              >
                                <Copy size={14} />
                              </button>
                            </div>
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Option {idx + 1}</div>
                            <ReactMarkdown>{trimmed}</ReactMarkdown>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    // Default View (Long article or loading)
                    <>
                      {localContent ? (
                        <ReactMarkdown
                          components={{
                            a: ({ node, ...props }) => {
                              const isFootnote = props.children && typeof props.children === 'string' && /^\[\d+\]$/.test(props.children);
                              if (isFootnote) {
                                return (
                                  <sup className="ml-0.5">
                                    <a
                                      {...props}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-brand-600 hover:text-brand-700 font-bold no-underline hover:underline transition-colors"
                                    />
                                  </sup>
                                );
                              }
                              return (
                                <a
                                  {...props}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-brand-600 hover:text-brand-700 underline transition-colors"
                                />
                              );
                            }
                          }}
                        >
                          {localContent}
                        </ReactMarkdown>
                      ) : (
                        <div className="py-20 text-center">
                          {isGenerating || isGeneratingExtra ? (
                            <div className="flex flex-col items-center gap-4">
                              <p className="text-gray-400 animate-pulse">Generating variations...</p>
                            </div>
                          ) : (
                            <p className="text-gray-400">Content not available.</p>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {isGenerating && textMode === 'LONG' && (
                    <span className="inline-block w-2.5 h-5 ml-0.5 align-middle bg-brand-500 animate-pulse rounded-sm"></span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {viewMode === 'CAROUSEL' && (
          <div className="flex flex-col items-center justify-center h-full overflow-y-auto">
            {carouselData ? (
              <CarouselPreview data={carouselData} />
            ) : (
              <div className="text-center py-20">
                {isGeneratingExtra ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-8 h-8 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin"></div>
                    <p className="text-gray-500">Generating Carousel Slides...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    <p className="text-gray-400">No carousel generated yet.</p>
                    <button onClick={onGenerateCarousel} className="text-brand-600 font-medium hover:underline">
                      Retry Generation
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StepArticle;