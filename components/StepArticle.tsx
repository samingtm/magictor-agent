import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Copy, RotateCcw, Check, ArrowLeft, Edit2, Eye, Layout, FileText, Zap } from 'lucide-react';
import { CarouselData, Platform, RewriteStyle } from '../types';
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
    onContentChange: (content: string) => void;
    onVariationsChange: (variations: string) => void;
    onAIEdit: (prompt: string) => Promise<void>;
    onUndo: () => void;
    canUndo: boolean;
    onRewrite: (style: RewriteStyle) => Promise<void>;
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
    platform,
    onContentChange,
    onVariationsChange,
    onAIEdit,
    onUndo,
    canUndo,
    onRewrite
}) => {
    const { t } = useTranslation();
    const [viewMode, setViewMode] = useState<ViewMode>('ARTICLE');
    const [textMode, setTextMode] = useState<TextMode>('LONG');

    const [copied, setCopied] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [localContent, setLocalContent] = useState(content);

    // AI Edit State
    const [showAiInput, setShowAiInput] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');

    const handleAIEditSubmit = async () => {
        if (!aiPrompt.trim()) return;
        await onAIEdit(aiPrompt);
        setAiPrompt('');
        setShowAiInput(false);
    };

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
        if (isEditing) {
            // Save changes to global state when closing editor
            if (textMode === 'LONG') {
                onContentChange(localContent);
            } else {
                onVariationsChange(localContent);
            }
        }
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
            <div className="flex items-center justify-between mb-8 pb-4">
                <div className="segmented-control w-fit min-w-[240px]">
                    <button
                        onClick={() => setViewMode('ARTICLE')}
                        className={`segmented-control-item flex items-center justify-center gap-2 ${viewMode === 'ARTICLE' ? 'active' : ''}`}
                    >
                        <FileText size={16} /> Article
                    </button>
                    {platform !== Platform.WECHAT && (
                        <button
                            onClick={handleCarouselTabClick}
                            className={`segmented-control-item flex items-center justify-center gap-2 ${viewMode === 'CAROUSEL' ? 'active' : ''}`}
                        >
                            <Layout size={16} /> Carousel
                        </button>
                    )}
                </div>

                <button onClick={onReset} className="text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors flex items-center gap-2 text-sm font-medium px-4 py-2 hover:bg-white/50 dark:hover:bg-gray-800/50 rounded-full border border-transparent hover:border-gray-100 dark:hover:border-gray-700">
                    <RotateCcw size={16} /> {t('result.reset')}
                </button>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 relative flex flex-col min-h-0">

                {/* Progress Bar (Global) */}
                {(isGenerating || isGeneratingExtra) && (
                    <div className="absolute top-0 left-0 w-full h-0.5 bg-gray-100 dark:bg-gray-800 overflow-hidden z-10">
                        <div className="h-full bg-brand-500 animate-progress-indeterminate"></div>
                    </div>
                )}

                {viewMode === 'ARTICLE' && (
                    <div className="flex flex-col h-full">
                        {/* AI Edit Controls (Integrated at top) */}
                        {textMode === 'LONG' && !isGenerating && localContent && (
                            <div className={`mb-6 p-1 rounded-2xl transition-all duration-300 ${showAiInput ? 'bg-white/80 dark:bg-gray-800/80 shadow-glass blur-backdrop border border-white/20' : 'bg-transparent'}`}>
                                {showAiInput ? (
                                    <div className="flex items-center gap-3 p-2 animate-fade-in">
                                        <div className="flex-1 relative">
                                            <Zap size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-500" />
                                            <input
                                                type="text"
                                                autoFocus
                                                placeholder={t('result.ai_edit_placeholder')}
                                                className="w-full bg-gray-50 dark:bg-gray-900 border border-transparent focus:border-brand-500/50 rounded-xl pl-12 pr-4 py-3 text-sm outline-none transition-all shadow-inner"
                                                value={aiPrompt}
                                                onChange={e => setAiPrompt(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && handleAIEditSubmit()}
                                            />
                                        </div>
                                        <button
                                            onClick={handleAIEditSubmit}
                                            disabled={!aiPrompt.trim()}
                                            className="px-6 py-3 bg-brand-600 text-white rounded-xl text-sm font-bold hover:bg-brand-700 hover:shadow-lg disabled:opacity-50 transition-all active:scale-95"
                                        >
                                            {t('result.ai_edit_button')}
                                        </button>
                                        <button
                                            onClick={() => setShowAiInput(false)}
                                            className="p-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                        >
                                            <ArrowLeft size={20} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex w-full justify-between items-center px-2">
                                        <button
                                            onClick={() => setShowAiInput(true)}
                                            className="flex items-center gap-3 px-5 py-2.5 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-full text-sm font-semibold text-gray-900 dark:text-white shadow-soft hover:shadow-md hover:border-brand-500/30 transition-all group"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-500 group-hover:bg-brand-500 group-hover:text-white transition-all">
                                                <Zap size={14} />
                                            </div>
                                            {t('result.ai_edit_label')}
                                        </button>

                                        {canUndo && (
                                            <button
                                                onClick={onUndo}
                                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-500 hover:text-brand-600 transition-colors"
                                            >
                                                <RotateCcw size={14} /> {t('result.undo')}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Style Rewrite Filters */}
                        {textMode === 'LONG' && !isGenerating && localContent && (
                            <div className="flex flex-wrap gap-2 mb-6 px-2">
                                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider py-2 mr-2 self-center">Style:</span>
                                {Object.values(RewriteStyle).map((style) => {
                                    let label = style.toString();
                                    if (style === RewriteStyle.LULU) label = 'Social Observer';
                                    if (style === RewriteStyle.LENNY) label = 'Growth Expert';
                                    if (style === RewriteStyle.QBIT) label = 'Tech Flash';
                                    if (style === RewriteStyle.LATEPOST) label = 'Deep Narrative';

                                    return (
                                        <button
                                            key={style}
                                            onClick={() => onRewrite(style)}
                                            className="px-4 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brand-500 hover:text-brand-500 hover:shadow-md transition-all active:scale-95"
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* Toolbar for Content Switching */}
                        <div className="flex justify-between items-center mb-6 px-2">
                            <div className="flex bg-gray-100 dark:bg-gray-800/50 p-1 rounded-full border border-gray-200/50 dark:border-gray-700/50">
                                <button
                                    onClick={() => handleTextModeChange('LONG')}
                                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${textMode === 'LONG' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                >
                                    Original Article
                                </button>
                                {platform !== Platform.WECHAT && (
                                    <button
                                        onClick={() => handleTextModeChange('SHORT')}
                                        className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${textMode === 'SHORT' ? 'bg-brand-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                    >
                                        Short Versions
                                    </button>
                                )}
                            </div>

                            <div className="flex gap-2">
                                {!isGenerating && (localContent || textMode === 'LONG') && (
                                    <>
                                        <button
                                            onClick={toggleEdit}
                                            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold transition-all ${isEditing ? 'bg-black dark:bg-white text-white dark:text-black' : 'bg-gray-900/5 dark:bg-white/5 text-gray-700 dark:text-gray-200 hover:bg-gray-900/10'}`}
                                        >
                                            {isEditing ? <Check size={14} /> : <Edit2 size={14} />}
                                            {isEditing ? 'Save Edit' : 'Edit'}
                                        </button>
                                        <button
                                            onClick={() => handleCopy()}
                                            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold transition-all ${copied ? 'bg-green-500 text-white shadow-lg' : 'bg-brand-500 text-white shadow-md shadow-brand-500/20 hover:bg-brand-600 active:scale-95'}`}
                                        >
                                            {copied ? <Check size={14} /> : <Copy size={16} />}
                                            {copied ? t('result.copied') : t('result.copy_all')}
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
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-10">
                                            {localContent.split('---OPTION BREAK---').map((optionText, idx) => {
                                                const trimmed = optionText.trim();
                                                if (!trimmed) return null;
                                                return (
                                                    <div key={idx} className="option-card p-6 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl shadow-soft hover:shadow-xl transition-all group relative overflow-hidden">
                                                        <div className="absolute top-0 left-0 w-1 h-full bg-brand-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                        <div className="absolute top-4 right-4 translate-x-10 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all">
                                                            <button
                                                                onClick={() => handleCopy(trimmed)}
                                                                className="p-2 bg-brand-50 dark:bg-brand-900/30 text-brand-600 rounded-xl hover:bg-brand-600 hover:text-white transition-all shadow-sm"
                                                                title="Copy this option"
                                                            >
                                                                {copied ? <Check size={14} /> : <Copy size={14} />}
                                                            </button>
                                                        </div>
                                                        <div className="text-[10px] font-black text-brand-500 uppercase tracking-[0.2em] mb-4 bg-brand-50 dark:bg-brand-900/40 w-fit px-2 py-1 rounded-md">
                                                            Variation {idx + 1}
                                                        </div>
                                                        <div className="prose prose-sm dark:prose-invert">
                                                            <ReactMarkdown>{trimmed}</ReactMarkdown>
                                                        </div>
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