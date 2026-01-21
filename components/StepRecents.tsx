import React, { useEffect, useState } from 'react';
import { fetchUserGenerations, GenerationRecord } from '../services/persistenceService';
import { Calendar, ChevronRight, FileText, Share2, Layout } from 'lucide-react';

interface StepRecentsProps {
    userId: string;
    onSelect: (record: GenerationRecord) => void;
}

const StepRecents: React.FC<StepRecentsProps> = ({ userId, onSelect }) => {
    const [history, setHistory] = useState<GenerationRecord[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const data = await fetchUserGenerations(userId);
                setHistory(data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [userId]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
                <div className="w-12 h-12 border-4 border-gray-100 border-t-black rounded-full animate-spin mb-4"></div>
                <p className="text-gray-500">Loading your history...</p>
            </div>
        );
    }

    if (history.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                <div className="w-20 h-20 bg-gray-50 dark:bg-gray-850 rounded-3xl flex items-center justify-center mb-6">
                    <FileText className="text-gray-300" size={40} />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No generations yet</h3>
                <p className="text-gray-500 max-w-xs">Start creating to see your history here.</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {history.map((item) => (
                <div
                    key={item.id}
                    onClick={() => onSelect(item)}
                    className="group relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[2rem] p-6 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                    <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-gray-50 dark:bg-gray-700 rounded-2xl group-hover:scale-110 transition-transform">
                            <FileText className="text-black dark:text-white" size={24} />
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                            <Calendar size={14} />
                            {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Recent'}
                        </div>
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2 line-clamp-1 group-hover:text-black transition-colors">
                        {item.topic_headline}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-6 leading-relaxed">
                        {item.article_content.substring(0, 150)}...
                    </p>

                    <div className="flex items-center gap-3 mt-auto">
                        <span className="px-3 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-[10px] font-bold uppercase tracking-wider">
                            {item.platform}
                        </span>
                        <div className="flex items-center gap-2 ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="text-sm font-semibold text-black dark:text-white">View</span>
                            <ChevronRight size={16} className="text-black dark:text-white" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default StepRecents;
