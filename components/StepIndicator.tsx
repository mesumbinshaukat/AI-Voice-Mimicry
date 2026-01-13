import React from 'react';
import { AppStep } from '../types';

interface StepIndicatorProps {
  currentStep: AppStep;
}

const steps = [
  { id: AppStep.UPLOAD, label: '1. Upload Voice' },
  { id: AppStep.SCRIPT, label: '2. Write Script' },
  { id: AppStep.PROCESSING, label: '3. Processing' },
  { id: AppStep.RESULT, label: '4. Result' },
];

export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep }) => {
  const getStepStatus = (stepId: AppStep, index: number) => {
    const stepOrder = [AppStep.UPLOAD, AppStep.SCRIPT, AppStep.PROCESSING, AppStep.RESULT];
    const currentIndex = stepOrder.indexOf(currentStep);
    
    if (index < currentIndex) return 'completed';
    if (index === currentIndex) return 'current';
    return 'upcoming';
  };

  return (
    <div className="w-full py-6">
      <div className="flex items-center justify-between relative">
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-full h-1 bg-slate-800 -z-10 rounded"></div>
        {steps.map((step, index) => {
          const status = getStepStatus(step.id, index);
          
          let circleClass = "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all duration-300";
          let labelClass = "absolute top-10 text-xs font-medium w-32 text-center transition-colors duration-300";
          
          if (status === 'completed') {
            circleClass += " bg-emerald-500 border-emerald-500 text-white";
            labelClass += " text-emerald-400";
          } else if (status === 'current') {
            circleClass += " bg-indigo-600 border-indigo-600 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]";
            labelClass += " text-indigo-400";
          } else {
            circleClass += " bg-slate-900 border-slate-700 text-slate-500";
            labelClass += " text-slate-600";
          }

          return (
            <div key={step.id} className="relative flex flex-col items-center justify-center">
              <div className={circleClass}>
                {status === 'completed' ? '✓' : index + 1}
              </div>
              <span className={labelClass}>{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};