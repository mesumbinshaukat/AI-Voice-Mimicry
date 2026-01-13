import React, { useState } from 'react';
import { ReferenceMedia } from '../types';
import { optimizeMediaFile } from '../services/audioUtils';

interface FileUploadProps {
  onFileSelected: (media: ReferenceMedia) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileSelected }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = async (file: File) => {
    // Validate file type via extension/mime
    const isMimeTypeValid = file.type.startsWith('audio/') || file.type.startsWith('video/');
    const fileName = file.name.toLowerCase();
    const validExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.mp4', '.mov', '.webm', '.mpeg', '.mkv'];
    const isExtensionValid = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isMimeTypeValid && !isExtensionValid) {
      setError("Please upload a valid audio or video file (MP3, WAV, MP4, etc).");
      return;
    }

    try {
      setError(null);
      setIsOptimizing(true);
      
      // Smart optimization: Trims and extracts audio if file > 20MB
      const { base64, mimeType } = await optimizeMediaFile(file);
      
      onFileSelected({
        file, // Keep original file object for name reference
        base64,
        mimeType,
      });
    } catch (err: any) {
      console.error(err);
      if (err.message && err.message.includes("decode")) {
         setError("Failed to decode media. The file might be corrupt or the format unsupported by your browser.");
      } else {
         setError("Failed to process file. Please try a different file.");
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto mt-8 animate-fade-in">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300
          ${isDragging 
            ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02]' 
            : 'border-slate-700 bg-slate-800/50 hover:border-slate-500'
          }
        `}
      >
        {isOptimizing ? (
           <div className="flex flex-col items-center justify-center space-y-4">
             <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
             <h3 className="text-xl font-semibold text-white">Optimizing Media...</h3>
             <p className="text-slate-400 max-w-sm">
               Extracting voice samples and reducing file size. This runs locally on your device.
             </p>
           </div>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="w-20 h-20 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center shadow-lg mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            
            <h3 className="text-xl font-semibold text-white">Upload Reference Voice</h3>
            <p className="text-slate-400 max-w-sm">
              Drag & drop an audio or video file here, or click to browse.
              <br />
              <span className="text-xs text-slate-500 mt-2 block">Supported: MP3, WAV, MP4, WebM (Large files will be auto-trimmed)</span>
            </p>

            <input
              type="file"
              accept="audio/*,video/*,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.mov,.mkv"
              onChange={handleInputChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
        )}
      </div>
      
      {error && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm text-center">
          {error}
        </div>
      )}
    </div>
  );
};