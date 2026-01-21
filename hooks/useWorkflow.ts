import { useState } from 'react';
import { AppStep, InputState, ArticleType, Topic, Platform, CarouselData, RewriteStyle } from '../types';
import { generateTopics, generateArticleStream, generateShortPosts, generateCarousel, editArticleWithAI, rewriteArticle } from '../services/geminiService';
import { saveGeneration, updateGenerationExtras } from '../services/persistenceService';

export const useWorkflow = (userId?: string) => {
    // Current record ID for updating extras
    const [currentRecordId, setCurrentRecordId] = useState<string | null>(null);
    // --- State ---
    const [step, setStep] = useState<AppStep>(AppStep.INPUT);
    const [isLoading, setIsLoading] = useState(false);

    // Input Data
    const [inputState, setInputState] = useState<InputState>({
        userPrompt: '',
        sources: [],
        articleType: ArticleType.TRENDING,
        platform: Platform.LINKEDIN
    });

    // Topic Selection Data
    const [generatedTopics, setGeneratedTopics] = useState<Topic[]>([]);
    const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);

    // Result Data
    const [articleContent, setArticleContent] = useState<string>('');
    const [shortVariations, setShortVariations] = useState<string>('');
    const [carouselData, setCarouselData] = useState<CarouselData | null>(null);
    const [isStreaming, setIsStreaming] = useState(false);
    const [isGeneratingExtra, setIsGeneratingExtra] = useState(false); // For short posts/carousel
    const [articleHistory, setArticleHistory] = useState<string[]>([]);

    // --- Handlers ---

    // ... existing handlers (unchanged for now) ...

    const handleRewriteArticle = async (style: RewriteStyle) => {
        if (!articleContent) return;

        // Save current article to history
        setArticleHistory(prev => [...prev, articleContent]);

        setIsStreaming(true);
        try {
            const newContent = await rewriteArticle(articleContent, style, inputState.platform);
            setArticleContent(newContent);
        } catch (error) {
            console.error(error);
            alert("Failed to rewrite article in selected style.");
        } finally {
            setIsStreaming(false);
        }
    };

    const handleAIEditArticle = async (editPrompt: string) => {
        if (!articleContent || !editPrompt.trim()) return;

        // Save current article to history before editing
        setArticleHistory(prev => [...prev, articleContent]);

        setIsStreaming(true); // Reuse streaming indicator for AI edit loader
        try {
            const updatedContent = await editArticleWithAI(articleContent, editPrompt);
            setArticleContent(updatedContent);
        } catch (error) {
            console.error(error);
            alert("AI edit failed. Please try a different prompt.");
        } finally {
            setIsStreaming(false);
        }
    };

    const handleUndo = () => {
        if (articleHistory.length === 0) return;
        const previousContent = articleHistory[articleHistory.length - 1];
        setArticleContent(previousContent);
        setArticleHistory(prev => prev.slice(0, -1));
    };

    const handleGenerateTopics = async () => {
        // Allow generation if there is EITHER a user prompt OR sources
        if (inputState.sources.length === 0 && !inputState.userPrompt.trim()) {
            alert("Please enter a topic or add source materials.");
            return;
        }

        setIsLoading(true);
        try {
            const topics = await generateTopics(
                inputState.sources,
                inputState.articleType,
                inputState.platform,
                inputState.userPrompt
            );
            setGeneratedTopics(topics);
            setStep(AppStep.TOPIC_SELECTION);
        } catch (error: any) {
            console.error(error);
            const msg = error.message || '';
            if (msg.includes('429') || msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
                alert("Usage limit exceeded (429). Please wait 20-30 seconds before trying again, or remove some large PDF sources.");
            } else {
                alert("Failed to generate topics. Please try again.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerateArticle = async () => {
        if (!selectedTopic) return;

        setStep(AppStep.RESULT);
        setIsStreaming(true);
        setArticleContent('');

        // Reset extras when generating new article
        setShortVariations('');
        setCarouselData(null);

        let fullContent = '';
        try {
            const stream = await generateArticleStream(
                inputState.sources,
                inputState.articleType,
                inputState.platform,
                selectedTopic,
                inputState.userPrompt
            );

            for await (const chunk of stream) {
                fullContent += chunk;
                setArticleContent(prev => prev + chunk);
            }
        } catch (error: any) {
            console.error(error);
            const msg = error.message || '';
            if (msg.includes('429') || msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
                alert("Usage limit exceeded (429) during drafting. Please wait a moment before trying again.");
            } else {
                alert("Failed to generate article.");
            }
        } finally {
            setIsStreaming(false);

            // Save to database if we have a userId and content
            if (userId && fullContent && selectedTopic) {
                try {
                    const saved = await saveGeneration({
                        user_id: userId,
                        topic_headline: selectedTopic.headline,
                        article_content: fullContent,
                        platform: inputState.platform,
                        article_type: inputState.articleType,
                        sources: inputState.sources
                    });
                    setCurrentRecordId(saved.id || null);
                } catch (err) {
                    console.error("Failed to persist generation:", err);
                }
            }
        }
    };

    const handleGenerateShortPosts = async () => {
        if (!selectedTopic || !articleContent) return;
        setIsGeneratingExtra(true);
        let variations: string = '';
        try {
            variations = await generateShortPosts(selectedTopic, articleContent);
            setShortVariations(variations);
        } catch (error) {
            console.error(error);
            alert("Failed to generate short posts.");
        } finally {
            setIsGeneratingExtra(false);
            if (currentRecordId && variations) {
                updateGenerationExtras(currentRecordId, { short_variations: variations });
            }
        }
    };

    const handleGenerateCarousel = async () => {
        if (!selectedTopic || !articleContent) return;
        setIsGeneratingExtra(true);
        let data: CarouselData | null = null;
        try {
            data = await generateCarousel(selectedTopic, articleContent);
            setCarouselData(data);
        } catch (error) {
            console.error(error);
            alert("Failed to generate carousel.");
        } finally {
            setIsGeneratingExtra(false);
            if (currentRecordId && data) {
                updateGenerationExtras(currentRecordId, { carousel_data: data });
            }
        }
    };

    const resetApp = () => {
        setStep(AppStep.INPUT);
        setInputState(prev => ({
            ...prev,
            sources: []
            // We purposefully keep userPrompt and platform/type settings 
            // so the user doesn't lose their draft if they just want to restart
        }));
        setGeneratedTopics([]);
        setSelectedTopic(null);
        setArticleContent('');
        setShortVariations('');
        setCarouselData(null);
    };

    const loadFromRecord = (record: any) => {
        setStep(AppStep.RESULT);
        setSelectedTopic({
            headline: record.topic_headline,
            description: '', // Not strictly needed for result view
            angle: ''
        });
        setArticleContent(record.article_content);
        setShortVariations(record.short_variations || '');
        setCarouselData(record.carousel_data || null);
        setInputState({
            userPrompt: '', // We don't save the exact prompt yet, maybe in future
            sources: record.sources || [],
            articleType: record.article_type as ArticleType,
            platform: record.platform as Platform
        });
        setCurrentRecordId(record.id);
    };

    return {
        step,
        setStep,
        isLoading,
        inputState,
        setInputState,
        generatedTopics,
        selectedTopic,
        setSelectedTopic,
        articleContent,
        setArticleContent,
        isStreaming,
        shortVariations,
        setShortVariations,
        carouselData,
        isGeneratingExtra,
        articleHistory,
        handleAIEditArticle,
        handleRewriteArticle,
        handleGenerateTopics,
        handleGenerateArticle,
        handleGenerateShortPosts,
        handleGenerateCarousel,
        handleUndo,
        resetApp,
        loadFromRecord
    };
};
