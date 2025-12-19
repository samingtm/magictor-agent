import React from 'react';
import { Topic } from '../types';
import { ArrowRight, ArrowLeft, CheckCircle2, RefreshCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface StepTopicsProps {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (topic: Topic) => void;
  onNext: () => void;
  onBack: () => void;
  onRegenerate: () => void;
}

const StepTopics: React.FC<StepTopicsProps> = ({ topics, selectedTopic, onSelectTopic, onNext, onBack, onRegenerate }) => {
  const { t } = useTranslation();
  return (
    <div className="animate-fade-in-up max-w-2xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={onBack}
          className="text-gray-400 hover:text-gray-800 transition-colors p-2 -ml-2 rounded-full hover:bg-gray-100"
        >
          <ArrowLeft size={20} />
        </button>
        <span className="text-sm font-medium text-gray-400 uppercase tracking-widest">Step 2 of 3</span>
        <button
          onClick={onRegenerate}
          className="text-gray-400 hover:text-brand-600 transition-colors p-2 -mr-2 rounded-full hover:bg-gray-100 group"
          title="Regenerate Topics"
        >
          <RefreshCcw size={20} className="group-hover:rotate-180 transition-transform duration-500" />
        </button>
      </div>

      <div className="text-center mb-10">
        <h2 className="text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">{t('topics.title')}</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2">{t('topics.subtitle')}</p>
      </div>

      <div className="space-y-4 flex-1">
        {topics.map((topic, index) => (
          <div
            key={index}
            onClick={() => onSelectTopic(topic)}
            className={`
              relative p-6 rounded-2xl border transition-all duration-200 cursor-pointer group
              ${selectedTopic === topic
                ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/20 shadow-sm'
                : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-soft'}
            `}
          >
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                <span className={`
                  inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-3
                  ${selectedTopic === topic ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'}
                `}>
                  {topic.angle}
                </span>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug mb-2 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                  {topic.headline}
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  {topic.description}
                </p>
              </div>

              <div className={`
                shrink-0 mt-1 transition-all duration-200
                ${selectedTopic === topic ? 'text-brand-600 opacity-100' : 'text-gray-300 opacity-0 group-hover:opacity-50'}
              `}>
                <CheckCircle2 size={24} className={selectedTopic === topic ? "fill-brand-600 text-white" : ""} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-8 mt-auto">
        <button
          onClick={onNext}
          disabled={!selectedTopic}
          className="w-full py-4 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-semibold text-lg hover:bg-black dark:hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-[0.99] flex items-center justify-center gap-2"
        >
          {t('topics.next')}
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
};

export default StepTopics;