import { useState } from 'react';
import { useApp } from '../contexts/AppContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export function useFileUpload() {
  const [isLoading, setIsLoading] = useState(false);
  const { actions } = useApp();

  // const uploadFile = async (file) => {
  //   setIsLoading(true);
  //   try {
  //     const token = localStorage.getItem('researcho_token');
  //     const formData = new FormData();
  //     formData.append('file', file);

  //     const response = await fetch(`${API_BASE_URL}/api/upload/pdf`, {
  //       method: 'POST',
  //       headers: {
  //         ...(token && { Authorization: `Bearer ${token}` }),
  //       },
  //       body: formData,
  //     });

  //     if (!response.ok) {
  //       const errorData = await response.json().catch(() => ({ detail: 'Failed to upload file' }));
  //       console.error('Upload error response:', errorData);
  //       throw new Error(errorData.detail || errorData.message || 'Failed to upload file');
  //     }

  //     const data = await response.json();
      
  //     // Add document to context
  //     actions.addDocument({
  //       id: data.id || Date.now(),
  //       filename: file.name,
  //       uploadDate: new Date().toISOString(),
  //       fileId: data.file_id || data.id,
  //     });

  //     return data;
  //   } catch (error) {
  //     // For development: simulate successful upload if API is not available
  //     if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
  //       console.warn('API not available, simulating upload');
  //       actions.addDocument({
  //         id: Date.now(),
  //         filename: file.name,
  //         uploadDate: new Date().toISOString(),
  //         fileId: `mock_${Date.now()}`,
  //       });
  //       return { id: Date.now(), file_id: `mock_${Date.now()}` };
  //     }
  //     throw error;
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };
  const uploadFile = async (file) => {
  setIsLoading(true);
  try {
    const token = localStorage.getItem('researcho_token');
    const formData = new FormData();

    // IMPORTANT: field name must match backend
    formData.append('files', file);

    const response = await fetch(`${API_BASE_URL}/api/upload/pdf`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Failed to upload file');
    }

    const data = await response.json();
    actions.addDocument({
      id: data.id,
      filename: file.name,
      uploadDate: new Date().toISOString(),
      fileId: data.file_id,
    });

    return data;
  } finally {
    setIsLoading(false);
  }
  };


  return { uploadFile, isLoading };
}

