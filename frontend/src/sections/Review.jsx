import { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { useReviewGeneration } from '../hooks/useReviewGeneration';
import LoadingSpinner from '../components/LoadingSpinner';
import './Review.css';

function Review() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [canDownload, setCanDownload] = useState(false);
  const { actions } = useApp();
  const { generateReview, isLoading } = useReviewGeneration();

  const handleGenerate = async () => {
    if (!input.trim()) {
      actions.setError('Please enter some content to generate a review.');
      return;
    }

    try {
      actions.setLoading(true);
      const result = await generateReview(input);
      setOutput(result);
      setCanDownload(true);
      actions.clearError();
    } catch (error) {
      actions.setError(error.message || 'Failed to generate review. Please try again.');
    } finally {
      actions.setLoading(false);
    }
  };

  const handleDownload = async (format) => {
    if (!output) return;

    try {
      const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const token = localStorage.getItem('researcho_token');

      const endpoint = format === 'docx'
        ? `${API_BASE_URL}/api/download/docx`
        : `${API_BASE_URL}/api/download/pdf`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          content: output,
          title: 'Literature Review'
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: `Failed to generate ${format.toUpperCase()}` }));
        throw new Error(error.detail || `Failed to generate ${format.toUpperCase()}`);
      }

      // Download the file
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `review.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      actions.addToast({
        type: 'success',
        message: `${format.toUpperCase()} downloaded successfully!`,
      });
    } catch (error) {
      console.error('Download error:', error);
      actions.setError(error.message || `Failed to download ${format.toUpperCase()} file.`);
    }
  };

  return (
    <section className="review-section">
      <div className="section-container">
        <h2 className="section-title">Generate Literature Review</h2>
        <p className="section-subtitle">Enter your research topics and sources for a comprehensive literature review</p>

        <div className="review-layout">
          <div className="input-panel">
            <label htmlFor="review-input" className="panel-label">Input Content</label>
            <textarea
              id="review-input"
              className="input-textarea"
              placeholder="Enter research topics, key themes, literature sources, or any content you want to include in the review..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={15}
            />
            <button
              className="btn btn-primary btn-large"
              onClick={handleGenerate}
              disabled={isLoading || !input.trim()}
            >
              {isLoading ? (
                <>
                  <LoadingSpinner size="small" />
                  Generating...
                </>
              ) : (
                'Generate Review'
              )}
            </button>
          </div>

          <div className="output-panel">
            <div className="panel-header">
              <label className="panel-label">Generated Review</label>
              <div className="download-buttons">
                <button
                  className="btn btn-secondary btn-small"
                  onClick={() => handleDownload('docx')}
                  disabled={!canDownload}
                  title="Download as Word document"
                >
                  Download .docx
                </button>
                <button
                  className="btn btn-secondary btn-small"
                  onClick={() => handleDownload('pdf')}
                  disabled={!canDownload}
                  title="Download as PDF"
                >
                  Download .pdf
                </button>
              </div>
            </div>
            <div className="output-content">
              {isLoading ? (
                <div className="output-loading">
                  <LoadingSpinner text="Generating your review..." />
                </div>
              ) : output ? (
                <pre className="output-text review-text">{output}</pre>
              ) : (
                <div className="output-placeholder">
                  <p>Your generated review will appear here...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Review;

