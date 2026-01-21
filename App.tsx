import React, { useState, useEffect } from 'react';
import { AppStep } from './types';
import { useWorkflow } from './hooks/useWorkflow';
import StepInput from './components/StepInput';
import StepTopics from './components/StepTopics';
import StepArticle from './components/StepArticle';
import Sidebar from './components/Sidebar';
import ProgressBar from './components/ProgressBar';
import Auth from './components/Auth';
import StepRecents from './components/StepRecents';
import { supabase } from './services/supabaseClient';
import { Command, LogOut, User } from 'lucide-react';
import { GenerationRecord } from './services/persistenceService';

import './i18n';
import { useTranslation } from 'react-i18next';

const App: React.FC = () => {
  const { t } = useTranslation();
  // Navigation State
  const [activeView, setActiveView] = useState<'HOME' | 'APP' | 'RECENTS'>('APP');
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const {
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
    handleGenerateTopics,
    handleGenerateArticle,
    handleGenerateShortPosts,
    handleGenerateCarousel,
    shortVariations,
    setShortVariations,
    carouselData,
    isGeneratingExtra,
    articleHistory,
    handleAIEditArticle,
    handleRewriteArticle,
    handleUndo,
    resetApp,
    loadFromRecord
  } = useWorkflow(session?.user?.id);

  const handleSelectRecent = (record: GenerationRecord) => {
    loadFromRecord(record);
    setActiveView('APP');
  };

  // --- Render Helpers ---

  const renderLoader = (message: string) => (
    <div className="flex flex-col items-center justify-center py-32 animate-fade-in text-center">
      <div className="relative w-16 h-16 mb-8">
        <div className="absolute inset-0 border-[3px] border-gray-100 rounded-full"></div>
        <div className="absolute inset-0 border-[3px] border-black/80 rounded-full border-t-transparent animate-spin"></div>
      </div>
      <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 tracking-tight">{message}</h3>
      <p className="text-gray-500 dark:text-gray-400 mt-2 font-light">{t('result.writing')}...</p>
    </div>
  );

  const renderMainContent = () => {
    if (activeView === 'HOME') {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-6">
            <Command className="text-gray-400" size={32} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('home.welcome')}</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2">{t('home.subtitle')}</p>
          <button
            onClick={() => setActiveView('APP')}
            className="mt-8 px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-full font-medium hover:scale-105 transition-transform"
          >
            {t('home.start_creating')}
          </button>
        </div>
      );
    }

    if (activeView === 'RECENTS') {
      return (
        <div className="w-full max-w-5xl mx-auto">
          <div className="mb-10 text-center sm:text-left">
            <h2 className="text-4xl font-bold text-gray-900 dark:text-white tracking-tight">{t('recents.title')}</h2>
            <p className="text-gray-500 dark:text-gray-400 mt-2 text-lg">{t('recents.subtitle')}</p>
          </div>
          <StepRecents userId={session.user.id} onSelect={handleSelectRecent} />
        </div>
      );
    }

    // APP VIEW (Try Magictor)
    return (
      <div className="w-full max-w-4xl mx-auto">
        {/* Step Indicators (Only for App View) */}
        {/* Step Indicators */}
        <ProgressBar
          currentStep={step}
          onStepClick={(s) => setStep(s)}
          hasTopics={generatedTopics.length > 0}
          hasResult={!!articleContent}
        />

        {/* Workflow Container */}
        <div className={`
                    relative bg-white dark:bg-gray-800 rounded-[2rem] shadow-soft min-h-[600px] border border-white/50 dark:border-gray-700
                    transition-all duration-500 ease-out
                    ${step === AppStep.RESULT ? 'max-w-4xl' : ''}
                `}>
          <div className="p-8 sm:p-12">
            {isLoading ? (
              renderLoader(step === AppStep.INPUT ? t('input.analyzing') : t('result.generating'))
            ) : (
              <>
                {step === AppStep.INPUT && (
                  <StepInput
                    inputState={inputState}
                    setInputState={setInputState}
                    onNext={handleGenerateTopics}
                  />
                )}

                {step === AppStep.TOPIC_SELECTION && (
                  <StepTopics
                    topics={generatedTopics}
                    selectedTopic={selectedTopic}
                    onSelectTopic={setSelectedTopic}
                    onNext={handleGenerateArticle}
                    onBack={() => setStep(AppStep.INPUT)}
                    onRegenerate={handleGenerateTopics}
                  />
                )}

                {step === AppStep.RESULT && (
                  <StepArticle
                    content={articleContent}
                    isGenerating={isStreaming}
                    onReset={resetApp}
                    shortVariations={shortVariations}
                    carouselData={carouselData}
                    isGeneratingExtra={isGeneratingExtra}
                    onGenerateShortPosts={handleGenerateShortPosts}
                    onGenerateCarousel={handleGenerateCarousel}
                    platform={inputState.platform}
                    onContentChange={setArticleContent}
                    onVariationsChange={setShortVariations}
                    onAIEdit={handleAIEditArticle}
                    onUndo={handleUndo}
                    canUndo={articleHistory.length > 0}
                    onRewrite={handleRewriteArticle}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] dark:bg-black flex items-center justify-center p-6">
        <Auth onSessionChange={setSession} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f5f5f7] dark:bg-black font-sans selection:bg-brand-500 selection:text-white transition-colors duration-300">
      {/* Sidebar */}
      <Sidebar
        activeView={activeView}
        onViewChange={setActiveView}
        session={session}
        onSignOut={() => supabase.auth.signOut()}
      />

      {/* Main Scrollable Area */}
      <main className="flex-1 h-screen overflow-y-auto w-full relative">
        <div className="p-8 pb-20 pt-16 min-h-full">
          {renderMainContent()}
        </div>
      </main>

      {/* Tailwind Custom Animations definition helper */}
      <style>{`
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-up {
                    animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                @keyframes progressIndeterminate {
                    0% { width: 0%; margin-left: 0%; }
                    50% { width: 50%; margin-left: 25%; }
                    100% { width: 0%; margin-left: 100%; }
                }
                .animate-progress-indeterminate {
                    animation: progressIndeterminate 1.5s infinite ease-in-out;
                }
                @keyframes breathe {
                    0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(0, 0, 0, 0.2); }
                    50% { transform: scale(1.1); box-shadow: 0 0 0 10px rgba(0, 0, 0, 0); }
                    100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); }
                }
                .animate-breathe {
                    animation: breathe 2s infinite ease-in-out;
                }
            `}</style>
    </div>
  );
};

export default App;