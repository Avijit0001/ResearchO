import { useState, useRef, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { useRAGChat } from '../hooks/useRAGChat';
import { useFileUpload } from '../hooks/useFileUpload';
import LoadingSpinner from '../components/LoadingSpinner';
import './RAG.css';

function RAG() {
  const [message, setMessage] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);
  const { documents, chatHistory, actions } = useApp();
  const { sendMessage, isLoading: isChatLoading } = useRAGChat();
  const { uploadFile, isLoading: isUploadLoading } = useFileUpload();

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const handleFileSelect = async (files) => {
    const file = files[0];
    if (!file) return;

    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const validExtensions = ['.pdf', '.docx'];
    const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));

    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
      actions.setError('Please upload a PDF or DOCX file only.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      actions.setError('File size must be less than 10MB.');
      return;
    }

    try {
      await uploadFile(file);
      actions.clearError();
    } catch (error) {
      actions.setError(error.message || 'Failed to upload file. Please try again.');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleSendMessage = async () => {
    if (!message.trim() || isChatLoading) return;

    const userMessage = message.trim();
    setMessage('');

    // Add user message
    actions.addChatMessage({
      id: Date.now(),
      type: 'user',
      content: userMessage,
      timestamp: new Date().toISOString(),
    });

    try {
      const response = await sendMessage(userMessage);

      // Add AI response
      actions.addChatMessage({
        id: Date.now() + 1,
        type: 'ai',
        content: response.content,
        citations: response.citations || [],
        timestamp: new Date().toISOString(),
      });
      actions.clearError();
    } catch (error) {
      actions.setError(error.message || 'Failed to send message. Please try again.');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  const handleDeleteDocument = async (docId, fileId) => {
    try {
      // Call backend to delete from server storage
      const token = localStorage.getItem('researcho_token');
      await fetch(`${API_BASE_URL}/api/documents/${fileId}`, {
        method: 'DELETE',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });
    } catch (error) {
      console.warn('Failed to delete from server, removing locally:', error);
    }

    // Remove from local state regardless of server response
    actions.removeDocument(docId);
  };

  return (
    <section className="rag-section">
      <div className="section-container">
        <h2 className="section-title">Ask My Files</h2>
        <p className="section-subtitle">Upload multiple research papers and chat with all your documents at once</p>

        <div className="rag-layout">
          <div className="sources-panel">
            <h3 className="panel-title">
              Document Sources
              {documents.length > 0 && (
                <span className="document-count">{documents.length}</span>
              )}
            </h3>

            <div
              className={`upload-area ${isDragging ? 'dragging' : ''} ${isUploadLoading ? 'loading' : ''}`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploadLoading ? (
                <LoadingSpinner text="Uploading..." />
              ) : (
                <>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M7 10L12 15L17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M12 15V3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="upload-text">
                    {isDragging ? 'Drop file here' : 'Click or drag PDF/DOCX files to add'}
                  </p>
                  <p className="upload-hint">Add multiple documents • Max 10MB per file</p>
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              style={{ display: 'none' }}
              onChange={(e) => handleFileSelect(e.target.files)}
            />

            <div className="document-list">
              {documents.length === 0 ? (
                <div className="empty-state">
                  <p>No documents uploaded yet</p>
                  <p className="empty-hint">Upload a PDF or DOCX to get started</p>
                </div>
              ) : (
                documents.map((doc) => (
                  <div key={doc.id} className="document-item">
                    <div className="document-info">
                      <div className="document-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div className="document-details">
                        <p className="document-name">{doc.filename}</p>
                        <p className="document-date">{formatDate(doc.uploadDate)}</p>
                      </div>
                    </div>
                    <button
                      className="delete-btn"
                      onClick={() => handleDeleteDocument(doc.id, doc.fileId)}
                      title="Delete document"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="chat-panel">
            <h3 className="panel-title">Chat</h3>

            <div className="chat-messages">
              {chatHistory.length === 0 ? (
                <div className="chat-empty">
                  <p>Start a conversation about your documents</p>
                  <p className="chat-hint">Ask questions, request summaries, or explore your research materials</p>
                </div>
              ) : (
                chatHistory.map((msg) => (
                  <div key={msg.id} className={`message message-${msg.type}`}>
                    <div className="message-content">
                      <p>{msg.content}</p>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="citations">
                          <p className="citations-label">Sources:</p>
                          {msg.citations.map((citation, idx) => (
                            <span key={idx} className="citation">[{idx + 1}] {citation}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="message-time">
                      {new Date(msg.timestamp).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))
              )}
              {isChatLoading && (
                <div className="message message-ai">
                  <div className="message-content">
                    <LoadingSpinner size="small" text="Thinking..." />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="chat-input-area">
              <div className="input-wrapper">
                <textarea
                  className="chat-input"
                  placeholder="Ask a question about your documents..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  rows={3}
                  maxLength={1000}
                />
                <div className="input-footer">
                  <span className="char-counter">
                    {message.length}/1000
                  </span>
                  <div className="input-buttons">
                    {chatHistory.length > 0 && (
                      <button
                        className="btn-clear-chat"
                        onClick={() => {
                          actions.clearChatHistory();
                          actions.addToast({
                            type: 'success',
                            message: 'Chat history cleared!',
                          });
                        }}
                        title="Clear chat history"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M3 6H5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6H19Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Clear
                      </button>
                    )}
                    <button
                      className="btn btn-primary"
                      onClick={handleSendMessage}
                      disabled={!message.trim() || isChatLoading}
                    >
                      Send
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default RAG;

