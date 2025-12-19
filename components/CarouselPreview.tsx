import React, { useState } from 'react';
import { CarouselData, CarouselSlide } from '../types';
import { ChevronLeft, ChevronRight, User, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface CarouselPreviewProps {
    data: CarouselData;
}

const CarouselPreview: React.FC<CarouselPreviewProps> = ({ data }) => {
    const { t } = useTranslation();
    const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
    const [theme, setTheme] = useState<'theme-light' | 'theme-dark' | 'theme-brand'>('theme-light');

    const slides = data.slides || [];
    const currentSlide: CarouselSlide | undefined = slides[currentSlideIndex];
    const totalPages = slides.length;

    const nextSlide = () => {
        if (currentSlideIndex < totalPages - 1) setCurrentSlideIndex(currentSlideIndex + 1);
    };

    const prevSlide = () => {
        if (currentSlideIndex > 0) setCurrentSlideIndex(currentSlideIndex - 1);
    };

    if (!currentSlide) return <div className="p-8 text-center text-gray-500">No slides generated.</div>;

    return (
        <div className="flex flex-col items-center justify-center py-8">
            {/* Theme Selector */}
            <div className="flex gap-4 mb-6">
                <button
                    onClick={() => setTheme('theme-light')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${theme === 'theme-light' ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                >
                    {theme === 'theme-light' && <Check size={14} />} {t('sidebar.light')}
                </button>
                <button
                    onClick={() => setTheme('theme-brand')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${theme === 'theme-brand' ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                >
                    {theme === 'theme-brand' && <Check size={14} />} Brand Bold
                </button>
                <button
                    onClick={() => setTheme('theme-dark')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${theme === 'theme-dark' ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                >
                    {theme === 'theme-dark' && <Check size={14} />} {t('sidebar.dark')}
                </button>
            </div>

            {/* 
               Scale Wrapper: 
               The design is 1080x1350. We scale it down to fit in the preview area.
               Scale = 400 / 1080 ≈ 0.37 
            */}
            <div className="relative w-[300px] h-[375px] sm:w-[400px] sm:h-[500px] shadow-2xl rounded-sm overflow-hidden border border-gray-200 bg-gray-50">
                <style>{`
                    /* --- User Provided Styles (Scoped) --- */
                    .carousel-preview-scope * { box-sizing: border-box; margin: 0; padding: 0; }
                    .carousel-preview-scope { 
                        font-family: 'Inter', sans-serif; 
                        -webkit-font-smoothing: antialiased;
                    }

                    /* --- Container (1080x1350) --- */
                    .slide-container {
                        width: 1080px;
                        height: 1350px;
                        position: relative;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        padding: 80px;
                        overflow: hidden;
                        transform-origin: top left;
                    }

                    /* --- Components --- */
                    .header {
                        display: flex;
                        justify-content: space-between;
                        font-weight: 600;
                        font-size: 28px;
                        opacity: 0.6;
                        letter-spacing: 1px;
                        text-transform: uppercase;
                    }

                    .content-wrapper {
                        flex-grow: 1;
                        display: flex;
                        flex-direction: column;
                        justify-content: center;
                        align-items: flex-start;
                        gap: 40px;
                    }

                    .main-title {
                        font-size: 88px;
                        line-height: 1.1;
                        font-weight: 800;
                        letter-spacing: -2px;
                    }

                    .body-text {
                        font-size: 42px;
                        line-height: 1.4;
                        font-weight: 400;
                        opacity: 0.9;
                        max-width: 90%;
                    }

                    .accent-line {
                        width: 120px;
                        height: 12px;
                        margin-top: 20px;
                    }

                    .footer {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        border-top: 2px solid rgba(128,128,128, 0.2);
                        padding-top: 40px;
                    }

                    .profile { display: flex; align-items: center; gap: 20px; }
                    .avatar { width: 60px; height: 60px; border-radius: 50%; object-fit: cover; }
                    .username { font-size: 28px; font-weight: 600; }
                    .swipe-hint { font-size: 28px; font-weight: 600; }

                    /* --- THEMES --- */
                    .theme-light {
                        background-color: #FFFFFF;
                        color: #202124;
                    }
                    .theme-light .accent-line { background-color: #1A73E8; }
                    .theme-light .swipe-hint { color: #1A73E8; }
                    .theme-light .header { color: #5F6368; }

                    .theme-dark {
                        background-color: #202124;
                        color: #FFFFFF;
                    }
                    .theme-dark .accent-line { background-color: #Fbbc04; }
                    .theme-dark .swipe-hint { color: #Fbbc04; }
                    .theme-dark .header { color: #9AA0A6; }
                    .theme-dark .footer { border-top-color: rgba(255,255,255, 0.1); }

                    .theme-brand {
                        background-color: #1A73E8;
                        color: #FFFFFF;
                    }
                    .theme-brand .accent-line { background-color: #FFFFFF; }
                    .theme-brand .header { color: rgba(255,255,255, 0.7); }
                    .theme-brand .body-text { opacity: 0.95; }
                    .theme-brand .footer { border-top-color: rgba(255,255,255, 0.3); }
                `}</style>

                {/* Scaling Container: We use CSS transform to scale the 1080px content down to container width */}
                <div
                    className="carousel-preview-scope w-full h-full origin-top-left"
                    style={{
                        transform: 'scale(calc(400/1080))', // Tailwind's w-[400px] is standard
                        width: '1080px', // Force internal width
                        height: '1350px' // Force internal height
                    }}
                >
                    <div className={`slide-container ${theme}`}>

                        {/* Header */}
                        <div className="header">
                            <span>Carousel</span>
                            <span>{currentSlide.slide_number} / {totalPages}</span>
                        </div>

                        {/* Content */}
                        <div className="content-wrapper">
                            {currentSlide.type === 'cover' ? (
                                <>
                                    <div className="accent-line"></div>
                                    <h1 className="main-title">{currentSlide.big_title || "Untitled"}</h1>
                                    <p className="body-text">{currentSlide.sub_title}</p>
                                </>
                            ) : (
                                <>
                                    {currentSlide.header && <h2 className="main-title" style={{ fontSize: '64px' }}>{currentSlide.header}</h2>}

                                    {currentSlide.body && (
                                        <p className="body-text">{currentSlide.body}</p>
                                    )}

                                    {currentSlide.list_items && (
                                        <div className="body-text" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                            {currentSlide.list_items.map((item, i) => (
                                                <div key={i}>• {item}</div>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="footer">
                            <div className="profile">
                                {/* Placeholder Avatar */}
                                <div className="avatar" style={{ backgroundColor: '#ccc' }}></div>
                                <span className="username">Magictor AI</span>
                            </div>
                            <div className="swipe-hint">SWIPE ➔</div>
                        </div>

                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-6 mt-8">
                <button
                    onClick={prevSlide}
                    disabled={currentSlideIndex === 0}
                    className="p-3 rounded-full bg-white shadow-md hover:bg-gray-50 disabled:opacity-30 transition-all border border-gray-100"
                >
                    <ChevronLeft size={24} />
                </button>
                <span className="text-sm font-medium text-gray-500 font-mono">
                    Slide {currentSlideIndex + 1} of {totalPages}
                </span>
                <button
                    onClick={nextSlide}
                    disabled={currentSlideIndex === totalPages - 1}
                    className="p-3 rounded-full bg-white shadow-md hover:bg-gray-50 disabled:opacity-30 transition-all border border-gray-100"
                >
                    <ChevronRight size={24} />
                </button>
            </div>

            <div className="mt-4 text-xs text-gray-400">
                Preview Mode (Scaled from 1080x1350)
            </div>
        </div>
    );
};

export default CarouselPreview;
