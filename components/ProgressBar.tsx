
import { AppStep } from '../types';
import { PenLine, List, Sparkles, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ProgressBarProps {
    currentStep: AppStep;
    onStepClick: (step: AppStep) => void;
    hasTopics: boolean;
    hasResult: boolean;
}

const ProgressBar: React.FC<ProgressBarProps> = ({
    currentStep,
    onStepClick,
    hasTopics,
    hasResult
}) => {
    const { t } = useTranslation();

    const steps = [
        {
            id: AppStep.INPUT,
            label: t('steps.input'),
            icon: PenLine,
            isClickable: true // Always clickable
        },
        {
            id: AppStep.TOPIC_SELECTION,
            label: t('steps.topics'),
            icon: List,
            isClickable: hasTopics
        },
        {
            id: AppStep.RESULT,
            label: t('steps.result'),
            icon: Sparkles,
            isClickable: hasResult
        }
    ];

    const getStepStatus = (stepId: AppStep) => {
        if (currentStep === stepId) return 'active';
        if (currentStep > stepId) return 'completed';
        return 'upcoming';
    };

    return (
        <div className="w-full max-w-2xl mx-auto mb-12">
            <div className="relative flex justify-between items-center">

                {steps.map((step) => {
                    const status = getStepStatus(step.id);
                    const isClickable = step.isClickable;
                    const Icon = step.icon;

                    return (
                        <button
                            key={step.id}
                            onClick={() => isClickable && onStepClick(step.id)}
                            disabled={!isClickable}
                            className={`
                group relative flex flex-col items-center justify-center
                transition-all duration-300
                ${!isClickable ? 'cursor-not-allowed' : 'cursor-pointer hover:opacity-80'}
              `}
                        >
                            <div
                                className={`

                  w-12 h-12 rounded-full flex items-center justify-center border-4 ring-4 ring-[#f5f5f7] dark:ring-black
                  transition-all duration-500 z-10
                  ${status === 'active'
                                        ? 'bg-black dark:bg-white border-black dark:border-white text-white dark:text-black scale-110 shadow-lg animate-breathe'
                                        : status === 'completed'
                                            ? 'bg-black dark:bg-white border-black dark:border-white text-white dark:text-black'
                                            : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-600'
                                    }
                `}
                            >
                                {status === 'completed' ? (
                                    <Check size={20} className="stroke-[3]" />
                                ) : (
                                    <Icon size={20} className={status === 'active' ? 'stroke-[2.5]' : 'stroke-[2]'} />
                                )}
                            </div>

                            <span
                                className={`
                  absolute top-14 text-sm font-medium transition-colors duration-300 whitespace-nowrap
                  ${status === 'active' ? 'text-black dark:text-white font-bold' : 'text-gray-500 dark:text-gray-500'}
                `}
                            >
                                {step.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default ProgressBar;
