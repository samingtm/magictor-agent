import { supabase } from './supabaseClient';
import { Topic, Platform, ArticleType, CarouselData, SourceItem } from '../types';

export interface GenerationRecord {
    id?: string;
    user_id: string;
    created_at?: string;
    topic_headline: string;
    article_content: string;
    platform: Platform;
    article_type: ArticleType;
    short_variations?: string;
    carousel_data?: CarouselData | null;
    sources: SourceItem[];
}

export const saveGeneration = async (record: Omit<GenerationRecord, 'id' | 'created_at'>) => {
    const { data, error } = await supabase
        .from('generations')
        .insert([
            {
                user_id: record.user_id,
                topic_headline: record.topic_headline,
                article_content: record.article_content,
                platform: record.platform,
                article_type: record.article_type,
                short_variations: record.short_variations,
                carousel_data: record.carousel_data,
                sources: record.sources
            }
        ])
        .select();

    if (error) {
        console.error('Error saving generation:', error);
        throw error;
    }
    return data[0];
};

export const fetchUserGenerations = async (userId: string) => {
    const { data, error } = await supabase
        .from('generations')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching generations:', error);
        throw error;
    }
    return data as GenerationRecord[];
};

export const updateGenerationExtras = async (id: string, extras: { short_variations?: string; carousel_data?: CarouselData | null }) => {
    const { error } = await supabase
        .from('generations')
        .update(extras)
        .eq('id', id);

    if (error) {
        console.error('Error updating generation extras:', error);
        throw error;
    }
};
