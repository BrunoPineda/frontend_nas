import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { uploadFile } from '../../services/api/files.api';
import toast from 'react-hot-toast';

interface FileUploadProps {
  folderId?: string | null;
  onUploadComplete?: () => void;
}

export const FileUpload = ({ folderId, onUploadComplete }: FileUploadProps) => {
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setUploading(true);
    
    for (const file of acceptedFiles) {
      try {
        await uploadFile(file, folderId);
        toast.success(`${file.name} subido correctamente`);
        onUploadComplete?.();
      } catch (error: any) {
        toast.error(`Error al subir ${file.name}: ${error.response?.data?.error || 'Error desconocido'}`);
      }
    }
    
    setUploading(false);
  }, [folderId, onUploadComplete]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    disabled: uploading
  });

  return (
    <div
      {...getRootProps()}
      className={`border-2 border-dashed rounded-xl sm:rounded-2xl p-6 sm:p-8 md:p-12 text-center cursor-pointer transition-all duration-300 ${
        isDragActive
          ? 'border-stormy-sky-blue bg-gradient-to-br from-stormy-pale-blue to-stormy-sky-blue/20 scale-105'
          : 'border-stormy-blue-grey hover:border-stormy-sky-blue hover:bg-stormy-pale-blue/50'
      } ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <input {...getInputProps()} />
      {uploading ? (
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 sm:w-16 sm:h-16 border-4 border-stormy-sky-blue border-t-transparent rounded-full animate-spin mb-3 sm:mb-4"></div>
          <p className="text-stormy-dark-blue font-semibold text-base sm:text-lg">Subiendo archivos...</p>
        </div>
      ) : isDragActive ? (
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-stormy-sky-blue rounded-xl sm:rounded-2xl flex items-center justify-center mb-3 sm:mb-4 shadow-lg">
            <svg className="w-8 h-8 sm:w-10 sm:h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <p className="text-stormy-sky-blue font-bold text-lg sm:text-xl">Suelta los archivos aquí</p>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-stormy-pale-blue rounded-xl sm:rounded-2xl flex items-center justify-center mb-3 sm:mb-4">
            <svg className="w-8 h-8 sm:w-10 sm:h-10 text-stormy-sky-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <p className="text-stormy-dark-blue mb-2 font-bold text-base sm:text-lg">
            Arrastra archivos aquí
          </p>
          <p className="text-stormy-blue-grey mb-3 sm:mb-4 text-sm sm:text-base">
            o haz clic para seleccionar
          </p>
          <p className="text-xs sm:text-sm text-stormy-blue-grey">
            Soporta múltiples archivos
          </p>
        </div>
      )}
    </div>
  );
};

