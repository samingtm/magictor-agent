import { useState } from 'react';
import { AppStep, InputState, ArticleType, Topic, Platform, CarouselData } from '../types';
import { generateTopics, generateArticleStream, generateShortPosts, generateCarousel } from '../services/geminiService';

export const useWorkflow = () => {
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

    // --- Handlers ---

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

        try {
            const stream = await generateArticleStream(
                inputState.sources,
                inputState.articleType,
                inputState.platform,
                selectedTopic,
                inputState.userPrompt
            );

            for await (const chunk of stream) {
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
        }
    };

    const handleGenerateShortPosts = async () => {
        if (!selectedTopic || !articleContent) return;
        setIsGeneratingExtra(true);
        try {
            const variations = await generateShortPosts(selectedTopic, articleContent);
            setShortVariations(variations);
        } catch (error) {
            console.error(error);
            alert("Failed to generate short posts.");
        } finally {
            setIsGeneratingExtra(false);
        }
    };

    const handleGenerateCarousel = async () => {
        if (!selectedTopic || !articleContent) return;
        setIsGeneratingExtra(true);
        try {
            const data = await generateCarousel(selectedTopic, articleContent);
            setCarouselData(data);
        } catch (error) {
            console.error(error);
            alert("Failed to generate carousel.");
        } finally {
            setIsGeneratingExtra(false);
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
        isStreaming,
        shortVariations,
        carouselData,
        isGeneratingExtra,
        handleGenerateTopics,
        handleGenerateArticle,
        handleGenerateShortPosts,
        handleGenerateCarousel,
        resetApp
    };
};
